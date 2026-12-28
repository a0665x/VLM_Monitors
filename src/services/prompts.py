"""Risk prompt persistence utilities."""
from __future__ import annotations

import json
import threading
import unicodedata
from datetime import datetime, timezone
from pathlib import Path
from typing import List

from pydantic import BaseModel, Field

DEFAULT_PROMPT = "The baby is not visible in the frame"
DEFAULT_PATH = Path("data/risk_prompt.json")


class PromptHistoryEntry(BaseModel):
    version: int
    text: str
    updated_at: str
    updated_by: str | None = None


class RiskPrompt(BaseModel):
    version: int = Field(default=1, ge=1)
    text: str = Field(default=DEFAULT_PROMPT, min_length=1, max_length=1000)
    updated_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    updated_by: str | None = None
    default_flag: bool = True


class PromptHistory(BaseModel):
    entries: List[PromptHistoryEntry] = Field(default_factory=list)


class PromptStore:
    """Thread-safe persistence helper for the risk prompt JSON file."""

    def __init__(self, path: Path = DEFAULT_PATH) -> None:
        self.path = path
        self.history_path = path.parent / "prompt_history.json"
        self.cards_path = path.parent / "private" / "prompt_cards.json"
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()

    def load(self) -> RiskPrompt:
        with self._lock:
            return self._load_unlocked()

    def update(self, text: str, updated_by: str | None = None) -> RiskPrompt:
        text = text.strip()
        if not 1 <= len(text) <= 1000:
            raise ValueError("Enter 1–1000 characters.")

        with self._lock:
            current = self._load_unlocked()
            next_prompt = current.model_copy(
                update={
                    "version": current.version + 1,
                    "text": text,
                    "updated_at": datetime.now(timezone.utc).isoformat(),
                    "updated_by": updated_by,
                    "default_flag": False,
                }
            )
            self._write(next_prompt)
            self._append_to_history(text)
            return next_prompt

    def history(self, limit: int = 5) -> PromptHistory:
        # This method seems unused in the current app.py but keeping signature for compatibility
        # We will implement a simpler list retrieval for the UI
        prompt = self.load()
        entry = PromptHistoryEntry(
            version=prompt.version,
            text=prompt.text,
            updated_at=prompt.updated_at,
            updated_by=prompt.updated_by,
        )
        return PromptHistory(entries=[entry])
    
    def get_history_texts(self) -> List[str]:
        """Returns a list of unique historical prompts, most recent first."""
        if not self.history_path.exists():
            return [DEFAULT_PROMPT]
        try:
            data = json.loads(self.history_path.read_text())
            return data.get("texts", [DEFAULT_PROMPT])
        except Exception:
            return [DEFAULT_PROMPT]

    def cards(self) -> list[dict[str, str]]:
        """Named shortcuts outlive the rolling history and never configure JEV."""
        try:
            rows = json.loads(self.cards_path.read_text(encoding="utf-8"))
        except FileNotFoundError:
            return []
        if not isinstance(rows, list) or any(
            not isinstance(row, dict) or not all(isinstance(row.get(k), str) for k in ("name", "text"))
            for row in rows
        ):
            raise OSError("Invalid prompt cards")
        return rows

    def change_card(self, data: dict) -> list[dict[str, str]]:
        action = data.get("action")
        if action not in ("add", "edit", "remove"):
            raise ValueError("Invalid card action.")
        with self._lock:
            rows = self.cards()
            index = len(rows)
            if action != "add":
                # Compare the complete previous value so a stale tab cannot undo an edit.
                previous = data.get("previous")
                if previous not in rows:
                    raise LookupError("Prompt cards changed. Try again.")
                index = rows.index(previous)
                rows.pop(index)
            if action != "remove":
                name, text = data.get("name"), data.get("text")
                if not isinstance(name, str) or not isinstance(text, str):
                    raise ValueError("Enter a card name and a prompt.")
                name, text = " ".join(name.split()), text.strip()
                if not 1 <= len(name) <= 24 or not 1 <= len(text) <= 1000:
                    raise ValueError("Use 1–24 characters for the name and 1–1000 for the prompt.")
                key = unicodedata.normalize("NFKC", name).casefold()
                if any(unicodedata.normalize("NFKC", row["name"]).casefold() == key for row in rows):
                    raise ValueError("This card name is already in use.")
                if any(row["text"] == text for row in rows):
                    raise ValueError("A card already uses this prompt.")
                rows.insert(index, dict(name=name, text=text))
            self.cards_path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
            staged = self.cards_path.with_suffix(".tmp")
            staged.write_text(json.dumps(rows, ensure_ascii=False, indent=2), encoding="utf-8")
            staged.replace(self.cards_path)
            return rows

    def _append_to_history(self, text: str) -> None:
        """Appends text to history file if not already present."""
        texts = self.get_history_texts()
        if text in texts:
            # Move to top
            texts.remove(text)
        texts.insert(0, text)
        # Limit to last 50
        texts = texts[:50]
        self.history_path.write_text(json.dumps({"texts": texts}, indent=2))

    def _default_prompt(self) -> RiskPrompt:
        return RiskPrompt(text=DEFAULT_PROMPT, default_flag=True)

    def _load_unlocked(self) -> RiskPrompt:
        if self.path.exists():
            data = json.loads(self.path.read_text())
            return RiskPrompt(**data)
        prompt = self._default_prompt()
        self._write(prompt)
        return prompt

    def _write(self, prompt: RiskPrompt) -> None:
        tmp_path = self.path.with_suffix(".tmp")
        tmp_path.write_text(prompt.model_dump_json(indent=2))
        tmp_path.replace(self.path)


__all__ = ["PromptStore", "RiskPrompt", "PromptHistory", "PromptHistoryEntry"]
