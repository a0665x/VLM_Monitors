"""Async Ollama HTTP client wrapper."""
from __future__ import annotations

import base64
from functools import lru_cache
import logging
import time
import json
from dataclasses import dataclass
import os
from typing import Any, Dict, Optional

try:  # pragma: no cover - allow test environments without httpx installed
    import httpx  # type: ignore
except Exception:  # pragma: no cover
    httpx = None  # type: ignore

logger = logging.getLogger(__name__)


class OllamaError(RuntimeError):
    """Raised when the Ollama API reports a failure."""


@dataclass
class OllamaResponse:
    text: str
    model: str
    latency_ms: int
    confidence: float
    risk: bool


@lru_cache(maxsize=64)
def _model_capabilities(base_url: str, model: str, digest: str):
    """Cache small capability lists only. A changed model digest forces rediscovery."""
    with httpx.Client(timeout=3.0) as client:
        response = client.post(f"{base_url}/api/show", json={"name": model})
        response.raise_for_status()
        details = response.json()
    if details.get("remote_model") or details.get("remote_host"):
        return frozenset()
    capabilities = details.get("capabilities")
    if isinstance(capabilities, list):
        return frozenset(capabilities)

    # Older servers may only expose the underlying model family and template.
    families = details.get("details", {}).get("families") or []
    info = str(details.get("model_info", {})).lower()
    matches = set()
    if (any(f in ("clip", "mllama", "minicpm-v") for f in families)
            or any(k in info for k in ("vision", "clip", "projector"))
            or any(k in model.lower() for k in ("vision", "llava", "minicpm", "vl"))):
        matches.add("vision")
    tool_families = ("llama3.1", "llama3.2", "mistral-nemo", "qwen2.5", "command-r", "firefunction")
    if "tool" in (details.get("template") or "").lower() or any(f in tool_families for f in families):
        matches.add("tools")
    return frozenset(matches)


