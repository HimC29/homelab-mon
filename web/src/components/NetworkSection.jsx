import { useMemo } from "react";
import { formatBytes, formatRate } from "../format";
import SectionHeading from "./SectionHeading";
import Sparkline from "./Sparkline";

const NETWORK_SERIES = [
    { key: "recv", label: "received", color: "#c9a96a", fill: true },
    { key: "sent", label: "sent", color: "#a8a29e" },
];

// network counters are cumulative, so derive rates from consecutive samples
function withNetworkRates(samples) {
    const points = [];
    for (let i = 1; i < samples.length; i++) {
        const previous = samples[i - 1];
        const current = samples[i];
        const dt = current.timestamp - previous.timestamp;
        if (dt <= 0) continue;

        points.push({
            timestamp: current.timestamp,
            recv: Math.max(0, (current.bytes_recv - previous.bytes_recv) / dt),
            sent: Math.max(0, (current.bytes_sent - previous.bytes_sent) / dt),
        });
    }
    return points;
}

export default function NetworkSection({ stats, history }) {
    const points = useMemo(() => withNetworkRates(history), [history]);
    const latest = points[points.length - 1];
    const recvRate = latest?.recv ?? 0;
    const sentRate = latest?.sent ?? 0;

    return (
        <section
            id="network"
            aria-labelledby="network-heading"
            className="scroll-mt-16 border-t border-stone-800 pt-12 lg:scroll-mt-20"
        >
            <SectionHeading id="network" title="Network" />

            <div className="mt-6 rounded-lg border border-stone-800 bg-panel p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-3">
                    <div>
                        <p className="font-mono text-xs text-stone-500">
                            ↓ received
                        </p>
                        <p className="mt-1 font-mono text-2xl font-medium tracking-tight text-stone-50 tabular-nums">
                            {formatRate(recvRate)}
                        </p>
                    </div>
                    <div>
                        <p className="font-mono text-xs text-stone-500">
                            ↑ sent
                        </p>
                        <p className="mt-1 font-mono text-2xl font-medium tracking-tight text-stone-50 tabular-nums">
                            {formatRate(sentRate)}
                        </p>
                    </div>
                </div>

                <div className="mt-5">
                    <Sparkline
                        samples={points}
                        series={NETWORK_SERIES}
                        formatValue={formatRate}
                        label="Network throughput"
                        emptyLabel="Collecting network rates…"
                    />
                </div>

                <div className="mt-4 flex flex-wrap justify-between gap-x-4 gap-y-1 border-t border-stone-800 pt-3 font-mono text-xs text-stone-500">
                    <span>
                        total received {formatBytes(stats.network.bytes_recv)}
                    </span>
                    <span>
                        total sent {formatBytes(stats.network.bytes_sent)}
                    </span>
                </div>
            </div>
        </section>
    );
}
