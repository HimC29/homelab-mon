import asyncio
from contextlib import asynccontextmanager, suppress
from pathlib import Path

from collector import (
    get_capacity_info,
    get_cpu_info,
    get_cpu_stats,
    get_disks_stats,
    get_memory_stats,
    get_network_stats,
    get_system_info,
    get_system_stats,
    get_temp_stats,
    get_timestamp,
)
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from history import SAMPLE_INTERVAL, StatsHistory
from rate_limit import RateLimitMiddleware
from ttl_cache import TTLCache


def build_info():
    return {
        "system": get_system_info(),
        "cpu": get_cpu_info(),
        "capacity": get_capacity_info(),
    }


def build_stats():
    return {
        "timestamp": get_timestamp(),
        "system": get_system_stats(),
        "cpu": get_cpu_stats(),
        "memory": get_memory_stats(),
        "network": get_network_stats(),
        "disks": get_disks_stats(),
        "temperature": get_temp_stats(),
    }


cache = TTLCache(ttl=1)
history_store = StatsHistory()


# collect a sample on startup and keep sampling in the background
@asynccontextmanager
async def lifespan(app: FastAPI):
    history_store.add(await asyncio.to_thread(build_stats))

    async def sample_loop():
        while True:
            await asyncio.sleep(SAMPLE_INTERVAL)
            history_store.add(await asyncio.to_thread(build_stats))

    task = asyncio.create_task(sample_loop())
    try:
        yield
    finally:
        task.cancel()
        with suppress(asyncio.CancelledError):
            await task


app = FastAPI(title="homelab-mon", lifespan=lifespan)


# add before CORS so 429 responses still get CORS headers
app.add_middleware(RateLimitMiddleware, limit=60, window=60)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET"],
    allow_headers=["*"],
)


def current_stats():
    latest = history_store.latest()
    return latest if latest is not None else build_stats()


def history_payload():
    return {"interval": SAMPLE_INTERVAL, "samples": history_store.samples()}


# lightweight check for uptime monitors and tunnels
@app.get("/api/health")
def health():
    return {"status": "ok"}


# data that shouldn't change
# call once when the page loads
@app.get("/api/info")
def info():
    return cache.get_or_set("info", build_info)


# live data
# call every few seconds
@app.get("/api/stats")
def stats():
    return cache.get_or_set("stats", current_stats)


# history from before the page loaded
# call once when the page loads
@app.get("/api/history")
def history():
    return cache.get_or_set("history", history_payload)


# serve the built frontend at / when it exists
FRONTEND_DIST = Path(__file__).resolve().parent.parent / "web" / "dist"

if FRONTEND_DIST.is_dir():
    app.mount("/", StaticFiles(directory=FRONTEND_DIST, html=True), name="web")
