import os
import platform
import socket
import time

import psutil

# info


# system
def get_os():
    if platform.system() == "Linux":
        try:
            os_info = platform.freedesktop_os_release()
            return os_info.get("PRETTY_NAME", os_info.get("NAME", "Linux"))
        except OSError:
            pass

    return f"{platform.system()} {platform.release()}"


def get_system_info():
    return {
        "hostname": socket.gethostname(),
        "os": get_os(),
        "kernel": platform.platform(),
        "arch": platform.machine(),
    }


# cpu
def get_cpu_model():
    try:
        with open("/proc/cpuinfo", "r") as f:
            for line in f:
                if line.startswith("model name"):
                    return line.split(":", 1)[1].strip()
    except OSError:
        pass
    return platform.processor() or "Unknown CPU"


def get_cpu_info():
    return {
        "model": get_cpu_model(),
        "cores": psutil.cpu_count(logical=False),
        "threads": psutil.cpu_count(logical=True),
    }


# capacities
def get_disks_info():
    disks = []
    for p in psutil.disk_partitions():
        try:
            usage = psutil.disk_usage(p.mountpoint)
            disks.append(
                {
                    "device": p.device,
                    "mountpoint": p.mountpoint,
                    "fstype": p.fstype,
                    "total": usage.total,
                }
            )
        except PermissionError:
            continue
    return disks


def get_capacity_info():
    return {
        "ram": psutil.virtual_memory().total,
        "swap": psutil.swap_memory().total,
        "disks": get_disks_info(),
    }


# stats


# timestamp
def get_timestamp():
    return int(time.time())


# system
def get_system_stats():
    return {
        "uptime": int(time.time() - psutil.boot_time()),
        "loadAvg": list(os.getloadavg()),
    }


# cpu
def get_cpu_stats():
    per_core = psutil.cpu_percent(interval=0.1, percpu=True)
    overall = round(sum(per_core) / len(per_core), 1) if per_core else 0.0
    freq = psutil.cpu_freq()

    return {
        "usage": overall,
        "per_core": per_core,
        "freq": round(freq.current) if freq else 0,
    }


# memory
def get_memory_stats():
    return {
        "ram_used": psutil.virtual_memory().used,
        "ram_percent": psutil.virtual_memory().percent,
        "swap_used": psutil.swap_memory().used,
        "swap_percent": psutil.swap_memory().percent,
    }


# network
def get_network_stats():
    return {
        "bytes_sent": psutil.net_io_counters().bytes_sent,
        "bytes_recv": psutil.net_io_counters().bytes_recv,
    }


# disks
def get_disks_stats():
    disks = []
    for p in psutil.disk_partitions():
        try:
            usage = psutil.disk_usage(p.mountpoint)
            disks.append(
                {
                    "mountpoint": p.mountpoint,
                    "used": usage.used,
                    "free": usage.free,
                    "percent": usage.percent,
                }
            )
        except PermissionError:
            continue
    return disks


# temperature
def get_temp_stats():
    results = []
    try:
        sensors = psutil.sensors_temperatures()
    except AttributeError:
        return results

    for chip, entries in sensors.items():
        for entry in entries:
            # Skip broken/unconnected firmware sensor values
            if entry.current is None or not (0 < entry.current < 200):
                continue
            results.append(
                {
                    "chip": chip,
                    "label": entry.label or chip,
                    "current": round(entry.current, 1),
                }
            )
    return results
