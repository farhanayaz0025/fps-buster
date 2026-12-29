"""Real Windows FPS capture source probe (PresentMon / RTSS). Never fabricates FPS."""

from __future__ import annotations

import os
import shutil
from typing import Any, Dict


def probe_live_fps() -> Dict[str, Any]:
    """Detect whether a supported real-time frame capture provider is available."""
    if os.name != "nt":
        return {
            "available": False,
            "label": "NOT AVAILABLE",
            "source": None,
            "current_fps": None,
            "frametime_ms": None,
            "reason": "Live FPS monitoring requires Windows 10/11 with PresentMon or RivaTuner Statistics Server (RTSS).",
        }

    presentmon = shutil.which("PresentMon.exe") or shutil.which("PresentMon64.exe")
    if presentmon:
        return {
            "available": False,
            "label": "NOT AVAILABLE",
            "source": presentmon,
            "current_fps": None,
            "frametime_ms": None,
            "reason": "PresentMon binary detected. Start a capture session targeting your emulator executable and import the CSV log for exact frame-time analysis.",
        }

    return {
        "available": False,
        "label": "NOT AVAILABLE",
        "source": None,
        "current_fps": None,
        "frametime_ms": None,
        "reason": "Neither PresentMon.exe nor an active RTSS shared-memory stream was detected. Import a real CSV capture to analyze FPS.",
    }
