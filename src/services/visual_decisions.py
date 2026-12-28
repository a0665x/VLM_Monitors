"""Typed image decisions, independent of Ollama, the UI and recording policy."""
import base64
import hashlib
import tempfile
from functools import lru_cache
from importlib.util import find_spec
import math
import os
from pathlib import Path
import re
import time
import uuid

import cv2
import httpx
import numpy as np

from services.decisions import scenario_questions, validate_results

# Ensembles of affirmative descriptions avoid relying on text-encoder negation.
# A common neutral reference lets multiple scenarios appear in the same frame.
PROMPTS = {
    'person': ('a photo of a person', 'a person standing in a room',
               'a photo of a room with people', 'a photo of a person walking'),
    'baby': ('a photo of a crying baby', 'a baby crying with tears', 'a visibly distressed infant'),
    'fire': ('a photo of flames', 'a photo of a burning fire', 'a photo of a room with a fire',
             'a photo of an indoor fire with visible flames'),
    'smoke': ('a photo of smoke', 'a cloud of smoke', 'a photo of a room filled with smoke',
              'a photo of thick gray smoke rising'),
    'pet': ('a photo of a cat', 'a photo of a dog', 'a photo of a pet cat or dog', 'a photo of a pet'),
    'reference': ('a photo of an empty room', 'a photo of a normal scene',
                  'a photo of everyday objects', 'a blurry photo'),
}
MODEL = 'SigLIP 2 B/16 · ONNX FP16'
FILES = ('tokenizer.json', 'onnx/vision_model_fp16.onnx', 'onnx/text_model_fp16.onnx')
IMAGE_MODES = {'siglip2', 'jev', 'laya', 'smolvlm'}
LAYA_MODEL = 'Laya · Qwen3.5-0.8B'
LOCAL_VISION = {'laya': LAYA_MODEL, 'smolvlm': 'Laya Vision · SmolVLM 201M'}
SMOL_SETUP = 'Install Laya Vision with ./run.sh decision-setup --model smolvlm'
LAYA_URL = f"http://127.0.0.1:{int(os.getenv('DECISION_PORT', '18051'))}"
LAYA_SETUP = 'Laya unavailable. Run ./run.sh decision-setup and ./run.sh decision-up.'


def laya_ready(payload, mode='laya'):
    info = payload.get(mode) if isinstance(payload, dict) else None
    return isinstance(info, dict) and info.get('ready') is True and info.get('method') == mode+'_image_choice'


def laya_compute(data):
    # Older workers send no compute metadata. A host GPU sample tells us
    # nothing about where this particular inference ran.
    device, dtype = data.get('device'), data.get('dtype')
    if not isinstance(device, str) or not re.fullmatch(r'cpu|cuda(?::[0-9]{1,3})?', device):
        return {}
    if dtype not in ('float32', 'bfloat16', 'float16'):
        return {}
    return {'device': device, 'dtype': dtype}


async def laya(image, selected, transport, mode='laya', **extra):
    # This image path is strictly loopback. Never inherit a remote decision URL or proxy.
    try:
        async with httpx.AsyncClient(transport=transport, trust_env=False) as client:
            health = await client.get(LAYA_URL + '/health', timeout=2)
            if health.status_code != 200 or not laya_ready(health.json(), mode):
                raise ValueError(LAYA_SETUP)
            response = await client.post(LAYA_URL + '/' + mode, timeout=190, json={
                'image':base64.b64encode(image).decode('ascii'), 'scenarios':selected, **extra})
            response.raise_for_status()
            data = response.json()
            return data['model'], data['results'], laya_compute(data)
    except (httpx.HTTPError, ValueError, KeyError, TypeError) as exc:
        raise ValueError('Laya image analysis failed. Check the local decision service.') from exc



def model_dir():
    return Path(os.getenv('SIGLIP_DIR', 'temp/models/siglip2'))


