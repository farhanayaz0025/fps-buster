"""Real before/after performance snapshot capture and honest delta comparison."""

from __future__ import annotations

from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from typing import Any, Dict, Optional

from monitoring.fps_probe import probe_live_fps
from monitoring.system_monitor import collect_system_metrics


@dataclass
class MeasurementSnapshot:
    label: str
    captured_at: str
    cpu_pct: Optional[float]
    ram_pct: Optional[float]
    ram_used_mb: Optional[float]
    gpu_pct: Optional[float]
    fps_avg: Optional[float]
    frametime_ms: Optional[float]
    fps_status: str

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


def capture_snapshot(label: str = "Snapshot") -> MeasurementSnapshot:
    """Capture actual current system metrics without fabricating unavailable sensors."""
    metrics = collect_system_metrics()
    fps = probe_live_fps()

    if not metrics.get("available"):
        return MeasurementSnapshot(
            label=label,
            captured_at=datetime.now(timezone.utc).isoformat(),
            cpu_pct=None,
            ram_pct=None,
            ram_used_mb=None,
            gpu_pct=None,
            fps_avg=fps.get("current_fps"),
            frametime_ms=fps.get("frametime_ms"),
            fps_status="AVAILABLE" if fps.get("available") else "NOT AVAILABLE",
        )

    gpu = metrics.get("gpu") or {}
    return MeasurementSnapshot(
        label=label,
        captured_at=datetime.now(timezone.utc).isoformat(),
        cpu_pct=float(metrics["cpu_pct"]),
        ram_pct=float(metrics["ram_pct"]),
        ram_used_mb=round(float(metrics["ram_used_gb"]) * 1024, 1),
        gpu_pct=gpu.get("utilization_pct"),
        fps_avg=fps.get("current_fps"),
        frametime_ms=fps.get("frametime_ms"),
        fps_status="AVAILABLE" if fps.get("available") else "NOT AVAILABLE",
    )


def compare_snapshots(before: MeasurementSnapshot, after: MeasurementSnapshot) -> Dict[str, Any]:
    """Compare before/after snapshots honestly and report improvement, neutrality, or regression."""
    def delta(a: Optional[float], b: Optional[float]) -> Optional[float]:
        if a is None or b is None:
            return None
        return round(b - a, 2)

    cpu_delta = delta(before.cpu_pct, after.cpu_pct)
    ram_delta_mb = delta(before.ram_used_mb, after.ram_used_mb)
    gpu_delta = delta(before.gpu_pct, after.gpu_pct)
    fps_delta = delta(before.fps_avg, after.fps_avg)
    ft_delta = delta(before.frametime_ms, after.frametime_ms)

    score = 0
    measured_signals = 0
    # Lower CPU / RAM / frametime is better; higher FPS is better.
    if cpu_delta is not None and abs(cpu_delta) >= 2.0:
        measured_signals += 1
        score += 1 if cpu_delta < 0 else -1
    if ram_delta_mb is not None and abs(ram_delta_mb) >= 64.0:
        measured_signals += 1
        score += 1 if ram_delta_mb < 0 else -1
    if fps_delta is not None and abs(fps_delta) >= 1.5:
        measured_signals += 1
        score += 1 if fps_delta > 0 else -1
    if ft_delta is not None and abs(ft_delta) >= 0.8:
        measured_signals += 1
        score += 1 if ft_delta < 0 else -1

    if measured_signals == 0:
        verdict = "No Measurable Change"
        summary = "Differences between snapshots are within normal measurement noise."
    elif score > 0:
        verdict = "Improved"
        summary = "Measured resource overhead decreased or frame pacing improved."
    elif score < 0:
        verdict = "Deteriorated"
        summary = "Measured load increased or performance worsened after the change. Consider restoring original settings."
    else:
        verdict = "Mixed Results"
        summary = "Some metrics improved while others worsened. Review individual deltas below."

    return {
        "before": before.to_dict(),
        "after": after.to_dict(),
        "deltas": {
            "cpu_pct": cpu_delta,
            "ram_used_mb": ram_delta_mb,
            "gpu_pct": gpu_delta,
            "fps_avg": fps_delta,
            "frametime_ms": ft_delta,
        },
        "verdict": verdict,
        "summary": summary,
    }
