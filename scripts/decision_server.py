#!/usr/bin/env python3
"""CPU-only coordinator; a disposable process owns every CUDA allocation."""
import asyncio
import base64
from importlib.util import find_spec
import multiprocessing
import os
import sys
import threading
import time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'src'))
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from services.decisions import validate_settings
from scripts.laya_model import ROOT, MODEL as LAYA_MODEL
from scripts import smolvlm_runtime, ollama_laya

bundled = ollama_laya.LocalOllama(ROOT)

MODEL = 'Qwen/Qwen2.5-1.5B-Instruct'
if (ROOT / 'qwen/model.safetensors').is_file():
    os.environ.setdefault('DECISION_MODEL', str(ROOT / 'qwen'))
active_mode = None
IDLE_SECONDS = max(5, int(os.getenv('MODEL_IDLE_SECONDS', '300')))
app = FastAPI()
lock = threading.Lock()
process = connection = None
loaded = False
laya_compute = {}
last_used = 0
load_error = ''
stopping = threading.Event()


def worker_main(pipe, mode):
    # Import torch only inside this child. Termination releases its CUDA context.
    try:
        if mode == 'laya':
            from scripts.laya_model import classify
        elif mode == 'smolvlm':
            from scripts.smolvlm_model import classify
        else:
            if (ROOT / 'qwen/model.safetensors').is_file():
                os.environ.setdefault('DECISION_MODEL', str(ROOT / 'qwen'))
            from scripts.decision_model import classify, Request
        while True:
            body = pipe.recv()
            try:
                if mode == 'smolvlm' and 'second_image' in body:
                    from scripts.smolvlm_model import classify_pair
                    images = [base64.b64decode(body[key], validate=True) for key in ('image', 'second_image')]
                    result = classify_pair(images, body['scenarios'], body['custom_scenarios'])
                elif mode in ('laya','smolvlm'):
                    result = classify(base64.b64decode(body['image'], validate=True), body['scenarios'], body['custom_scenarios'])
                else:
                    result = classify(Request(**body))
                    result['model'] = MODEL
                pipe.send({'result': result})
            except HTTPException as exc:
                pipe.send({'error': str(exc.detail), 'status': exc.status_code})
            except Exception as exc:
                pipe.send({'error': str(exc), 'status': 503})
    except (EOFError, BrokenPipeError):
        pass
    finally:
        pipe.close()


def stop_worker():
    global process, connection, loaded, active_mode, laya_compute
    laya_compute = {}
    active_mode = None
    bundled.stop()
    if process is not None:
        if process.is_alive(): process.terminate()
        process.join(timeout=1)
        if process.is_alive():
            process.kill()
            process.join(timeout=1)
        process.close()
    if connection is not None: connection.close()
    process = connection = None
    loaded = False


def reap_idle():
    while not stopping.wait(2):
        if not lock.acquire(blocking=False): continue
        try:
            alive = bundled.alive() if active_mode == 'ollama_laya' else process is not None and process.is_alive()
            if active_mode and (not alive or time.monotonic()-last_used >= IDLE_SECONDS):
                stop_worker()
        finally:
            lock.release()


@app.on_event('startup')
def startup():
    stopping.clear()
    threading.Thread(target=reap_idle, daemon=True).start()


@app.on_event('shutdown')
def shutdown():
    stopping.set()
    with lock: stop_worker()


@app.get('/health')
def health():
    laya_ready = all((ROOT / path).is_file() for path in (
        'laya/engine.safetensors', 'laya/port.safetensors', 'laya/stats.npz', 'laya/vega_config.json',
        'reader/model.safetensors-00001-of-00001.safetensors', 'reader/tokenizer.json',
        'reader/preprocessor_config.json')) and find_spec('laya') is not None
    qwen_ready = (bool(os.getenv('DECISION_MODEL')) or os.getenv('HF_HUB_OFFLINE') != '1'
                  or (ROOT / 'qwen/model.safetensors').is_file())
    return {'ready': qwen_ready, 'loaded': loaded and active_mode == 'parallel_decision', 'model': MODEL,
            'laya': {'ready':laya_ready, 'model':LAYA_MODEL, 'loaded':loaded and active_mode == 'laya',
                     'method':'laya_image_choice', **(laya_compute if active_mode=='laya' else {})},
            'smolvlm': {'ready':smolvlm_runtime.ready(ROOT), 'model':smolvlm_runtime.MODEL,
                        'loaded':loaded and active_mode=='smolvlm', 'method':'smolvlm_image_choice',
                        'camera_batch':os.getenv('LAYA_DEVICE','cpu').strip().lower()=='cuda',
                        **(laya_compute if active_mode=='smolvlm' else {})},
            'ollama_laya': {'ready':bundled.ready(), 'version':ollama_laya.VERSION,
                            'loaded':loaded and active_mode=='ollama_laya', 'method':'ollama_systemone'},
            'idle_timeout_seconds': IDLE_SECONDS, 'device': 'on-demand', 'state': 'loaded' if loaded else 'standby',
            'error': load_error, 'calibrated': False, 'method': 'batched_candidate_logits'}


