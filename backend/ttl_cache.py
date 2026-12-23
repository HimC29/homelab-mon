import threading
import time
from collections.abc import Callable
from typing import Any


# simple in-memory TTL cache for a single process
class TTLCache:
    def __init__(self, ttl: float):
        self.ttl = ttl
        self._values: dict[str, tuple[float, Any]] = {}
        self._lock = threading.Lock()

    # return cached value if fresh, otherwise compute and store it
    def get_or_set(self, key: str, factory: Callable[[], Any]) -> Any:
        # hold the lock while computing so concurrent misses don't repeat work
        with self._lock:
            entry = self._values.get(key)
            if entry is not None and time.monotonic() < entry[0]:
                return entry[1]

            value = factory()
            self._values[key] = (time.monotonic() + self.ttl, value)
            return value