def provider_status(mode):
    if mode in LOCAL_VISION:
        info = {'ready':False, 'cloud':False, 'model':LOCAL_VISION[mode], 'loaded':False}
        try:
            response = httpx.get(LAYA_URL + '/health', trust_env=False, timeout=1)
            if response.status_code == 200 and laya_ready(response.json(), mode):
                service = response.json()[mode]
                info.update(ready=True, loaded=service.get('loaded') is True)
                if info['loaded']:
                    info.update(laya_compute(service))
        except (httpx.HTTPError, ValueError):
            pass
        return info
    if mode == 'jev':
        enabled = os.getenv('ALLOW_JEV_IMAGES') == '1' and bool(os.getenv('TYPESAFE_API_KEY','').strip())
        return {'ready': enabled, 'cloud': True, 'model': os.getenv('JEV_MODEL','jev-latest'),
                'preview': True, 'verified': False}
    if mode != 'siglip2':
        raise ValueError('Unknown image decision provider')
    ready = all(find_spec(m) for m in ('onnxruntime','tokenizers')) and all(
        (model_dir()/f).is_file() for f in FILES)
    return {'ready': ready, 'cloud': False, 'model': MODEL, 'loaded': bool(local_model.cache_info().currsize)}


def abstain():
    return {'state':'unknown', 'probabilities':None, 'abstained':True}


def rank(positive, negative):
    """Relative ensemble scores only. No third, invented confidence for uncertainty."""
    margin = float(positive - negative)
    if not math.isfinite(margin):
        raise ValueError('Invalid visual similarity')
    if abs(margin) < .01:
        return abstain()
    score = 1.0 / (1.0 + math.exp(-50 * margin))
    return {'state':'present' if margin > 0 else 'absent',
            'probabilities':{'present':score,'absent':1-score,'unknown':0.0}}


def unit(features):
    return features / np.maximum(np.linalg.norm(features, axis=1, keepdims=True), 1e-9)


