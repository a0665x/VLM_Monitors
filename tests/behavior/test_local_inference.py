"""Regressions at the actual monitor, adapter and analysis-worker boundaries."""
import asyncio
import json
from types import SimpleNamespace

import httpx
import pytest

from adapters.ollama_client import OllamaClient
from services import visual_decisions
from services.analysis import AnalysisWorker
from services.decisions import validate_settings
from services.prompts import PromptStore
from shared.state import AppState
from pipelines.inference import InferenceEngine
from src import server


@pytest.mark.parametrize('stream', [False, True])
@pytest.mark.parametrize('model',['qwen3.5:latest','qwen3-vl:2b'])
def test_qwen_has_a_bounded_context_and_visible_answer(monkeypatch, stream, model):
    original = httpx.AsyncClient
    monkeypatch.delenv('VLM_CONTEXT_LENGTH', raising=False)
    monkeypatch.setenv('VLM_MAX_TOKENS', '192')
    def respond(request):
        payload = json.loads(request.content)
        assert payload['options']['num_ctx'] == 2048
        assert payload['think'] is False
        assert payload['options']['num_predict'] == (768 if model == 'qwen3-vl:2b' else 192)
        assert payload['images'] and payload['stream'] == stream
        return httpx.Response(200, json={'response':'A red circle.', 'done':True})
    monkeypatch.setattr(httpx, 'AsyncClient', lambda **kw: original(transport=httpx.MockTransport(respond), **kw))
    client = OllamaClient(model=model)
    run = client.generate_stream if stream else client.generate
    assert client._payload('system', 'detect', b'image', model, stream)['options']['num_predict'] == 192
    assert asyncio.run(run('system','describe', b'image', description=True)).text == 'A red circle.'


def test_catalog_uses_declared_vision_capability(monkeypatch):
    original = httpx.Client
    def respond(request):
        if request.url.path == '/api/tags':
            return httpx.Response(200, json={'models':[{'name':'camera:tiny'}, {'name':'vision-text-only'}]})
        name = json.loads(request.content)['name']
        return httpx.Response(200, json={'capabilities':['vision'] if name == 'camera:tiny' else ['completion']})
    monkeypatch.setattr(httpx, 'Client', lambda **kw: original(transport=httpx.MockTransport(respond), **kw))
    assert OllamaClient.get_models(capability='vision') == ['camera:tiny']


