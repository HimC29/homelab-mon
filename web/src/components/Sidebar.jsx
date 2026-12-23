import { formatClock } from "../format";

const SECTIONS = [
    { id: "overview", label: "Overview" },
    { id: "cpu", label: "CPU" },
    { id: "storage", label: "Storage" },
    { id: "network", label: "Network" },
    { id: "sensors", label: "Sensors" },
];

export default function Sidebar({ info, status, lastUpdated }) {
    const system = info?.system;
    const cpu = info?.cpu;

    const statusText =
        status === "error"
            ? "reconnecting…"
            : status === "live"
              ? "live · updates every 2s"
              : "connecting…";
    const dotClass =
        status === "error"
            ? "bg-error"
            : status === "live"
              ? "bg-brass motion-safe:animate-pulse"
              : "bg-stone-500";

    return (
        <header className="border-b border-stone-800 px-6 py-10 sm:px-10 lg:sticky lg:top-0 lg:flex lg:h-svh lg:flex-col lg:overflow-y-auto lg:border-b-0 lg:border-r lg:px-10 lg:py-14 xl:px-12">
            <div>
                <a href="/" className="font-mono text-sm text-stone-400">
                    homelab-mon<span className="text-brass">@</span>himc29
                </a>

                <h1 className="mt-8 text-4xl font-semibold tracking-tight text-stone-50">
                    {system?.hostname ?? "homelab"}
                </h1>

                <p className="mt-3 max-w-sm leading-relaxed text-stone-400">
                    {system?.os ?? "Connecting to the homelab API…"}
                </p>

                <div className="mt-5 space-y-1.5 font-mono text-xs text-stone-500">
                    {system ? <p>{system.kernel}</p> : null}
                    {info ? (
                        <p>
                            {system.arch} · {cpu.cores} cores / {cpu.threads}{" "}
                            threads
                        </p>
                    ) : null}
                    <p className="flex items-center gap-2">
                        <span
                            aria-hidden="true"
                            className={`inline-block h-1.5 w-1.5 rounded-full ${dotClass}`}
                        />
                        {statusText}
                    </p>
                    {lastUpdated ? (
                        <p>last update {formatClock(lastUpdated)}</p>
                    ) : null}
                </div>
            </div>

            <nav aria-label="Primary" className="mt-10 lg:mt-14">
                <ul className="flex flex-wrap gap-x-5 gap-y-2 lg:flex-col lg:flex-nowrap lg:gap-y-2.5">
                    {SECTIONS.map((section) => (
                        <li key={section.id}>
                            <a
                                href={`#${section.id}`}
                                className="font-mono text-sm text-stone-400 transition-colors hover:text-stone-100"
                            >
                                {section.label}
                            </a>
                        </li>
                    ))}
                </ul>
            </nav>
        </header>
    );
}
