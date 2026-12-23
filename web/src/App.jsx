import { useEffect, useState } from "react";

import CpuSection from "./components/CpuSection";
import NetworkSection from "./components/NetworkSection";
import OverviewSection from "./components/OverviewSection";
import SensorsSection from "./components/SensorsSection";
import Sidebar from "./components/Sidebar";
import StorageSection from "./components/StorageSection";

const POLL_MS = 2000;
const MAX_POINTS = 1800;
const currentYear = new Date().getFullYear();

// turn a full stats snapshot into the compact shape used by /api/history
function statsToPoint(stats) {
    const temperatures = (stats.temperature ?? []).map(
        (sensor) => sensor.current,
    );
    return {
        timestamp: stats.timestamp,
        cpu: stats.cpu.usage,
        ram: stats.memory.ram_percent,
        swap: stats.memory.swap_percent,
        bytes_sent: stats.network.bytes_sent,
        bytes_recv: stats.network.bytes_recv,
        loadAvg: stats.system.loadAvg,
        temperature: temperatures.length ? Math.max(...temperatures) : null,
    };
}

// append a live point, deduping the timestamp shared with cached history
function appendPoint(samples, point) {
    const last = samples[samples.length - 1];
    if (last && point.timestamp <= last.timestamp) {
        if (point.timestamp === last.timestamp) {
            return [...samples.slice(0, -1), point];
        }
        return samples;
    }

    const next = [...samples, point];
    return next.length > MAX_POINTS
        ? next.slice(next.length - MAX_POINTS)
        : next;
}

async function fetchJson(url) {
    const response = await fetch(url);
    if (!response.ok) {
        if (response.status === 429) {
            throw new Error("Rate limit reached. Slowing down…");
        }
        throw new Error(`HTTP ${response.status}`);
    }
    return response.json();
}

export default function App() {
    const [info, setInfo] = useState(null);
    const [stats, setStats] = useState(null);
    const [history, setHistory] = useState([]);
    const [error, setError] = useState(null);

    // load info + history + first stats once, then poll stats every 2s
    useEffect(() => {
        let cancelled = false;
        let initialized = false;
        let timerId = null;

        async function tick() {
            if (document.hidden && initialized) return;

            try {
                if (!initialized) {
                    const [infoData, historyData, statsData] =
                        await Promise.all([
                            fetchJson("/api/info"),
                            fetchJson("/api/history"),
                            fetchJson("/api/stats"),
                        ]);
                    if (cancelled) return;

                    const samples = Array.isArray(historyData.samples)
                        ? historyData.samples
                        : [];
                    setInfo(infoData);
                    setStats(statsData);
                    setHistory(appendPoint(samples, statsToPoint(statsData)));
                    initialized = true;
                } else {
                    const statsData = await fetchJson("/api/stats");
                    if (cancelled) return;

                    setStats(statsData);
                    setHistory((previous) =>
                        appendPoint(previous, statsToPoint(statsData)),
                    );
                }
                setError(null);
            } catch (requestError) {
                if (!cancelled) {
                    setError(
                        requestError instanceof Error
                            ? requestError.message
                            : "Request failed",
                    );
                }
            }
        }

        async function start() {
            await tick();
            if (cancelled) return;
            timerId = window.setInterval(tick, POLL_MS);
        }
        start();

        // catch up immediately when the tab becomes visible again
        function handleVisibility() {
            if (!document.hidden) tick();
        }
        document.addEventListener("visibilitychange", handleVisibility);

        return () => {
            cancelled = true;
            window.clearInterval(timerId);
            document.removeEventListener("visibilitychange", handleVisibility);
        };
    }, []);

    const status = error ? "error" : stats ? "live" : "loading";
    const ready = Boolean(info && stats);

    return (
        <div className="mx-auto w-full max-w-6xl lg:grid lg:grid-cols-[minmax(300px,360px)_minmax(0,1fr)]">
            <Sidebar
                info={info}
                status={status}
                lastUpdated={stats?.timestamp}
            />

            <main className="min-w-0 px-6 py-12 sm:px-10 lg:px-14 lg:py-16">
                <div className="max-w-3xl space-y-12 lg:space-y-16">
                    {error ? (
                        <p
                            role="status"
                            className="rounded-lg border border-stone-700 bg-panel px-4 py-3 text-sm text-stone-300"
                        >
                            Error: {error} Retrying every 2 seconds.
                        </p>
                    ) : null}

                    {ready ? (
                        <>
                            <OverviewSection
                                info={info}
                                stats={stats}
                                history={history}
                            />
                            <CpuSection info={info} stats={stats} />
                            <StorageSection info={info} stats={stats} />
                            <NetworkSection stats={stats} history={history} />
                            <SensorsSection stats={stats} />
                        </>
                    ) : !error ? (
                        <p className="font-mono text-sm text-stone-400">
                            Connecting to the homelab API…
                        </p>
                    ) : null}
                </div>

                <footer className="mt-20 max-w-3xl border-t border-stone-800 pt-6 font-mono text-xs text-stone-500">
                    {currentYear} homelab-mon · made by Him C.{" "}
                    <a
                        href="https://himc29.dev"
                        className="text-stone-400 transition-colors hover:text-brass hover:underline"
                    >
                        himc29.dev
                    </a>
                </footer>
            </main>
        </div>
    );
}