def test_describe_uses_image_and_free_text_without_alerts(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    state = AppState()
    state.decision_settings = validate_settings({'mode':'describe', 'question':'What color is the door?'})
    calls = []
    async def generate(**kw):
        calls.append(kw)
        return SimpleNamespace(text='A red door.', model='local', latency_ms=2, risk=True)
    worker = AnalysisWorker(state, SimpleNamespace(ollama_client=SimpleNamespace(generate=generate)))
    asyncio.run(worker._run_inference(SimpleNamespace(preview_bytes=b'jpeg'), 0))
    assert calls[0]['image_bytes'] == b'jpeg' and calls[0]['user_prompt'] == 'What color is the door?'
    assert state.last_inference_text == 'A red door.'
    assert not state.risk_binary and not state.decision_result and not state.consecutive_risk_count


@pytest.mark.parametrize('answer', [None, ''])
def test_unavailable_vision_is_an_error_never_an_all_clear(tmp_path, monkeypatch, answer):
    monkeypatch.chdir(tmp_path)
    async def generate(**kw):
        if answer is None:
            raise RuntimeError('offline')
        return SimpleNamespace(text=answer, risk=False)
    engine = InferenceEngine(None, PromptStore(), SimpleNamespace(generate=generate))
    state = AppState()
    state.auto_analyze = True
    worker = AnalysisWorker(state, engine)
    frame = SimpleNamespace(preview_bytes=b'jpeg', id='sample', timestamp='test')
    asyncio.run(worker._run_inference(frame, 0))
    assert state.last_inference_error and not state.last_inference_text
    assert not state.auto_analyze and not state.last_inference_at


@pytest.mark.parametrize('mode',['laya','smolvlm'])
def test_local_laya_checks_service_then_sends_one_jpeg_and_honors_abstention(mode):
    config = validate_settings({'mode':mode, 'scenarios':['person','fire']})
    calls = []
    def handler(request):
        calls.append(request.url.path)
        assert request.url.host == '127.0.0.1'
        if request.url.path == '/health':
            return httpx.Response(200, json={mode:{'ready': True, 'method':mode+'_image_choice'}})
        body = json.loads(request.content)
        assert body['image'] == 'anBlZw==' and body['scenarios'] == config['scenarios']
        return httpx.Response(200, json={'model':'Laya', 'device':'cpu', 'dtype':'float32', 'results':{
            'person':{'state':'present','probabilities':{'present':.89,'absent':.1,'unknown':.01}},
            'fire':{'state':'unknown','probabilities':None,'abstained':True}}})
    result = asyncio.run(visual_decisions.evaluate(mode, b'jpeg', config['scenarios'], transport=httpx.MockTransport(handler)))
    assert calls == ['/health', '/'+mode]
    assert result['method'] == mode+'_image_choice'
    assert result['device'] == 'cpu' and result['dtype'] == 'float32'
    assert result['results']['fire']['abstained'] and result['vision_model'] == 'Laya'


@pytest.mark.parametrize('metadata,expected', [
    ({'device':'cuda:0', 'dtype':'bfloat16'}, {'device':'cuda:0', 'dtype':'bfloat16'}),
    ({}, {}), ({'device':{'untrusted':True}, 'dtype':'bogus'}, {})
])
def test_only_laya_worker_can_report_its_compute_device(metadata, expected):
    def handler(request):
        if request.url.path == '/health':
            return httpx.Response(200, json={'laya':{'ready':True, 'method':'laya_image_choice', 'device':'cpu'}})
        return httpx.Response(200, json={**metadata, 'model':'Laya', 'results':{
            'person':{'state':'unknown', 'probabilities':None, 'abstained':True}}})
    result = asyncio.run(visual_decisions.evaluate('laya', b'jpeg', ['person'], transport=httpx.MockTransport(handler)))
    assert {k:result[k] for k in ('device','dtype') if k in result} == expected


def test_wrong_port_never_receives_laya_frames():
    calls = []
    def wrong_service(request):
        calls.append(request.method)
        return httpx.Response(200, text='<html>different project</html>')
    with pytest.raises(ValueError, match='Laya'):
        asyncio.run(visual_decisions.evaluate('laya', b'private', ['pet'], transport=httpx.MockTransport(wrong_service)))
    assert calls == ['GET']


def test_invalid_prompt_does_not_corrupt_persistent_prompt(monkeypatch, tmp_path):
    monkeypatch.chdir(tmp_path)
    monkeypatch.setattr(server, 'prompt_store', PromptStore())
    monkeypatch.setattr(server, 'app_state', AppState())
    client = server.app.test_client()
    initial = client.get('/api/prompt/current').json
    for text in [' ', 'x'*1001, 42]:
        assert client.post('/api/prompt/update', json={'text':text}).status_code == 400
    assert client.get('/api/prompt/current').json == initial


def test_gstreamer_only_sends_the_sample_branch_to_python(monkeypatch):
    from shared.camera import CameraThread
    monkeypatch.setenv('VIDEO_ENCODER','software')
    camera = CameraThread(AppState())
    camera.width, camera.height, camera.fps = 1280, 720, 30
    camera.capture_format = 'MJPG'
    cmd = camera.tee_command()
    assert cmd.count('v4l2src') == cmd.count('jpegdec') == cmd.count('tee') == 1
    assert cmd.count('leaky=downstream') >= 2
    assert 'rtspclientsink' in cmd and 'x264enc' in cmd and 'videorate' in cmd
    assert 'framerate=6/1' in ' '.join(cmd) and 'format=RGB' in ' '.join(cmd)
    assert 'ffmpeg' not in cmd and cmd.count('fdsink') == 1


def test_switch_releases_previous_monitor_model_but_reuses_it_for_descriptions():
    calls = []
    state = AppState()
    state.inference_backend = 'ollama'
    engine = SimpleNamespace(ollama_client=SimpleNamespace(unload_model=calls.append))
    worker = AnalysisWorker(state, engine)
    worker.last_model_use = 1
    worker.release_for_switch('describe')
    assert not calls
    worker.release_for_switch('laya')
    assert calls == [state.scoring_model]
    assert worker.last_model_use is None


def test_installer_accepts_local_tags_and_rejects_commands_and_remote_requests(monkeypatch):
    from services.ollama_models import ModelInstaller, model_name
    installer = ModelInstaller()
    assert model_name(' molmo3:4b ') == 'molmo3:4b'
    assert model_name('qwen3.5') == 'qwen3.5:latest'
    assert model_name('team/local-vl:2b-q4_K_M') == 'team/local-vl:2b-q4_K_M'
    for invalid in (None, [], ' ', 'ollama run molmo3:4b','--help', 'other.host/llava:7b',
                    'model:cloud', 'model:7b-cloud', 'remote-cloud:4b', 'foo:1:2', 'x'*161,
                    'http://example.org/model', 'bad/tag/path', '../test', 'tag; echo hi', 'a b'):
        with pytest.raises(ValueError):
            installer.start(invalid)
    monkeypatch.setenv('OLLAMA_BASE_URL','https://remote.invalid')
    with pytest.raises(ValueError):
        installer.start('llama3.2-vision:11b')
    assert installer.status()['state'] == 'idle'


@pytest.mark.parametrize('message,expected', [
    ({'status':'success'},'installed'),
    ({'status':'pulling manifest'},'failed'),
    ({'error':'pull model manifest: file does not exist'},'not_found'),
    ({'error':'no space left on device'},'no_space'),
    ({'error':'requires a newer version of Ollama'},'update_required'),
])
def test_installer_needs_an_explicit_success(monkeypatch,message,expected):
    from services.ollama_models import ModelInstaller
    from contextlib import contextmanager
    @contextmanager
    def stream(method,url,**options):
        assert url == 'http://localhost:11434/api/pull'
        assert options['json'] == {'model':'llama3.2-vision:11b', 'stream':True}
        req = httpx.Request(method,url)
        yield httpx.Response(200,request=req,text=json.dumps(message))
    monkeypatch.setattr(httpx,'stream',stream)
    installer = ModelInstaller()
    installer._pull('http://localhost:11434','llama3.2-vision:11b')
    assert installer.status()['state'] == expected


def test_install_stream_reports_layer_progress_and_only_one_job(monkeypatch):
    from contextlib import contextmanager
    import services.ollama_models as models
    installer = models.ModelInstaller()
    monkeypatch.setenv("OLLAMA_BASE_URL","http://127.0.0.1:11434")
    workers=[]
    class Worker:
        def __init__(self,target,args,daemon):
            workers.append(lambda:target(*args))
        def start(self):
            pass
    class Pull:
        status_code=200
        def raise_for_status(self):
            pass
        def iter_lines(self):
            yield '{"status":"pulling layer","total":1000,"completed":310}'
            assert installer.status() == dict(model='molmo3:4b',state='pulling',percent=31)
            yield '{"status":"pulling layer","total":1000,"completed":1000}'
            assert installer.status()['state']=='pulling'
            yield '{"status":"verifying sha256 digest"}'
            assert 'percent' not in installer.status()
            yield '{"status":"success"}'
    @contextmanager
    def stream(method,url,**options):
        assert method=='POST' and url=='http://127.0.0.1:11434/api/pull'
        assert options['json']=={'model':'molmo3:4b','stream':True}
        yield Pull()
    monkeypatch.setattr(models,'threading',type('T',(),{'Thread':Worker}))
    monkeypatch.setattr(httpx,'stream',stream)
    assert installer.start('molmo3:4b')
    assert not installer.start('llava:7b')
    assert len(workers)==1
    workers[0]()
    assert installer.status()==dict(model='molmo3:4b',state='installed')
