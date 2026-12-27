"""Image-only path for Laya 0.6.0. Import torch only in the disposable worker."""
from contextlib import nullcontext
from functools import lru_cache
from io import BytesIO
import os
from pathlib import Path

from services.decisions import scenario_questions, validate_results

MODEL = 'Laya · Qwen3.5-0.8B'
ROOT = Path(os.getenv('DECISION_MODELS_DIR', 'temp/models/decisions')).resolve()


@lru_cache(maxsize=1)
def load():
    import torch
    from vegaml._vision import VegaVision

    # Laya's general-purpose Agent eagerly loads a separate text reader, then
    # loads the same weights again for images. Use only its pinned vision backend.
    torch.set_num_threads(max(1, min(8, int(os.getenv('LAYA_THREADS', '3')))))
    device = os.getenv('LAYA_DEVICE', 'cpu').strip().lower()
    if device not in ('cpu', 'cuda'):
        raise ValueError('LAYA_DEVICE must be cpu or cuda')
    batch = device == 'cuda' and os.getenv('LAYA_BATCH', '0') == '1'
    dtype = torch.float32
    if device == 'cuda':
        if not torch.cuda.is_available():
            raise RuntimeError('LAYA_DEVICE=cuda requires CUDA-enabled PyTorch and a GPU')
        dtype = torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16
    if batch:
        from scripts.laya_batch import batched_reader, fuse_patch_projection
        VegaVision = batched_reader(VegaVision)
    reader = VegaVision(str(ROOT / 'laya'), backbone=str(ROOT / 'reader'),
                      device=device, dtype=dtype, max_pixels=320 * 320)
    reader.batched_images = batch
    if batch:
        fuse_patch_projection(reader)
    return reader


def classify(image_bytes, scenarios, custom_scenarios=()):
    conditions = scenario_questions(custom_scenarios)
    from PIL import Image
    from laya.vega import _fold, _to_vega_questions

    with Image.open(BytesIO(image_bytes)) as image:
        if image.format != 'JPEG' or image.width * image.height > 8_400_000:
            raise ValueError('Expected a camera JPEG')
        frame = image.convert('RGB')
    frame.thumbnail((320, 320))
    criteria = {'present':'Clearly visible', 'absent':'Not visible', 'unknown':'Cannot tell from this view'}
    questions = {key:{'type':'choice', 'instructions':conditions[key], 'criteria':criteria} for key in scenarios}
    engine = load()
    context = nullcontext()
    if engine.dev.type == 'cuda' and os.getenv('LAYA_CUDNN', '1') == '0':
        # Some Jetson cuDNN builds cannot run the vision patch Conv3d.
        # PyTorch still executes these convolutions on CUDA.
        import torch
        context = torch.backends.cudnn.flags(enabled=False)
    with context:
        raw = engine.decide_image(frame, _to_vega_questions(questions), alpha='0.1', risk='0.1')
    results = {}
    for key in scenarios:
        answer = _fold(raw['answers'][key], questions[key])
        if answer['abstain'] or len(answer['prediction_set'] or []) != 1:
            results[key] = {'state':'unknown', 'probabilities':None, 'abstained':True}
        else:
            results[key] = {'state':answer['choice'], 'probabilities':answer['probabilities']}
    # Report the actual vision weights, not a configured or merely available GPU.
    parameter = next(engine.model.parameters())
    response = {'model':MODEL, 'results':validate_results(results, scenarios),
                'device':str(parameter.device), 'dtype':str(parameter.dtype).removeprefix('torch.')}
    if parameter.is_cuda:
        import torch
        response['batch'] = getattr(engine, 'batched_images', False)
        response['cuda_peak_mib'] = round(torch.cuda.max_memory_allocated(parameter.device) / (1024**2), 1)
    return response
