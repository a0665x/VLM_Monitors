"""Logging helpers for the VLM_Monitors runtime."""
from __future__ import annotations

import logging
from logging.handlers import RotatingFileHandler
from pathlib import Path
from typing import Optional


def configure_logging(level: Optional[int] = None) -> None:
    """Configure root logging with a concise formatter."""
    Path("temp").mkdir(parents=True, exist_ok=True)
    log_level = level or logging.INFO
    # Routine requests include session URLs and camera identifiers.
    logging.getLogger('httpx').setLevel(logging.WARNING)
    logging.basicConfig(
        level=log_level,
        format="%(asctime)s | %(levelname)s | %(name)s: %(message)s",
        handlers=[
            RotatingFileHandler("temp/app.log",maxBytes=2**22,backupCount=3),
            logging.StreamHandler()
        ]
    )


__all__ = ["configure_logging"]
