"""Run the MCP bridge against a disposable two-camera monitor. No live accounts or images."""
import asyncio
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

import cv2
import httpx
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

ROOT = Path(__file__).resolve().parents[2]


async def check(url, code, folder):
    client = httpx.Client(base_url=url, trust_env=False, timeout=15)

    def post(route, payload):
        token = client.get('/auth/status').json()['csrf']
        response = client.post(route, headers={'X-CSRF-Token': token}, json=payload)
        response.raise_for_status()
        return response.json()

    post('/auth/setup', dict(email='agent@example.invalid', password='fixture-password', code=code))
    post('/seed-cameras', {})
    issued = post('/api/agent/keys', dict(name='Integration', scopes=['read', 'control', 'record', 'media', 'logs']))
    keyfile = folder / 'test.key'
    keyfile.touch(mode=0o600)
    keyfile.write_text(issued.pop('token'))
    params = StdioServerParameters(command=sys.executable, args=[str(ROOT/'scripts/monitor_agent.py'), 'stdio'],
                                   env=dict(VLM_MONITOR_URL=url, VLM_AGENT_TOKEN_FILE=str(keyfile),
                                            VLM_DOWNLOAD_DIR=str(folder), PYTHONPATH=os.getenv('PYTHONPATH', '')))
    async with stdio_client(params) as streams, ClientSession(*streams) as session:
        await session.initialize()
        allowed = {t.name for t in (await session.list_tools()).tools}
        assert {'getMetadata', 'getWriters', 'setCameraMode', 'downloadRecording'} <= allowed
        assert not allowed.intersection({'installOllama', 'setCapacity', 'createKey', 'toggleNotifications'})

        async def call(name, **data):
            result = await session.call_tool(name, data)
            assert not result.isError, (name, result.content[0].text[:240])
            return json.loads(result.content[0].text)

        async def wait_for(name, predicate):
            for _ in range(100):
                result = await call(name)
                if predicate(result):
                    return result
                await asyncio.sleep(.1)
            raise AssertionError(f'Timeout waiting for {name}')

        cameras = await call('cameras')
        local = cameras['selected_source_id']
        assert {s['id'] for s in cameras['sources']} == {local, 'phone'}
        settings = await call('getSettings', source_id='phone')
        changed = await call('applyProfile', source_id='phone', epoch=settings['epoch'],
                             camera_revision=settings['camera_revision'], category='jev', mode='smolvlm',
                             scenarios=['person'], score_threshold=65, smoothing='one')
        assert changed['status']['camera_modes']['phone'] == 'smolvlm'
        await call('triggerInference')
        await wait_for('getMetadata', lambda r: local in r['analysis']['source_results'])
        await call('setRecording', source_id='phone', expected=None, independent=True, mode='loop', enabled=True)
        await call('setMonitoring', enabled=True)
        await wait_for('getMetadata', lambda r: (r['analysis']['source_results'].get('phone', {}).get('fps') or 0) > 0)
        assert (await call('listEvents', source_id='phone'))['items']
        await call('setMonitoring', enabled=False)
        logs = await call('readLogs', kind='inference', source_id='phone')
        assert logs['items'][-1]['outcome'] == 'completed'
        writers = await call('getWriters')
        await call('setRecording', source_id='phone', expected=writers['recordings']['phone']['config'],
                   independent=True, mode='loop', enabled=False)
        status = await call('getStatus')
        await call('setCameraMode', source_id='phone', camera_revision=status['camera_revision'], category='off')

        current = await call('getStatus')
        cv = await call('setCameraMode', source_id='phone', category='cv',
                        camera_revision=current['camera_revision'])
        await call('setRecording', source_id='phone', independent=True, mode='loop', enabled=True,
                   expected=(await call('getWriters'))['recordings']['phone']['config'])
        await call('setHostMotion', source_id='phone', enabled=True, sensitivity='high',
                   camera_revision=cv['status']['camera_revision'])
        await call('setMonitoring', enabled=True)
        await wait_for('getMetadata', lambda r: r['recordings']['phone']['host_motion']['state'] == 'monitoring')
        await call('setMonitoring', enabled=False)
        await wait_for('getMetadata', lambda r: r['recordings']['phone']['host_motion']['state'] == 'paused')
        await call('setHostMotion', source_id='phone', enabled=False,
                   camera_revision=cv['status']['camera_revision'])
        stamp = post('/seed-timeline', {})['stamp']
        page = await call('listRecordings', source_id=local, start=stamp-15, end=stamp+20, limit=2)
        assert len(page['items']) == 2 and page['next_cursor']
        clip = await call('getRecording', clip_id=page['items'][0]['id'])
        saved = await call('downloadRecording', clip_id=clip['id'], download='1')
        assert saved['bytes'] == clip['bytes'] and Path(saved['file']).parent == folder
        video = cv2.VideoCapture(saved['file'])
        assert video.read()[0]
        video.release()
        day = datetime.fromtimestamp(stamp, timezone.utc).date().isoformat()
        await call('exportDay', day=day)
        state = await wait_for('getArchive', lambda r: r['job']['state'] != 'working')
        assert state['job']['state'] == 'ready', state['job']
        manifest = json.loads(Path((await call('downloadManifest'))['file']).read_text())
        assert manifest['day'] == day and manifest['frames']
        assert (await call('downloadExport'))['bytes'] > 0
        post('/api/agent/keys/revoke', dict(id=issued['id']))
        denied = await session.call_tool('getStatus', {})
        assert denied.isError and '401' in denied.content[0].text
        print(f'OK: {len(allowed)} scoped MCP tools, two-camera inference, events, logs, recording, MP4, manifest, revocation')
    client.close()


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as tmp:
        env = dict(os.environ, VLM_UI_FIXTURE='1', ARCHIVE_DIR=str(Path(tmp)/'archive'))
        with subprocess.Popen([sys.executable, str(ROOT/'tests/integration/vision_host.py')],
                              stdout=subprocess.PIPE, text=True, env=env) as host:
            try:
                port, code = host.stdout.readline().split()
                asyncio.run(check(f'http://127.0.0.1:{int(port)}', code, Path(tmp)))
            finally:
                host.terminate()
                try:
                    host.wait(timeout=8)
                except subprocess.TimeoutExpired:
                    host.kill()