class Request(BaseModel):
    observations: str = Field(min_length=1, max_length=12000)
    scenarios: list[str]
    custom_scenarios: list[dict] = Field(default_factory=list)


class ImageRequest(BaseModel):
    image: str = Field(min_length=4, max_length=8_000_000)
    scenarios: list[str]
    custom_scenarios: list[dict] = Field(default_factory=list)


@app.post('/laya')
def laya(body: ImageRequest):
    if not health()['laya']['ready']:
        raise HTTPException(503, 'Install the Laya image model first')
    return dispatch(body, 'laya')


@app.post('/smolvlm')
def smolvlm(body: ImageRequest):
    if not smolvlm_runtime.ready(ROOT):
        raise HTTPException(503, 'Install Laya Vision SmolVLM first')
    return dispatch(body, 'smolvlm')


class CameraPair(ImageRequest):
    second_image: str = Field(min_length=4, max_length=8_000_000)


@app.post('/smolvlm-pair')
def smolvlm_pair(body: CameraPair):
    if not smolvlm_runtime.ready(ROOT) or not health()['smolvlm']['camera_batch'] or len(body.scenarios)>5:
        raise HTTPException(400, 'Camera batching unavailable')
    return dispatch(body, 'smolvlm')


@app.post('/ollama-laya')
def classify_text(body: Request):
    if not bundled.ready():
        raise HTTPException(503, 'Install local Ollama Laya first')
    return dispatch(body, 'ollama_laya')


@app.post('/classify')
def classify(body: Request):
    return dispatch(body, 'parallel_decision')


def dispatch(body, mode):
    global active_mode
    global process, connection, loaded, last_used, load_error, laya_compute
    try:
        validate_settings({'mode': mode, 'scenarios': body.scenarios, 'custom_scenarios': body.custom_scenarios})
    except ValueError as exc:
        raise HTTPException(400, str(exc))
    if not lock.acquire(blocking=False):
        raise HTTPException(409, 'Decision model is busy')
    try:
        if mode == 'ollama_laya':
            from services.ollama_decisions import classify
            if active_mode != mode:
                stop_worker()
            active_mode = mode
            result = asyncio.run(classify(body.observations,body.scenarios, runtime=bundled.start(), custom_scenarios=body.custom_scenarios))
            loaded = True
            load_error = ''
            last_used = time.monotonic()
            return result
        if process is None or not process.is_alive() or active_mode != mode:
            stop_worker()
            context = multiprocessing.get_context('spawn')
            connection, child = context.Pipe()
            active_mode = mode
            process = context.Process(target=worker_main, args=(child, mode), daemon=True)
            process.start()
            child.close()
        started = time.perf_counter()
        connection.send(body.model_dump())
        if not connection.poll(180):
            raise TimeoutError('Classifier request timed out')
        response = connection.recv()
        if 'error' in response:
            raise HTTPException(response.get('status', 503), response['error'])
        if mode in ('laya','smolvlm'):
            result = response['result']
            laya_compute = {
                **{k: result[k] for k in ('device', 'dtype', 'cuda_peak_mib') if k in result},
                'scenarios': len(body.scenarios),
                'camera_count': len(result.get('cameras', [None])),
                'batch': result.get('batch', False),
                'frames': laya_compute.get('frames', 0) + len(result.get('cameras', [None])),
                'last_ms': round((time.perf_counter() - started) * 1000),
            }
        loaded = True
        load_error = ''
        last_used = time.monotonic()
        return response['result']
    except Exception as exc:
        load_error = str(exc.detail) if isinstance(exc, HTTPException) else str(exc)
        stop_worker()
        if isinstance(exc, HTTPException): raise
        raise HTTPException(503, 'Classifier worker failed; retry analysis') from exc
    finally:
        lock.release()


@app.post('/unload')
def unload():
    if not lock.acquire(blocking=False):
        raise HTTPException(409, 'Classifier is busy')
    try:
        stop_worker()
        return {'success': True, 'loaded': False}
    finally:
        lock.release()


@app.post('/keepalive')
def keepalive():
    global last_used
    # Never start or load a worker merely because a client renews its lease.
    last_used = time.monotonic()
    return {'success': True, 'loaded': loaded}
