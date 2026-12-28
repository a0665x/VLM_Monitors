"""Per-source routing. Only an explicit profile edit may choose TypeSafe cloud."""
import json
from pathlib import Path
from uuid import uuid4

PATH = Path('temp/camera-modes.json')
VLM = ('direct', 'describe')
LOCAL_JEV = ('smolvlm', 'laya', 'siglip2', 'parallel_decision', 'ollama_laya')
BROWSER = ('cv', 'off')


def initial(state, primary='cv'):
    mode = state.decision_settings['mode']
    return dict(modes={state.local_source_id: primary}, revision=uuid4().hex,
                vlm=mode if mode in VLM else 'direct',
                local_jev=mode if mode in LOCAL_JEV else 'smolvlm')


def load(state, primary='cv'):
    try:
        plan = json.loads(PATH.read_text())
        if (isinstance(plan, dict) and isinstance(plan.get('modes'), dict)
                and isinstance(plan.get('revision'), str)
                and plan.get('vlm') in VLM and plan.get('local_jev') in LOCAL_JEV
                and all(mode in VLM + LOCAL_JEV + BROWSER + ('jev',)
                        for mode in plan['modes'].values())):
            return plan
    except FileNotFoundError:
        return initial(state, primary)
    except (OSError, ValueError):
        pass
    return initial(state)


def mode_for(state, source):
    # Standalone workers without a routing table retain the single-profile API.
    if state.camera_plan is None:
        return state.decision_settings['mode']
    return state.camera_plan['modes'].get(source, 'cv')


def settings_for(state, source):
    return dict(state.decision_settings, mode=mode_for(state, source))


def routes(state):
    return {source: mode_for(state, source) for source in list(state.sources)}


def active_modes(state):
    return {mode for source, mode in routes(state).items()
            if mode not in BROWSER and (source == state.local_source_id
                                        or state.sources.get(source, {}).get('status') == 'online')}


def updated(state, source, mode):
    plan = state.camera_plan or initial(state, state.decision_settings['mode'])
    plan = dict(plan, modes={**plan['modes'], source: mode}, revision=uuid4().hex)
    if mode in VLM:
        plan['vlm'] = mode
    if mode in LOCAL_JEV:
        plan['local_jev'] = mode
    return plan


def save(plan):
    PATH.parent.mkdir(exist_ok=True)
    staging = PATH.with_suffix('.tmp')
    staging.write_text(json.dumps(plan))
    staging.replace(PATH)
