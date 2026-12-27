import asyncio
import pytest
import httpx
from services.decisions import validate_settings
from services import visual_decisions as vision


def test_local_mode_can_be_selected_without_a_cloud_key(monkeypatch):
    monkeypatch.delenv('TYPESAFE_API_KEY', raising=False)
    assert validate_settings({'mode':'siglip2','scenarios':['pet']})['mode']=='siglip2'
    with pytest.raises(ValueError):
        validate_settings({'mode':'siglip2','scenarios':['untrained']})
    assert not vision.provider_status('jev')['ready']


def test_no_frame_leaves_the_host_without_both_cloud_switches(monkeypatch):
    monkeypatch.setenv('TYPESAFE_API_KEY','fake')
    monkeypatch.delenv('ALLOW_JEV_IMAGES', raising=False)
    with pytest.raises(ValueError, match='disabled'):
        asyncio.run(vision.evaluate('jev',b'private',['person']))


def test_jev_sends_one_asset_with_multiple_questions_and_removes_sensitive_errors(monkeypatch):
    monkeypatch.setenv('ALLOW_JEV_IMAGES','1')
    monkeypatch.setenv('TYPESAFE_API_KEY','local-test')
    calls=[]
    def handle(req):
        import json
        body=json.loads(req.content)
        calls.append(body)
        assert req.url.path=='/v1/systemone'
        assert req.headers['TypeSafe-Danger-Zone-Images']=='true'
        assert list(body['assets'])==[body['state']['camera']]
        assert set(body['questions'])=={'pet','fire'}
        return httpx.Response(200,json={'model':'jev-test','answers':{
            key:{'type':'choice','choice':'unknown','probabilities':{'present':.1,'absent':.2,'unknown':.7}}
            for key in body['questions']}})
    result=asyncio.run(vision.evaluate('jev',b'jpeg',['pet','fire'],transport=httpx.MockTransport(handle)))
    assert len(calls)==1 and result['vision_model']=='jev-test'
    assert result['results']['pet']['state']=='unknown'
    def failure(req):
        return httpx.Response(429,text='private')
    with pytest.raises(ValueError,match='429') as error:
        asyncio.run(vision.evaluate('jev',b'jpeg',['pet'],transport=httpx.MockTransport(failure)))
    assert 'private' not in str(error.value)


def test_unreadable_scene_does_not_become_a_negative_detection():
    assert vision.rank(0.201,0.202)=={'state':'unknown','probabilities':None,'abstained':True}
    assert vision.rank(.27,.12)['state']=='present'
    assert vision.rank(.15,.25)['state']=='absent'
    with pytest.raises(ValueError): vision.rank(float('nan'),.2)
