"""Image-only Laya Vision inference in the resident classifier's disposable process."""
from contextlib import nullcontext
from functools import lru_cache
from io import BytesIO
import os
import sys

from scripts.laya_model import ROOT
from scripts.smolvlm_runtime import LIB, MODEL, ready
from services.decisions import scenario_questions, validate_results


@lru_cache(maxsize=1)
def load():
    if not ready(ROOT):
        raise RuntimeError('Install Laya Vision with ./run.sh decision-setup --model smolvlm')
    os.environ['HF_HUB_OFFLINE'] = '1'
    os.environ.setdefault('TRANSFORMERS_VERBOSITY', 'error')
    sys.path.insert(0, str(LIB))
    import torch
    from laya_vision_ref.vlm import VLMAgent

    torch.set_num_threads(max(1, min(8, int(os.getenv('LAYA_THREADS', '3')))))
    device = os.getenv('LAYA_DEVICE', 'cpu').strip().lower()
    if device not in ('cpu', 'cuda') or (device == 'cuda' and not torch.cuda.is_available()):
        raise RuntimeError('Requested Laya Vision device unavailable')
    dtype = 'bf16' if device == 'cuda' and torch.cuda.is_bf16_supported() else 'fp32'
    agent = VLMAgent(str(ROOT/'smolvlm'), device=device, dtype=dtype)
    # The installed Transformers returns per-batch lists. The decision head
    # broadcasts one image embedding across the requested questions.
    original = agent.model.encode_images

    def encode(*args, **kwargs):
        features = original(*args, **kwargs)
        return torch.stack(features) if isinstance(features, (list, tuple)) else features

    agent.model.encode_images = encode
    return agent


def classify(image_bytes, scenarios, custom_scenarios=()):
    conditions = scenario_questions(custom_scenarios, mode='smolvlm')
    from PIL import Image
    import torch

    with Image.open(BytesIO(image_bytes)) as source:
        if source.format != 'JPEG' or source.width * source.height > 8_400_000:
            raise ValueError('Expected a camera JPEG')
        frame = source.convert('RGB')
    frame.thumbnail((512, 512))
    criteria = {'present':'Clearly visible', 'absent':'Not visible', 'unknown':'Cannot tell from this view'}
    questions = {k:dict(type='choice', instructions=conditions[k], criteria=criteria) for k in scenarios}
    agent = load()
    param = next(agent.model.parameters())
    context = torch.backends.cudnn.flags(enabled=False) if (
        param.is_cuda and os.getenv('LAYA_CUDNN', '1') == '0') else nullcontext()
    with torch.inference_mode(), context:
        output = agent.predict({'image':frame}, questions, strict=True, prefix_cache=False)
    if output['usage']['images'] != 1:
        raise ValueError('Expected exactly one image')
    results = {key:dict(state=answer['choice'], probabilities=answer['probabilities'])
               for key, answer in output['answers'].items() if answer['type']=='choice'}
    result = dict(model=MODEL, results=validate_results(results, scenarios), batch=True,
                  device=str(param.device), dtype=str(param.dtype).removeprefix('torch.'))
    if param.is_cuda:
        result['cuda_peak_mib'] = round(torch.cuda.max_memory_allocated(param.device)/1048576, 1)
    return result