class OllamaClient:
    """Thin wrapper around the Ollama HTTP endpoints."""

    def __init__(
        self,
        base_url: str = "http://localhost:11434",
        model: str = "qwen3-vl:8b",
        timeout: float = 30.0,
    ) -> None:
        configured_base_url = os.getenv("OLLAMA_BASE_URL") or os.getenv("OLLAMA_HOST") or base_url
        self.base_url = configured_base_url.rstrip("/")
        self.model = model
        self.timeout = timeout

    @staticmethod
    def _generation_options():
        return {"num_ctx": int(os.getenv("VLM_CONTEXT_LENGTH", "2048")),
                "temperature": float(os.getenv("VLM_TEMPERATURE", "0")),
                "num_predict": int(os.getenv("VLM_MAX_TOKENS", "128"))}

    def _payload(self, system_prompt, user_prompt, image_bytes, model, stream, *, description=False):
        selected = model or self.model
        payload = {
            "model": selected,
            "prompt": f"{system_prompt}\n\n{user_prompt}",
            "stream": stream,
            "options": self._generation_options(),
            "keep_alive": max(5, int(os.getenv("MODEL_IDLE_SECONDS", "300"))),
        }
        # Thinking can exhaust the short answer budget before the first visible token.
        if any(family in selected.lower() for family in ("qwen3-vl", "qwen3.5", "qwen3.6")):
            payload["think"] = False
        # Qwen3-VL may consume hundreds of tokens before returning even one
        # sentence on Ollama builds that ignore think=False for images.
        if description and "qwen3-vl" in selected.lower():
            options = payload["options"]
            options["num_predict"] = max(options["num_predict"], 768)
        if image_bytes:
            payload["images"] = [base64.b64encode(image_bytes).decode("ascii")]
        return payload

    async def ensure_model(self) -> None:
        """Verify the configured model exists on the local Ollama instance."""
        if httpx is None:  # pragma: no cover - dependency missing during certain tests
            raise OllamaError("httpx is not installed; install requirements to query Ollama.")
        url = f"{self.base_url}/api/tags"
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            resp = await client.get(url)
            resp.raise_for_status()
            payload = resp.json()

        models = {item.get("name") for item in payload.get("models", [])}
        if self.model not in models:
            raise OllamaError(
                f"Model {self.model} not found. Run `ollama pull {self.model}` before launching."
            )

    async def generate(
        self,
        system_prompt: str,
        user_prompt: str,
        image_bytes: Optional[bytes] = None,
        model: Optional[str] = None,
        *, description: bool = False,
    ) -> OllamaResponse:
        """Call the /api/generate endpoint with the provided prompts and optional image."""
        if httpx is None:  # pragma: no cover - dependency missing during certain tests
            raise OllamaError("httpx is not installed; install requirements to query Ollama.")
        
        payload = self._payload(system_prompt, user_prompt, image_bytes, model, False, description=description)
        url = f"{self.base_url}/api/generate"
        start = time.perf_counter()
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            resp = await client.post(url, json=payload)
            try:
                resp.raise_for_status()
            except httpx.HTTPStatusError as exc:
                logger.error("Ollama HTTP error: %s", exc)
                raise OllamaError(str(exc)) from exc
            data = resp.json()

        elapsed_ms = int((time.perf_counter() - start) * 1000)
        # For /api/generate, response is in "response" field not "message"
        text = data.get("response", "")
        if not text.strip():
            raise OllamaError("Vision model returned an empty answer")
        latency_ms = int(data.get("total_duration", elapsed_ms * 1000) / 1_000_000)
        if not latency_ms:
            latency_ms = elapsed_ms

        confidence = self._extract_confidence(text)
        risk = self._detect_risk(text, confidence)
        logger.debug("Ollama response: model=%s risk=%s conf=%.2f", self.model, risk, confidence)
        return OllamaResponse(
            text=text,
            model=data.get("model", self.model),
            latency_ms=latency_ms,
            confidence=confidence,
            risk=risk,
        )

    async def generate_stream(
        self,
        system_prompt: str,
        user_prompt: str,
        image_bytes: Optional[bytes] = None,
        model: Optional[str] = None,
        on_chunk=None,
        *, description: bool = False,
    ) -> OllamaResponse:
        """Call the /api/generate endpoint in streaming mode and forward partial text."""
        if httpx is None:  # pragma: no cover - dependency missing during certain tests
            raise OllamaError("httpx is not installed; install requirements to query Ollama.")

        payload = self._payload(system_prompt, user_prompt, image_bytes, model, True, description=description)
        url = f"{self.base_url}/api/generate"
        start = time.perf_counter()
        chunks: list[str] = []
        model_name = model or self.model

        async with httpx.AsyncClient(timeout=self.timeout) as client:
            async with client.stream("POST", url, json=payload) as resp:
                try:
                    resp.raise_for_status()
                except httpx.HTTPStatusError as exc:
                    logger.error("Ollama streaming HTTP error: %s", exc)
                    raise OllamaError(str(exc)) from exc

                async for line in resp.aiter_lines():
                    if not line:
                        continue
                    data = json.loads(line)
                    if data.get("error"):
                        raise OllamaError("Vision model failed during generation")
                    model_name = data.get("model", model_name)
                    piece = data.get("response", "")
                    if piece:
                        chunks.append(piece)
                        if on_chunk is not None:
                            on_chunk("".join(chunks), False)
                    if data.get("done"):
                        break

        elapsed_ms = int((time.perf_counter() - start) * 1000)
        text = "".join(chunks)
        if not text.strip():
            raise OllamaError("Vision model returned an empty answer")
        confidence = self._extract_confidence(text)
        risk = self._detect_risk(text, confidence)
        if on_chunk is not None:
            on_chunk(text, True)
        return OllamaResponse(
            text=text,
            model=model_name,
            latency_ms=elapsed_ms,
            confidence=confidence,
            risk=risk,
        )

    @staticmethod
    def _extract_confidence(text: str) -> float:
        """Attempt to extract a numeric confidence score from the textual answer."""
        marker = "confidence:"
        lowered = text.lower()
        if marker in lowered:
            try:
                value = lowered.split(marker, 1)[1].split()[0]
                return max(0.0, min(1.0, float(value)))
            except (ValueError, IndexError):
                pass
        return 0.5  # neutral default

    @staticmethod
    def _detect_risk(text: str, confidence: float) -> bool:
        """Derive a coarse risk flag from the response text + confidence."""
        keywords = ["unsafe", "danger", "risk", "fall"]
        text_lower = text.lower()
        if any(word in text_lower for word in keywords):
            return confidence >= 0.4
        return confidence >= 0.8


    @staticmethod
    def get_models(base_url: str = "http://localhost:11434", capability: Optional[str] = None) -> list[str]:
        """
        Fetch models from Ollama and optionally filter by capability ('vision' or 'tools').
        """
        try:
            if httpx is None:
                return []
            
            base_url = (os.getenv("OLLAMA_BASE_URL") or os.getenv("OLLAMA_HOST") or base_url).rstrip("/")
            url = f"{base_url}/api/tags"
            
            # Recheck installed tags even on a cache hit, so removals are immediately visible.
            with httpx.Client(timeout=5.0) as client:
                resp = client.get(url)
                resp.raise_for_status()
                models = resp.json().get("models", [])
            if not capability:
                return [m["name"] for m in models]
            filtered = []
            for item in models:
                if item.get("remote_model") or item.get("remote_host"):
                    continue
                name, digest = item["name"], item.get("digest")
                try:
                    inspect = _model_capabilities if digest else _model_capabilities.__wrapped__
                    if capability in inspect(base_url, name, digest):
                        filtered.append(name)
                except Exception as exc:
                    logger.warning("Failed to inspect model %s: %s", name, exc)
            return filtered
        except Exception as e:
            logger.error(f"Error fetching models: {e}")
            return []


    @staticmethod
    def unload_model(model_name: str, base_url: str = "http://localhost:11434") -> None:
        """
        Explicitly unload a model from memory by setting keep_alive to 0.
        """
        try:
            if httpx is None:
                return
            
            base_url = (os.getenv("OLLAMA_BASE_URL") or os.getenv("OLLAMA_HOST") or base_url).rstrip("/")
            url = f"{base_url}/api/generate"
            
            payload = {
                "model": model_name,
                "keep_alive": 0
            }
            
            # Use a short timeout, we just want to trigger the unload
            with httpx.Client(timeout=2.0) as client:
                client.post(url, json=payload)
                logger.info(f"Requested unload for model: {model_name}")
                
        except Exception as e:
            logger.warning(f"Failed to unload model {model_name}: {e}")


__all__ = ["OllamaClient", "OllamaResponse", "OllamaError"]
