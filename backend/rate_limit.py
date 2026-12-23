import math
import threading
import time
from collections import deque

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

DEFAULT_LIMIT = 60
DEFAULT_WINDOW = 60
MAX_TRACKED_IPS = 1024


# rate limit /api/* per client IP with a sliding window
class RateLimitMiddleware(BaseHTTPMiddleware):
    def __init__(
        self,
        app,
        limit: int = DEFAULT_LIMIT,
        window: int = DEFAULT_WINDOW,
        max_ips: int = MAX_TRACKED_IPS,
    ):
        super().__init__(app)
        self.limit = limit
        self.window = window
        self.max_ips = max_ips
        self._hits: dict[str, deque[float]] = {}
        self._lock = threading.Lock()

    def _client_ip(self, request: Request) -> str:
        return request.client.host if request.client else "unknown"

    def _prune_idle(self, cutoff: float) -> None:
        for ip in [ip for ip, ts in self._hits.items() if not ts or ts[-1] <= cutoff]:
            del self._hits[ip]
        while len(self._hits) > self.max_ips:
            oldest_ip = min(self._hits, key=lambda ip: self._hits[ip][0])
            del self._hits[oldest_ip]

    # record a hit if allowed
    # returns (allowed, remaining, seconds until the oldest hit leaves the window)
    def _check(self, ip: str) -> tuple[bool, int, int]:
        now = time.monotonic()
        cutoff = now - self.window

        with self._lock:
            if len(self._hits) > self.max_ips:
                self._prune_idle(cutoff)

            timestamps = self._hits.get(ip)
            if timestamps is None:
                timestamps = deque()
                self._hits[ip] = timestamps

            while timestamps and timestamps[0] <= cutoff:
                timestamps.popleft()

            if len(timestamps) >= self.limit:
                retry_after = max(1, math.ceil(timestamps[0] + self.window - now))
                return False, 0, retry_after

            timestamps.append(now)
            remaining = self.limit - len(timestamps)
            retry_after = max(1, math.ceil(timestamps[0] + self.window - now))
            return True, remaining, retry_after

    async def dispatch(self, request: Request, call_next):
        path = request.url.path
        if path != "/api" and not path.startswith("/api/"):
            return await call_next(request)

        ip = self._client_ip(request)
        allowed, remaining, retry_after = self._check(ip)

        headers = {
            "X-RateLimit-Limit": str(self.limit),
            "X-RateLimit-Remaining": str(remaining),
            "X-RateLimit-Reset": str(int(time.time()) + retry_after),
        }

        if not allowed:
            headers["Retry-After"] = str(retry_after)
            return JSONResponse(
                status_code=429,
                content={"detail": "Rate limit exceeded."},
                headers=headers,
            )

        response = await call_next(request)
        for key, value in headers.items():
            response.headers[key] = value
        return response
