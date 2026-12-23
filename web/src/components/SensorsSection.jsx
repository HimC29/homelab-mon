import { formatTemp } from "../format";
import SectionHeading from "./SectionHeading";

export default function SensorsSection({ stats }) {
    const groups = new Map();
    for (const sensor of stats.temperature) {
        if (!groups.has(sensor.chip)) groups.set(sensor.chip, []);
        groups.get(sensor.chip).push(sensor);
    }
    const entries = [...groups.entries()];

    return (
        <section
            id="sensors"
            aria-labelledby="sensors-heading"
            className="scroll-mt-16 border-t border-stone-800 pt-12 lg:scroll-mt-20"
        >
            <SectionHeading id="sensors" title="Sensors" />

            {entries.length ? (
                <dl className="mt-8 divide-y divide-stone-800">
                    {entries.map(([chip, sensors]) => (
                        <div
                            key={chip}
                            className="grid gap-2 py-5 first:pt-0 last:pb-0 sm:grid-cols-[160px_minmax(0,1fr)] sm:gap-6"
                        >
                            <dt className="font-mono text-sm text-stone-500">
                                {chip}
                            </dt>
                            <dd className="grid grid-cols-1 gap-x-8 gap-y-1.5 font-mono text-sm text-stone-300 sm:grid-cols-2">
                                {sensors.map((sensor, index) => {
                                    const label =
                                        sensor.label === chip
                                            ? `sensor ${index + 1}`
                                            : sensor.label;

                                    return (
                                        <div
                                            key={`${label}-${index}`}
                                            className="flex justify-between gap-4"
                                        >
                                            <span className="text-stone-400">
                                                {label}
                                            </span>
                                            <span className="text-stone-100 tabular-nums">
                                                {formatTemp(sensor.current)}
                                            </span>
                                        </div>
                                    );
                                })}
                            </dd>
                        </div>
                    ))}
                </dl>
            ) : (
                <p className="mt-5 text-stone-400">
                    No temperature sensors found on this host.
                </p>
            )}
        </section>
    );
}
