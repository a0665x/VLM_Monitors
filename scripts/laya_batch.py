"""Bounded image-only batch adapter for the pinned VegaVision / Qwen3.5 reader."""
from types import SimpleNamespace


def _prompt(reader, text, question, patches):
    ids, spans = reader.dc.build_prompt(
        reader.tok, text, question, reader.cfg["max_len"], template=0,
        opt_max_tokens=reader.cfg["opt_max_tokens"],
        query_first_max_state=reader.cfg.get("query_first_max_state", 0))
    ids = list(ids)
    index = ids.index(reader.pad_id)
    ids[index:index+1] = [reader.pad_id] * patches

    def expand(span):
        return slice(*(pos + (patches - 1 if pos > index else 0) for pos in span))

    return ids, expand(spans["state"]), expand(spans["question"]), list(map(expand, spans["options"]))


def image_features(reader, text, questions, image):
    """Share the visual embedding across the independent causal prompts in one frame."""
    import torch
    proc = reader.proc.image_processor
    batch = proc(images=[image], return_tensors="pt")
    grid = batch["image_grid_thw"]
    count = int(grid.prod()) // proc.merge_size**2
    prompts = [_prompt(reader, text, q, count) for q in questions]
    width = max(len(p[0]) for p in prompts)
    # Right padding cannot influence earlier tokens in the causal reader. All
    # spans, including the final-token readout, use the unpadded lengths.
    tokens = torch.tensor([ids + [0] * (width - len(ids)) for ids, *_ in prompts], device=reader.dev)
    grid = grid.to(reader.dev)
    pixels = batch["pixel_values"].to(reader.dev, reader.model.dtype)
    embedding = reader.model.get_image_features(pixels, grid, return_dict=True).pooler_output
    shared = SimpleNamespace(pooler_output=tuple(embedding) * len(prompts))
    reader._cap = {}
    try:
        try:
            reader.model(input_ids=tokens, mm_token_type_ids=(tokens == reader.pad_id).long(),
                         image_grid_thw=grid.expand(len(prompts), -1),
                         mm_encoder_outputs={"image": shared}, use_cache=False)
        except reader.dc.StopForward:
            pass  # Vega's hooks stop at the last requested feature layer.
        features, options = [], []
        for row, (ids, state, question, choices) in enumerate(prompts):
            h = {layer: reader._cap[layer][row].float() for layer in reader.capture}
            features.append(torch.stack([
                torch.stack((h[layer][state].mean(0), h[layer][question].mean(0), h[layer][len(ids)-1]))
                for layer in reader.feature_layers]))
            options.append(torch.stack([
                torch.stack([h[layer][span].mean(0) for layer in reader.option_layers])
                for span in choices]))
        return features, options, sum(len(p[0]) for p in prompts), []
    finally:
        reader._cap.clear()


def batched_reader(base):
    class ImageReader(base):
        def _features(self, state_text, qs, image=None, chunks=0, **kwargs):
            if image is None or chunks:
                return super()._features(state_text, qs, image, chunks=chunks, **kwargs)
            return image_features(self, state_text, qs, image)
    return ImageReader


def fuse_patch_projection(reader):
    """One Conv3d kernel covers one complete patch, so its dot product is linear."""
    import torch
    from torch import nn

    class PatchProjection(nn.Module):
        def __init__(self, conv):
            super().__init__()
            if (not isinstance(conv, nn.Conv3d) or conv.groups != 1 or any(conv.padding)
                    or conv.dilation != (1, 1, 1) or conv.stride != conv.kernel_size):
                raise ValueError("Unsupported Laya patch projection")
            self.weight, self.bias = conv.weight, conv.bias

        def forward(self, patches):
            if patches.shape[1:] != self.weight.shape[1:]:
                raise ValueError("Expected one non-overlapping image patch per row")
            flat = torch.nn.functional.linear(patches.flatten(1), self.weight.flatten(1), self.bias)
            return flat[:, :, None, None, None]

    patch = reader.model.model.visual.patch_embed
    patch.proj = PatchProjection(patch.proj).eval()