def inference_threads():
    """Reserve resources for the camera encoder and WebRTC during continuous use."""
    cpus = len(os.sched_getaffinity(0)) if hasattr(os, 'sched_getaffinity') else (os.cpu_count() or 1)
    requested = os.getenv('SIGLIP_THREADS') or min(6, max(1, cpus // 2))
    return min(cpus, 8, max(1, int(requested)))


def encoder(folder, file):
    import onnxruntime as ort
    options = ort.SessionOptions()
    options.intra_op_num_threads = inference_threads()
    options.inter_op_num_threads = 1
    options.add_session_config_entry('session.intra_op.allow_spinning', '0')
    # ORT 1.23's simplified normalization fusion cannot read this FP16 export.
    # The one-off text encoder uses the portable path, the live vision loop
    # keeps all other graph optimizations including matrix multiplication.
    options.graph_optimization_level = (ort.GraphOptimizationLevel.ORT_ENABLE_BASIC if file == FILES[2]
                                        else ort.GraphOptimizationLevel.ORT_ENABLE_ALL)
    return ort.InferenceSession(str(folder / file), options, providers=['CPUExecutionProvider'],
                                disabled_optimizers={'SimplifiedLayerNormFusion'})


class Siglip:
    def __init__(self, folder):
        self.folder = folder
        self.custom_bank = None
        self.labels = self.prepare_labels(folder)
        self.vision = encoder(folder, FILES[1])

    @classmethod
    def prepare_labels(cls, folder):
        from tokenizers import Tokenizer
        return cls._label_bank(folder, lambda file: encoder(folder, file), Tokenizer)

    @staticmethod
    def _label_bank(folder, session, tokenizer_class):
        # Cache only fixed text vectors. No image, user labels or access tokens.
        inputs = [(f, (folder/f).stat().st_size, (folder/f).stat().st_mtime_ns) for f in FILES]
        tag = hashlib.sha256(repr((inputs, PROMPTS, MODEL, "v2")).encode()).hexdigest()[:20]
        cache = Path('temp') / f'siglip-labels-{tag}.npy'
        try:
            vectors = np.load(cache, allow_pickle=False)
            if vectors.shape == (len(PROMPTS),768) and np.isfinite(vectors).all():
                return vectors
        except (OSError, ValueError, EOFError):
            pass

        tokenizer = tokenizer_class.from_file(str(folder/FILES[0]))
        tokenizer.enable_padding(length=64, pad_id=0)
        tokenizer.enable_truncation(max_length=64)
        examples = [text for group in PROMPTS.values() for text in group]
        ids = np.asarray([t.ids for t in tokenizer.encode_batch(examples)], dtype=np.int64)
        text = session(FILES[2])
        features = unit(text.run(['pooler_output'], {'input_ids':ids})[0])
        offsets = np.cumsum([len(group) for group in PROMPTS.values()])[:-1]
        vectors = np.stack([group.mean(axis=0) for group in np.split(features,offsets)])
        try:
            cache.parent.mkdir(parents=True, exist_ok=True)
            with tempfile.NamedTemporaryFile(dir=cache.parent, delete=False) as stream:
                np.save(stream, vectors, allow_pickle=False)
            os.replace(stream.name, cache)
        except OSError:
            pass  # The classifier can also operate with a read-only runtime.
        return vectors

    def custom_labels(self, prompts):
        # Keep only the active text vectors in RAM. Release the text encoder after each change.
        if self.custom_bank is None or self.custom_bank[0] != prompts:
            from tokenizers import Tokenizer
            tokenizer = Tokenizer.from_file(str(self.folder / FILES[0]))
            tokenizer.enable_padding(length=64, pad_id=0)
            tokenizer.enable_truncation(max_length=64)
            tokens = tokenizer.encode_batch(list(prompts))
            ids = np.asarray([token.ids for token in tokens], dtype=np.int64)
            features = encoder(self.folder, FILES[2]).run(['pooler_output'], {'input_ids': ids})[0]
            self.custom_bank = (prompts, unit(features))
        return self.custom_bank[1]

    def predict(self, image, selected, custom_scenarios=()):
        if isinstance(image, np.ndarray):
            frame = image  # The capture pipeline already supplies RGB.
        else:
            decoded = cv2.imdecode(np.frombuffer(image,np.uint8),cv2.IMREAD_COLOR)
            if decoded is None:
                raise ValueError('Could not decode camera image')
            frame = cv2.cvtColor(decoded,cv2.COLOR_BGR2RGB)
        small = cv2.resize(frame,(224,224),interpolation=cv2.INTER_LINEAR)
        if float(cv2.cvtColor(small,cv2.COLOR_RGB2GRAY).std()) < 3:
            return {name:abstain() for name in selected}
        pixels = small.astype('float32') / 127.5 - 1
        tensor = np.ascontiguousarray(pixels.transpose(2,0,1)[None])
        image_features = self.vision.run(['pooler_output'], {'pixel_values': tensor})[0]
        scores = dict(zip(PROMPTS, (unit(image_features) @ self.labels.T)[0]))
        if custom_scenarios:
            vectors = self.custom_labels(tuple(r['prompt'] for r in custom_scenarios))
            scores.update(zip((r['id'] for r in custom_scenarios), (unit(image_features) @ vectors.T)[0]))
        return {key:rank(scores[key], scores['reference']) for key in selected}


@lru_cache(maxsize=1)
def local_model(folder):
    return Siglip(folder)


async def jev(image, selected, transport, questions):
    if not provider_status('jev')['ready']:
        raise ValueError('Jev image transfer disabled by host')
    token = str(uuid.uuid4())
    criteria = {'present':'Clearly visible','absent':'Clearly absent','unknown':'Insufficient visual evidence'}
    body = {'model':os.getenv('JEV_MODEL','jev-latest'), 'state':{'camera':token},
            'questions':{key:{'type':'choice','instructions':questions[key],'criteria':criteria}
                         for key in selected},
            'assets':{token:{'type':'image','format':'jpeg','data_base64':base64.b64encode(image).decode('ascii')}}}
    headers = {'Authorization':'Bearer '+os.environ['TYPESAFE_API_KEY'],'TypeSafe-Danger-Zone-Images':'true'}
    try:
        async with httpx.AsyncClient(timeout=20, transport=transport, trust_env=False) as client:
            response = await client.post('https://api.typesafe.ai/v1/systemone',json=body,headers=headers)
        if response.status_code != 200:
            raise ValueError(f'Jev request failed ({response.status_code})')
        data = response.json()
        answers = data['answers']
        if not isinstance(answers,dict) or set(answers) != set(selected):
            raise ValueError('Unexpected Jev answers')
        results = {k:{'state':v['choice'],'probabilities':v['probabilities']}
                   for k,v in answers.items() if v['type']=='choice'}
        return data['model'], results
    except (KeyError,TypeError,httpx.HTTPError) as exc:
        raise ValueError('Jev response unavailable') from exc


async def evaluate(mode,image,selected,*,transport=None,custom_scenarios=()):
    questions = scenario_questions(custom_scenarios)
    extra = {'custom_scenarios':custom_scenarios} if custom_scenarios else {}
    if not selected or not set(selected) <= questions.keys():
        raise ValueError('Invalid scenario selection')
    start = time.perf_counter()
    compute = {}
    if mode == 'jev':
        model, results = await jev(image,selected,transport,questions)
        method = 'jev_image_choice'
    elif mode in LOCAL_VISION:
        model, results, compute = await laya(image, selected, transport, mode, **extra)
        method = mode + '_image_choice'
    elif mode == 'siglip2':
        if not provider_status(mode)['ready']:
            raise ValueError('Install SigLIP 2 first with ./run.sh docker-setup')
        results = local_model(model_dir()).predict(image,selected, **extra)
        model,method = MODEL,'image_text_ensemble'
    else:
        raise ValueError('Unknown image decision provider')
    return image_result(model, method, results, selected, custom_scenarios, compute, start)


async def evaluate_pair(images, selected, *, transport=None, custom_scenarios=()):
    # Advertised only by local CUDA workers. Old coordinators keep the single-image route.
    start = time.perf_counter()
    async with httpx.AsyncClient(transport=transport, trust_env=False) as client:
        health = await client.get(LAYA_URL + '/health', timeout=2)
        if not health.json().get('smolvlm',{}).get('camera_batch'):
            return None
        response = await client.post(LAYA_URL + '/smolvlm-pair', timeout=190, json={
            'image':base64.b64encode(images[0]).decode('ascii'),
            'second_image':base64.b64encode(images[1]).decode('ascii'),
            'scenarios':selected, 'custom_scenarios':custom_scenarios})
        response.raise_for_status()
        data = response.json()
    if not isinstance(data.get('cameras'),list) or len(data['cameras']) != 2:
        raise ValueError('Missing camera result')
    compute = dict(laya_compute(data), camera_count=2)
    return [image_result(data['model'], 'smolvlm_image_choice', results, selected, custom_scenarios, compute, start)
            for results in data['cameras']]


def image_result(model, method, results, selected, custom_scenarios, compute, start):
    results = validate_results(results,selected)
    elapsed = round(1000*(time.perf_counter()-start))
    titles = {r['id']:r['name'] for r in custom_scenarios}
    summary = ' · '.join(f"{titles.get(k,k)}: {v['state']}" for k,v in results.items())
    return {**compute,'vision_model':model,'decision_model':method,'method':method,'calibrated':False,
            'observations':summary,'results':results,'total_ms':elapsed,'vision_ms':elapsed,'decision_ms':0}
