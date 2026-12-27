"""Optional Ollama System One text head after a vision model describes the image."""
import os
import re
import time
from urllib.parse import urlsplit

import httpx
from adapters.ollama_client import OllamaClient

MIN_VERSION = (0, 40, 4)
MODEL = 'laya:latest'
SETUP = 'Ollama Laya requires Ollama 0.40.4+ and ollama pull laya.'


def local_url():
    base = OllamaClient().base_url
    url = urlsplit(base)
    if url.scheme not in ('http','https') or url.hostname not in ('localhost','127.0.0.1','::1'):
        raise ValueError('Ollama Laya needs a local Ollama server.')
    return base


def bundled_status():
    from services.visual_decisions import LAYA_URL
    try:
        with httpx.Client(timeout=2,trust_env=False) as http:
            service = http.get(LAYA_URL+'/health').raise_for_status().json()
            local = service.get('ollama_laya')
            if isinstance(local,dict) and local.get('ready') and local.get('method')=='ollama_systemone':
                return dict(ready=True,model=MODEL,cloud=False,version=local.get('version'),
                            loaded=bool(local.get('loaded')),installed=True,bundled=True)
    except (httpx.HTTPError,ValueError,AttributeError):
        pass
    return None


def status():
    bundled = bundled_status()
    if bundled:
        return bundled
    info = dict(ready=False, model=MODEL, cloud=False, version='', installed=False)
    try:
        with httpx.Client(base_url=local_url(), timeout=2, trust_env=False) as http:
            version = http.get('/api/version').raise_for_status().json()['version']
            match = re.match(r'^(\d+)\.(\d+)\.(\d+)', version)
            if not match:
                return info
            info['version'] = version
            if tuple(map(int,match.groups())) < MIN_VERSION:
                return info
            tags = http.get('/api/tags').raise_for_status().json()['models']
            info['installed'] = any(m.get('name') in ('laya', MODEL) for m in tags)
            info['ready'] = info['installed']
    except (httpx.HTTPError, KeyError, TypeError, ValueError, AttributeError):
        pass
    return info


async def classify_bundled(observations, selected, *, custom_scenarios=()):
    from services.visual_decisions import LAYA_URL
    async with httpx.AsyncClient(timeout=120,trust_env=False) as http:
        response = await http.post(LAYA_URL+'/ollama-laya',
            json={'observations':observations,'scenarios':selected, 'custom_scenarios':custom_scenarios})
        return response.raise_for_status().json()


async def classify(observations, selected, *, transport=None, runtime=None, custom_scenarios=()):
    from services.decisions import extract_evidence, validate_results
    evidence = extract_evidence(observations, selected)
    # Keep the five observations separate. A shared, mixed report made explicit
    # negatives in unrelated rows drown out the positives in short reports.
    subjects = {'person':'a person', 'baby':'a visibly distressed baby', 'fire':'flames or fire',
                'smoke':'smoke', 'pet':'a cat or dog'}
    instructions = {k:f'What is the reported status of {v}?' for k,v in subjects.items()}
    instructions.update({row['id']:row['prompt'] for row in custom_scenarios})
    questions = {
        key: dict(type='choice',
                  instructions=f"{key}: {(evidence[key] or 'UNKNOWN')[:500]} {instructions[key]}",
                  criteria={'present':'Present','absent':'Absent','unknown':'Unknown'})
        for key in selected
    }
    body = {'model':MODEL, 'questions':questions,
            'state':'The camera report contains separate, independent observations. Use only the observation supplied with each question.',
            'keep_alive':max(5,int(os.getenv('MODEL_IDLE_SECONDS','60')))}
    start = time.perf_counter()
    try:
        async with httpx.AsyncClient(transport=transport, trust_env=False, timeout=90) as http:
            response = await http.post((runtime or local_url())+'/v1/systemone', json=body)
            answers = response.raise_for_status().json()['answers']
            results = {k:dict(state=v['choice'], probabilities=v['probabilities']) for k,v in answers.items()}
            validate_results(results, selected)
    except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError) as exc:
        raise ValueError('Ollama Laya decision failed. Check the version and model.') from exc
    for key in selected:
        explicit = re.match(r'^(present|absent)\b',evidence[key] or '',re.IGNORECASE)
        if not evidence[key] or (explicit and results[key]['state'] != explicit.group(1).lower()):
            results[key] = dict(state='unknown', probabilities=None, abstained=True)
    return dict(results=results,model='Ollama · '+MODEL,elapsed_ms=round(1000*(time.perf_counter()-start)))
