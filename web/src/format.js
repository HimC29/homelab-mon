const BYTE_UNITS = ["B", "KB", "MB", "GB", "TB"];

// format a byte count with 1024-based units
export function formatBytes(bytes) {
    if (!Number.isFinite(bytes)) return "—";
    if (bytes < 1024) return `${Math.round(bytes)} B`;

    let value = bytes;
    let unit = 0;
    while (value >= 1024 && unit < BYTE_UNITS.length - 1) {
        value /= 1024;
        unit += 1;
    }

    const digits = value >= 100 ? 0 : 1;
    return `${value.toFixed(digits)} ${BYTE_UNITS[unit]}`;
}

// format bytes per second for network rates
export function formatRate(bytesPerSecond) {
    if (!Number.isFinite(bytesPerSecond)) return "—";
    return `${formatBytes(Math.max(0, bytesPerSecond))}/s`;
}

export function formatPercent(value) {
    if (!Number.isFinite(value)) return "—";
    return `${value.toFixed(1)}%`;
}

export function formatTemp(value) {
    if (!Number.isFinite(value)) return "—";
    return `${value.toFixed(1)}°C`;
}

export function formatFreq(mhz) {
    if (!Number.isFinite(mhz) || mhz <= 0) return "—";
    if (mhz >= 1000) return `${(mhz / 1000).toFixed(2)} GHz`;
    return `${Math.round(mhz)} MHz`;
}

export function formatUptime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "—";

    const total = Math.floor(seconds);
    const days = Math.floor(total / 86400);
    const hours = Math.floor((total % 86400) / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const secs = total % 60;

    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    if (minutes > 0) return `${minutes}m ${secs}s`;
    return `${secs}s`;
}

export function formatLoad(loadAvg) {
    if (!Array.isArray(loadAvg) || !loadAvg.length) return "—";
    return loadAvg.map((value) => value.toFixed(2)).join(" / ");
}

export function formatClock(timestampSeconds) {
    if (!Number.isFinite(timestampSeconds)) return "—";
    return new Date(timestampSeconds * 1000).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
    });
}
