import threading
from collections import deque
from typing import Any

SAMPLE_INTERVAL = 2
MAX_SAMPLES = 1800


# in-memory ring buffer of recent compact stats points
class StatsHistory:
    def __init__(self, maxlen: int = MAX_SAMPLES):
        self._samples: deque[dict[str, Any]] = deque(maxlen=maxlen)
        self._latest: dict[str, Any] | None = None
        self._lock = threading.Lock()

    # store the latest full snapshot and a compact history point
    def add(self, stats: dict[str, Any]) -> None:
        temperatures = [t["current"] for t in stats["temperature"]]
        point = {
            "timestamp": stats["timestamp"],
            "cpu": stats["cpu"]["usage"],
            "ram": stats["memory"]["ram_percent"],
            "swap": stats["memory"]["swap_percent"],
            "bytes_sent": stats["network"]["bytes_sent"],
            "bytes_recv": stats["network"]["bytes_recv"],
            "loadAvg": stats["system"]["loadAvg"],
            "temperature": max(temperatures) if temperatures else None,
        }
        with self._lock:
            self._samples.append(point)
            self._latest = stats

    # latest full stats snapshot
    def latest(self) -> dict[str, Any] | None:
        with self._lock:
            return self._latest

    # copy of the compact history points
    def samples(self) -> list[dict[str, Any]]:
        with self._lock:
            return list(self._samples)
