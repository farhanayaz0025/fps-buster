"""Transparent System Headroom Score derived strictly from real CPU and RAM usage."""

from __future__ import annotations

from typing import Any, Dict, Optional


def calculate_headroom_score(cpu_pct: Optional[float], ram_pct: Optional[float]) -> Dict[str, Any]:
    """Compute a 0-100 system headroom index from measured CPU and RAM utilization.

    Returns NOT AVAILABLE when metrics are missing — never fabricates a score.
    """
    if cpu_pct is None or ram_pct is None:
        return {
            "available": False,
            "score": None,
            "label": "NOT AVAILABLE",
            "basis": "Live CPU and RAM measurements required.",
        }

    cpu_clamped = max(0.0, min(100.0, float(cpu_pct)))
    ram_clamped = max(0.0, min(100.0, float(ram_pct)))
    score = int(round((100.0 - cpu_clamped) * 0.55 + (100.0 - ram_clamped) * 0.45))

    if score >= 75:
        label = "Ready"
    elif score >= 50:
        label = "Moderate Load"
    else:
        label = "High Load"

    return {
        "available": True,
        "score": score,
        "label": label,
        "basis": f"Computed from live CPU ({cpu_clamped:.1f}%) and RAM ({ram_clamped:.1f}%).",
    }
