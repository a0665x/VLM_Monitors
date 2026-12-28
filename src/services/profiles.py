"""Validation and persistence of an explicit VLM or JEV settings draft."""
import json
from pathlib import Path

from services import camera_modes
from services.decisions import validate_settings
from services.visual_decisions import IMAGE_MODES


def parse(body):
    if not isinstance(body, dict) or type(body.get('epoch')) is not int:
        raise ValueError('Refresh settings and try again.')
    settings = validate_settings(body)
    mode = settings['mode']
    if body.get('category') != ('vlm' if mode in ('direct','describe') else 'jev'):
        raise ValueError('Invalid analysis mode')
    if mode != 'describe':
        settings.pop('question',None)
    prompt = body.get('prompt') if mode=='direct' else None
    if mode=='direct' and (not isinstance(prompt,str) or not 1 <= len(prompt.strip()) <= 1000):
        raise ValueError('Enter 1–1000 characters.')
    engine = body.get('engine')
    if mode in IMAGE_MODES:
        if engine is not None:
            raise ValueError('This mode does not use a vision engine.')
    else:
        if (not isinstance(engine,dict) or engine.get('backend') not in ('ollama','vllm')
                or not isinstance(engine.get('model'),str) or not engine['model'].strip()):
            raise ValueError('Choose an installed vision model.')
        engine = dict(backend=engine['backend'],model=engine['model'].strip())
    return settings, engine, prompt.strip() if prompt else None


def save(settings, engine, prompt, store, *, camera_plan=None):
    """Keep legacy settings files readable. Roll back failed writes before publishing the new mode."""
    directory = Path('temp')
    directory.mkdir(exist_ok=True)
    changes = {directory/'decision-settings.json': settings}
    if camera_plan is not None:
        changes[camera_modes.PATH] = camera_plan
    if engine:
        changes[directory/'engine-settings.json'] = engine
    backups = {p: p.read_bytes() if p.exists() else None for p in changes}
    if prompt and prompt != store.load().text:
        for p in (store.path,store.history_path):
            backups[p] = p.read_bytes() if p.exists() else None
    else:
        prompt = None
    written = []
    try:
        for p,data in changes.items():
            staged = p.with_suffix('.next')
            staged.write_text(json.dumps(data))
            staged.replace(p)
            written.append(p)
        if prompt:
            written.extend([store.path,store.history_path])
            store.update(text=prompt)
    except OSError:
        for p in reversed(written):
            if backups[p] is None:
                p.unlink(missing_ok=True)
            elif not p.exists() or p.read_bytes()!=backups[p]:
                p.write_bytes(backups[p])
        raise
    finally:
        for p in changes:
            p.with_suffix('.next').unlink(missing_ok=True)
