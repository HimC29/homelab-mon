import { formatBytes, formatPercent } from "../format";
import SectionHeading from "./SectionHeading";
import UsageBar from "./UsageBar";

export default function StorageSection({ info, stats }) {
    const infoByMount = new Map(
        (info?.capacity?.disks ?? []).map((disk) => [disk.mountpoint, disk]),
    );
    const disks = (stats?.disks ?? []).map((disk) => ({
        ...infoByMount.get(disk.mountpoint),
        ...disk,
    }));

    return (
        <section
            id="storage"
            aria-labelledby="storage-heading"
            className="scroll-mt-16 border-t border-stone-800 pt-12 lg:scroll-mt-20"
        >
            <SectionHeading id="storage" title="Storage" />

            {disks.length ? (
                <ul className="mt-8 divide-y divide-stone-800">
                    {disks.map((disk) => (
                        <li
                            key={disk.mountpoint}
                            className="py-5 first:pt-0 last:pb-0"
                        >
                            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                                    <span className="font-mono text-sm text-stone-100">
                                        {disk.mountpoint}
                                    </span>
                                    {disk.device || disk.fstype ? (
                                        <span className="font-mono text-xs text-stone-500">
                                            {[disk.device, disk.fstype]
                                                .filter(Boolean)
                                                .join(" · ")}
                                        </span>
                                    ) : null}
                                </div>
                                <span className="font-mono text-sm text-stone-300 tabular-nums">
                                    {formatPercent(disk.percent)}
                                </span>
                            </div>

                            <UsageBar percent={disk.percent} className="mt-3" />

                            <div className="mt-2 flex flex-wrap justify-between gap-x-4 gap-y-1 font-mono text-xs text-stone-500">
                                <span>{formatBytes(disk.used)} used</span>
                                <span>
                                    {formatBytes(disk.free)} free
                                    {disk.total
                                        ? ` · ${formatBytes(disk.total)} total`
                                        : ""}
                                </span>
                            </div>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="mt-5 text-stone-400">No mounted disks found.</p>
            )}
        </section>
    );
}
