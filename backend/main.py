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
from rate_limit import RateLimitMiddleware
from ttl_cache import TTLCache

app = FastAPI(title="homelab-mon")

cache = TTLCache(ttl=1)


# add before CORS so 429 responses still get CORS headers
app.add_middleware(RateLimitMiddleware, limit=60, window=60)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET"],
    allow_headers=["*"],
)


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


# data that shouldn't change
# call once when the page loads
@app.get("/api/info")
def info():
    return cache.get_or_set("info", build_info)


# live data
# call every few seconds
@app.get("/api/stats")
def stats():
    return cache.get_or_set("stats", build_stats)
