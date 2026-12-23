import { formatFreq, formatPercent } from "../format";
import SectionHeading from "./SectionHeading";
import UsageBar from "./UsageBar";

export default function CpuSection({ info, stats }) {
    return (
        <section
            id="cpu"
            aria-labelledby="cpu-heading"
            className="scroll-mt-16 border-t border-stone-800 pt-12 lg:scroll-mt-20"
        >
            <SectionHeading id="cpu" title="CPU" />

            <div className="mt-5 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
                <p className="font-mono text-sm text-stone-300">
                    {info.cpu.model}
                </p>
                <p className="font-mono text-xs text-stone-500">
                    {formatFreq(stats.cpu.freq)} · {info.cpu.cores} cores /{" "}
                    {info.cpu.threads} threads
                </p>
            </div>

            <ul className="mt-7 grid gap-x-8 gap-y-3 sm:grid-cols-2">
                {stats.cpu.per_core.map((value, index) => (
                    <li
                        key={index}
                        className="grid grid-cols-[4.5rem_minmax(0,1fr)_3.5rem] items-center gap-3"
                    >
                        <span className="font-mono text-xs text-stone-500">
                            core {index}
                        </span>
                        <UsageBar percent={value} />
                        <span className="text-right font-mono text-xs text-stone-300 tabular-nums">
                            {formatPercent(value)}
                        </span>
                    </li>
                ))}
            </ul>
        </section>
    );
}
