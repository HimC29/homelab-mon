import {
    formatBytes,
    formatFreq,
    formatLoad,
    formatPercent,
    formatTemp,
    formatUptime,
} from "../format";
import SectionHeading from "./SectionHeading";
import Sparkline from "./Sparkline";
import UsageBar from "./UsageBar";

const CPU_SERIES = [{ key: "cpu", label: "CPU", color: "#c9a96a", fill: true }];
const RAM_SERIES = [
    { key: "ram", label: "Memory", color: "#c9a96a", fill: true },
];

export default function OverviewSection({ info, stats, history }) {
    const temperatures = stats.temperature.map((sensor) => sensor.current);
    const maxTemp = temperatures.length ? Math.max(...temperatures) : null;

    return (
        <section
            id="overview"
            aria-labelledby="overview-heading"
            className="scroll-mt-16 lg:scroll-mt-20"
        >
            <SectionHeading id="overview" title="Overview" />

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <article className="rounded-lg border border-stone-800 bg-panel p-5">
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <h3 className="text-sm font-medium text-stone-300">
                                CPU usage
                            </h3>
                            <p className="mt-1 font-mono text-xs text-stone-500">
                                {info.cpu.cores} cores / {info.cpu.threads}{" "}
                                threads
                            </p>
                        </div>
                        <p className="font-mono text-2xl font-medium tracking-tight text-stone-50 tabular-nums">
                            {formatPercent(stats.cpu.usage)}
                        </p>
                    </div>

                    <div className="mt-6">
                        <Sparkline
                            samples={history}
                            series={CPU_SERIES}
                            yDomain={[0, 100]}
                            formatValue={formatPercent}
                            label="CPU usage"
                        />
                    </div>

                    <div className="mt-4 flex items-baseline justify-between border-t border-stone-800 pt-3 font-mono text-xs">
                        <span className="text-stone-500">frequency</span>
                        <span className="text-stone-300 tabular-nums">
                            {formatFreq(stats.cpu.freq)}
                        </span>
                    </div>
                </article>

                <article className="rounded-lg border border-stone-800 bg-panel p-5">
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <h3 className="text-sm font-medium text-stone-300">
                                Memory
                            </h3>
                            <p className="mt-1 font-mono text-xs text-stone-500">
                                {formatBytes(stats.memory.ram_used)} of{" "}
                                {formatBytes(info.capacity.ram)}
                            </p>
                        </div>
                        <p className="font-mono text-2xl font-medium tracking-tight text-stone-50 tabular-nums">
                            {formatPercent(stats.memory.ram_percent)}
                        </p>
                    </div>

                    <div className="mt-6">
                        <Sparkline
                            samples={history}
                            series={RAM_SERIES}
                            yDomain={[0, 100]}
                            formatValue={formatPercent}
                            label="Memory usage"
                        />
                    </div>

                    <div className="mt-4 border-t border-stone-800 pt-3">
                        <div className="flex items-baseline justify-between font-mono text-xs">
                            <span className="text-stone-500">swap</span>
                            <span className="text-stone-300 tabular-nums">
                                {formatPercent(stats.memory.swap_percent)} ·{" "}
                                {formatBytes(stats.memory.swap_used)} /{" "}
                                {formatBytes(info.capacity.swap)}
                            </span>
                        </div>
                        <UsageBar
                            percent={stats.memory.swap_percent}
                            className="mt-2"
                        />
                    </div>
                </article>
            </div>

            <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-stone-800 pt-6 sm:grid-cols-3">
                <div>
                    <dt className="font-mono text-xs text-stone-500">
                        load average
                    </dt>
                    <dd className="mt-1 font-mono text-sm text-stone-200 tabular-nums">
                        {formatLoad(stats.system.loadAvg)}
                    </dd>
                </div>
                <div>
                    <dt className="font-mono text-xs text-stone-500">uptime</dt>
                    <dd className="mt-1 font-mono text-sm text-stone-200 tabular-nums">
                        {formatUptime(stats.system.uptime)}
                    </dd>
                </div>
                <div>
                    <dt className="font-mono text-xs text-stone-500">
                        max temperature
                    </dt>
                    <dd className="mt-1 font-mono text-sm text-stone-200 tabular-nums">
                        {formatTemp(maxTemp)}
                    </dd>
                </div>
            </dl>
        </section>
    );
}
