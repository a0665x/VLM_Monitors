"""Image-only Laya Vision inference in the resident classifier's disposable process."""
from contextlib import nullcontext
from functools import lru_cache
from io import BytesIO
from inspect import signature
import os
import sys

from scripts.laya_model import ROOT
from scripts.smolvlm_runtime import LIB, MODEL, ready
from services.decisions import scenario_questions, validate_results


def connect_image_features(encoder):
    """Bridge the pinned agent's old argument to the installed Idefics3 API."""
    parameters = signature(encoder.forward).parameters
    if 'image_hidden_states' in parameters:
        return
    if 'mm_encoder_outputs' not in parameters:
        raise RuntimeError('Unsupported vision encoder inputs')
    from transformers.modeling_outputs import BaseModelOutputWithPooling

    def route(module, args, kwargs):
        features = kwargs.pop('image_hidden_states', None)
        if features is not None:
            kwargs['mm_encoder_outputs'] = {'image': BaseModelOutputWithPooling(pooler_output=features)}
        return args, kwargs

    encoder.register_forward_pre_hook(route, with_kwargs=True)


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
    # The pinned agent supports BF16 and FP32. Emulated BF16 is slower on Turing.
    native_bf16 = device == 'cuda' and torch.cuda.is_bf16_supported(including_emulation=False)
    dtype = 'bf16' if native_bf16 else 'fp32'
    agent = VLMAgent(str(ROOT/'smolvlm'), device=device, dtype=dtype)
    # The installed Transformers returns per-batch lists. The decision head
    # broadcasts one image embedding across the requested questions.
    connect_image_features(agent.model.encoder)
    original = agent.model.encode_images

    def encode(*args, **kwargs):
        features = original(*args, **kwargs)
        return torch.stack(features) if isinstance(features, (list, tuple)) else features

    agent.model.encode_images = encode
    return agent


def _image(image_bytes):
    from PIL import Image
    with Image.open(BytesIO(image_bytes)) as source:
        if source.format != 'JPEG' or source.width * source.height > 8_400_000:
            raise ValueError('Expected a camera JPEG')
        frame = source.convert('RGB')
    frame.thumbnail((512, 512))
    return frame


def _questions(scenarios, custom_scenarios):
    conditions = scenario_questions(custom_scenarios, mode='smolvlm')
    criteria = {'present':'Clearly visible', 'absent':'Not visible', 'unknown':'Cannot tell from this view'}
    questions = {k:dict(type='choice', instructions=conditions[k], criteria=criteria) for k in scenarios}
    return questions


def classify(image_bytes, scenarios, custom_scenarios=()):
    import torch
    frame = _image(image_bytes)
    questions = _questions(scenarios, custom_scenarios)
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


def classify_pair(images, scenarios, custom_scenarios=()):
    """One vision pass for two cameras. Each question row sees exactly one image."""
    import torch
    if len(images) != 2 or not 1 <= len(scenarios) <= 5:
        raise ValueError('Unsupported camera batch')
    agent = load()
    from laya_vision_ref import vlm
    param = next(agent.model.parameters())
    if not param.is_cuda or agent.prep.on_gpu or agent.prep.split_edge:
        raise ValueError('Unsupported vision processor')
    questions = _questions(scenarios, custom_scenarios)
    frames = [_image(image) for image in images]
    prefixes = [vlm.vlm_prefix(agent.processor, [frame], agent.prep) for frame in frames]
    if any(p['n_images'] != 1 or p['ids'] != prefixes[0]['ids'] for p in prefixes):
        raise ValueError('Expected one equal-sized image prefix per camera')

    # The pinned processor uses identical image placeholders for all camera JPEGs.
    # Keep the checkpoint's three-choice ordering, truncation rules and temperature.
    kind = vlm.QTYPES['choice']
    rows = []
    for question in questions.values():
        spec = agent._to_internal(question)
        row = vlm.build_vlm_inputs(agent.processor, {'image':frames[0]}, spec,
                                   agent.cfg.get('max_len',1024), agent.cfg.get('head_max_len',256),
                                   prefix=prefixes[0], option_order=[0,1,2])
        if len(row['markers']) != 3 or vlm.truncation_answer(row['truncation'], spec):
            raise ValueError('Question exceeds checkpoint budget')
        rows.append(dict(row, qtype=kind))
    inputs = vlm.collate_vlm(rows * 2, agent.processor.tokenizer.pad_token_id, with_pixels=False)
    pixels = torch.cat([p['pixel_values'] for p in prefixes])
    mask = torch.cat([p['pixel_attention_mask'] for p in prefixes])
    context = torch.backends.cudnn.flags(enabled=False) if os.getenv('LAYA_CUDNN', '1') == '0' else nullcontext()
    with torch.inference_mode(), context:
        features = agent.model.encode_images(pixels.to(param.device,param.dtype), mask.to(param.device))
        # Transformers can return one concatenated token tensor per batch.
        features = features.reshape(2, agent.prep.image_seq_len, -1)
        batch = features.repeat_interleave(len(rows), dim=0)
        args = [inputs[key].to(param.device) for key in ('input_ids','attention_mask','marker_pos','marker_mask','qtype')]
        logits, _ = agent.model(*args, image_hidden_states=batch, option_span=inputs['option_span'].to(param.device))
        temperature = max(.001, float(agent._checkpoint_temperature(kind, 3)))
        scores = torch.softmax(logits[:, :3].double()/temperature, -1).reshape(2, len(rows), 3).tolist()
    outputs = []
    for camera in scores:
        results = {}
        for key, values in zip(scenarios, camera):
            labels = list(questions[key]['criteria'])
            results[key] = dict(state=labels[values.index(max(values))],
                                probabilities={label:round(value, 4) for label,value in zip(labels,values)})
        outputs.append(validate_results(results, scenarios))
    return dict(model=MODEL, cameras=outputs, batch=True, device=str(param.device),
                dtype=str(param.dtype).removeprefix('torch.'),
                cuda_peak_mib=round(torch.cuda.max_memory_allocated(param.device)/1048576,1))
