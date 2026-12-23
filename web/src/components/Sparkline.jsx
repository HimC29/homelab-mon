import { useMemo, useState } from "react";
import { formatClock } from "../format";

const VIEW_W = 600;
const VIEW_H = 140;
const PAD_Y = 10;
const MAX_POINTS = 180;

// keep the chart light when history has the full hour of samples
function downsample(samples, maxPoints) {
    if (samples.length <= maxPoints) return samples;

    const step = Math.ceil(samples.length / maxPoints);
    const reduced = [];
    for (let i = 0; i < samples.length; i += step) {
        reduced.push(samples[i]);
    }
    const last = samples[samples.length - 1];
    if (reduced[reduced.length - 1] !== last) reduced.push(last);
    return reduced;
}

// describe how much history the chart actually covers
function formatWindow(spanSeconds) {
    if (spanSeconds >= 5400) return "last hour";
    if (spanSeconds >= 60) return `last ${Math.round(spanSeconds / 60)}m`;
    return `last ${Math.max(0, Math.round(spanSeconds))}s`;
}

// small hand-rolled svg sparkline with a hover / keyboard readout
export default function Sparkline({
    samples,
    series,
    yDomain,
    formatValue,
    label,
    emptyLabel = "Waiting for samples…",
}) {
    const [activeIndex, setActiveIndex] = useState(null);
    const data = useMemo(() => downsample(samples, MAX_POINTS), [samples]);

    const chart = useMemo(() => {
        if (!data.length) return null;

        const tMin = data[0].timestamp;
        const tMax = data[data.length - 1].timestamp;
        const span = tMax - tMin;

        const minValue = yDomain ? yDomain[0] : 0;
        let maxValue = yDomain ? yDomain[1] : 1;

        if (!yDomain) {
            let seenMax = 0;
            for (const sample of data) {
                for (const item of series) {
                    const value = sample[item.key];
                    if (Number.isFinite(value) && value > seenMax) {
                        seenMax = value;
                    }
                }
            }
            maxValue = Math.max(seenMax * 1.12, 1);
        }

        const range = maxValue - minValue || 1;
        const xFor = (sample) => {
            if (span <= 0) return VIEW_W;
            return ((sample.timestamp - tMin) / span) * VIEW_W;
        };
        const yFor = (value) => {
            const clamped = Math.min(Math.max(value, minValue), maxValue);
            return (
                PAD_Y +
                (1 - (clamped - minValue) / range) * (VIEW_H - PAD_Y * 2)
            );
        };

        const lines = series.map((item) => {
            const points = data
                .filter((sample) => Number.isFinite(sample[item.key]))
                .map((sample) => ({
                    x: xFor(sample),
                    y: yFor(sample[item.key]),
                }));
            const path = points
                .map(
                    (point, index) =>
                        `${index === 0 ? "M" : "L"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`,
                )
                .join(" ");
            return { ...item, points, path };
        });

        const areaLine = lines.find((line) => line.fill);
        const areaPath =
            areaLine && areaLine.points.length > 1
                ? `${areaLine.path} L${areaLine.points[areaLine.points.length - 1].x.toFixed(1)} ${VIEW_H} L${areaLine.points[0].x.toFixed(1)} ${VIEW_H} Z`
                : null;

        return { lines, areaPath, xFor, yFor, span };
    }, [data, series, yDomain]);

    const lastIndex = data.length - 1;
    const safeIndex =
        activeIndex === null ? null : Math.min(activeIndex, lastIndex);
    const activeSample = safeIndex !== null ? data[safeIndex] : null;

    function handlePointerMove(event) {
        if (!data.length) return;
        const rect = event.currentTarget.getBoundingClientRect();
        const ratio = Math.min(
            Math.max((event.clientX - rect.left) / rect.width, 0),
            1,
        );
        setActiveIndex(Math.round(ratio * (data.length - 1)));
    }

    function handleKeyDown(event) {
        if (!data.length) return;
        const current = safeIndex ?? lastIndex;

        if (event.key === "ArrowLeft") {
            event.preventDefault();
            setActiveIndex(Math.max(0, current - 1));
        } else if (event.key === "ArrowRight") {
            event.preventDefault();
            setActiveIndex(Math.min(lastIndex, current + 1));
        } else if (event.key === "Home") {
            event.preventDefault();
            setActiveIndex(0);
        } else if (event.key === "End") {
            event.preventDefault();
            setActiveIndex(lastIndex);
        }
    }

    const latest = data[data.length - 1];
    const ariaLabel = latest
        ? `${label} over the ${chart ? formatWindow(chart.span) : "last hour"}. Latest ${series
              .map((item) => `${item.label} ${formatValue(latest[item.key])}`)
              .join(", ")}. Focus and use arrow keys to inspect.`
        : `${label}. ${emptyLabel}`;

    if (!data.length || !chart) {
        return (
            <div className="flex h-24 items-center font-mono text-xs text-stone-500">
                {emptyLabel}
            </div>
        );
    }

    const activeX = activeSample ? chart.xFor(activeSample) : null;

    return (
        <div
            role="img"
            tabIndex={0}
            aria-label={ariaLabel}
            onPointerMove={handlePointerMove}
            onPointerLeave={() => setActiveIndex(null)}
            onFocus={() => setActiveIndex(lastIndex)}
            onBlur={() => setActiveIndex(null)}
            onKeyDown={handleKeyDown}
        >
            <svg
                viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
                className="h-auto w-full touch-none"
                aria-hidden="true"
            >
                {chart.areaPath && (
                    <path
                        d={chart.areaPath}
                        fill={series.find((item) => item.fill)?.color}
                        fillOpacity="0.08"
                    />
                )}

                {chart.lines.map((line) => (
                    <path
                        key={line.key}
                        d={line.path}
                        fill="none"
                        stroke={line.color}
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        vectorEffect="non-scaling-stroke"
                    />
                ))}

                {activeSample && activeX !== null ? (
                    <>
                        <line
                            x1={activeX}
                            x2={activeX}
                            y1={0}
                            y2={VIEW_H}
                            stroke="#57534e"
                            strokeWidth="1"
                            vectorEffect="non-scaling-stroke"
                        />
                        {chart.lines.map((line) => {
                            const value = activeSample[line.key];
                            if (!Number.isFinite(value)) return null;
                            return (
                                <circle
                                    key={line.key}
                                    cx={activeX}
                                    cy={chart.yFor(value)}
                                    r="4"
                                    fill={line.color}
                                />
                            );
                        })}
                    </>
                ) : (
                    chart.lines.map((line) => {
                        const lastPoint = line.points[line.points.length - 1];
                        if (!lastPoint) return null;
                        return (
                            <circle
                                key={line.key}
                                cx={lastPoint.x}
                                cy={lastPoint.y}
                                r="3"
                                fill={line.color}
                            />
                        );
                    })
                )}
            </svg>

            <div className="mt-2 min-h-4 font-mono text-xs text-stone-500">
                {activeSample ? (
                    <span className="text-stone-300">
                        {formatClock(activeSample.timestamp)} ·{" "}
                        {series
                            .map(
                                (item) =>
                                    `${item.label} ${formatValue(activeSample[item.key])}`,
                            )
                            .join(" · ")}
                    </span>
                ) : (
                    <span>{formatWindow(chart.span)} · 2s samples</span>
                )}
            </div>
        </div>
    );
}
