export default function UsageBar({ percent, className = "" }) {
    const value = Number.isFinite(percent)
        ? Math.min(Math.max(percent, 0), 100)
        : 0;

    return (
        <div
            className={`h-1.5 overflow-hidden rounded-full bg-stone-800 ${className}`}
            aria-hidden="true"
        >
            <div
                className={`h-full rounded-full ${value >= 90 ? "bg-error" : "bg-brass"}`}
                style={{ width: `${value}%` }}
            />
        </div>
    );
}
