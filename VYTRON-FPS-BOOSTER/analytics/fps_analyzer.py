"""Honest FPS and frame-time analysis from real imported captures (never fabricated)."""

from __future__ import annotations

import csv
import io
from dataclasses import asdict, dataclass
from typing import Dict, List


@dataclass
class FpsReport:
    available: bool
    source: str
    sample_count: int
    avg_fps: float
    min_fps: float
    max_fps: float
    low_1pct_fps: float
    avg_frametime_ms: float
    stutter_count: int
    frametimes_ms: List[float]
    stutter_indices: List[int]


def analyze_frametimes(frametimes_ms: List[float], source: str = "Imported capture") -> Dict[str, object]:
    """Compute FPS metrics, 1% lows, and stutter events from measured frame times (ms)."""
    clean = [float(v) for v in frametimes_ms if v is not None and 0.5 <= float(v) <= 1000.0]
    if not clean:
        return {
            "available": False,
            "source": source,
            "reason": "No valid frame-time samples provided. Attach PresentMon/RTSS or import a CSV capture.",
            "sample_count": 0,
        }

    fps_values = [1000.0 / ft for ft in clean]
    avg_ft = sum(clean) / len(clean)
    avg_fps = 1000.0 / avg_ft
    sorted_fps = sorted(fps_values)
    idx_1pct = max(0, int(len(sorted_fps) * 0.01) - 1)
    low_1pct = sorted_fps[idx_1pct]

    # A frame spike >= 1.75x median frame time and >= 22ms indicates visible stutter.
    sorted_ft = sorted(clean)
    median_ft = sorted_ft[len(sorted_ft) // 2]
    stutter_threshold = max(22.0, median_ft * 1.75)
    stutter_indices = [i for i, ft in enumerate(clean) if ft >= stutter_threshold]

    return asdict(
        FpsReport(
            available=True,
            source=source,
            sample_count=len(clean),
            avg_fps=round(avg_fps, 1),
            min_fps=round(min(fps_values), 1),
            max_fps=round(max(fps_values), 1),
            low_1pct_fps=round(low_1pct, 1),
            avg_frametime_ms=round(avg_ft, 2),
            stutter_count=len(stutter_indices),
            frametimes_ms=[round(ft, 2) for ft in clean],
            stutter_indices=stutter_indices,
        )
    )


def parse_frametime_csv(csv_text: str, source: str = "CSV Import") -> Dict[str, object]:
    """Parse PresentMon-style or simple FrameTime/FPS CSV text."""
    reader = csv.DictReader(io.StringIO(csv_text.strip()))
    if not reader.fieldnames:
        return analyze_frametimes([], source=source)

    lower_fields = {f.strip().lower(): f for f in reader.fieldnames}
    ft_col = lower_fields.get("msbetweenpresents") or lower_fields.get("frametime_ms") or lower_fields.get("frametime")
    fps_col = lower_fields.get("fps")

    samples: List[float] = []
    for row in reader:
        try:
            if ft_col and row.get(ft_col):
                samples.append(float(row[ft_col]))
            elif fps_col and row.get(fps_col):
                fps_val = float(row[fps_col])
                if fps_val > 0:
                    samples.append(1000.0 / fps_val)
        except (ValueError, TypeError):
            continue
    return analyze_frametimes(samples, source=source)
