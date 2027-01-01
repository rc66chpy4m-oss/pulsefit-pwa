import React, { useRef, useState } from 'react';

export interface ChartPoint {
  key: string;
  /** Shown in the readout and the table */
  label: string;
  value: number;
}

interface ChartProps {
  /** Describes the chart to screen readers and titles the table */
  caption: string;
  points: ChartPoint[];
  format: (value: number) => string;
}

/** Pointer and arrow keys pick a point; otherwise the latest one is shown. */
function useActivePoint(count: number, locate: (ratio: number) => number) {
  const [active, setActive] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const clamp = (index: number) => Math.max(0, Math.min(count - 1, index));

  const handlers = {
    onPointerMove: (event: React.PointerEvent) => {
      const box = ref.current?.getBoundingClientRect();
      if (box) setActive(clamp(locate((event.clientX - box.left) / box.width)));
    },
    onPointerDown: (event: React.PointerEvent) => {
      const box = ref.current?.getBoundingClientRect();
      if (box) setActive(clamp(locate((event.clientX - box.left) / box.width)));
    },
    onPointerLeave: () => setActive(null),
    onBlur: () => setActive(null),
    onKeyDown: (event: React.KeyboardEvent) => {
      const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      if (step === 0) return;
      event.preventDefault();
      setActive((prev) => clamp((prev ?? count - 1) + step));
    },
  };
  return { active, shown: active ?? count - 1, ref, handlers };
}

const Readout: React.FC<{ point: ChartPoint; format: ChartProps['format'] }> = ({ point, format }) => (
  <p aria-live="polite" className="tnum mb-3 flex items-baseline gap-2">
    <span className="text-title2 text-ink">{format(point.value)}</span>
    <span className="text-sub text-ink-2">{point.label}</span>
  </p>
);

const DataTable: React.FC<ChartProps> = ({ caption, points, format }) => (
  <table className="sr-only">
    <caption>{caption}</caption>
    <tbody>
      {points.map((point) => (
        <tr key={point.key}>
          <th scope="row">{point.label}</th>
          <td>{format(point.value)}</td>
        </tr>
      ))}
    </tbody>
  </table>
);

export const ColumnChart: React.FC<ChartProps> = (props) => {
  const { caption, points, format } = props;
  const max = Math.max(1, ...points.map((point) => point.value));
  const { active, shown, ref, handlers } = useActivePoint(points.length, (ratio) =>
    Math.floor(ratio * points.length)
  );

  return (
    <div>
      <Readout point={points[shown]} format={format} />
      <div
        ref={ref}
        role="group"
        aria-label={`${caption}. Flèches gauche et droite pour parcourir.`}
        tabIndex={0}
        className="flex h-32 touch-pan-y items-end border-b border-line/15"
        {...handlers}
      >
        {points.map((point, index) => (
          <div key={point.key} className="flex h-full flex-1 items-end justify-center px-[3px]">
            <div
              className="w-full max-w-[24px] rounded-t bg-accent transition-opacity duration-micro"
              style={{
                height: `${Math.max(2, (point.value / max) * 100)}%`,
                opacity: active === null || active === index ? 1 : 0.4,
              }}
            />
          </div>
        ))}
      </div>
      <div aria-hidden className="tnum mt-1.5 flex justify-between text-cap text-ink-3">
        <span>{points[0].label}</span>
        {points.length > 1 && <span>{points[points.length - 1].label}</span>}
      </div>
      <DataTable {...props} />
    </div>
  );
};

interface LineChartProps extends ChartProps {
  /** 0..1 position of each point, so uneven gaps between dates stay visible */
  positions: number[];
}

export const LineChart: React.FC<LineChartProps> = ({ positions, ...props }) => {
  const { caption, points, format } = props;
  const values = points.map((point) => point.value);
  const low = Math.min(...values);
  const high = Math.max(...values);
  // At least 2 units tall, so a 200 g change does not look like a cliff
  const span = Math.max(2, (high - low) * 1.3);
  const floor = (low + high) / 2 - span / 2;
  const y = (value: number) => 100 - ((value - floor) / span) * 100;
  const line = points.map((point, i) => `${positions[i] * 100},${y(point.value)}`).join(' ');

  const { shown, active, ref, handlers } = useActivePoint(points.length, (ratio) =>
    positions.reduce(
      (best, position, i) => (Math.abs(position - ratio) < Math.abs(positions[best] - ratio) ? i : best),
      0
    )
  );

  return (
    <div>
      <Readout point={points[shown]} format={format} />
      <div
        ref={ref}
        role="group"
        aria-label={`${caption}. Flèches gauche et droite pour parcourir.`}
        tabIndex={0}
        className="relative mx-1.5 h-28 touch-pan-y border-b border-line/15"
        {...handlers}
      >
        <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
          <polygon points={`0,100 ${line} 100,100`} className="fill-accent/10" />
          <polyline
            points={line}
            fill="none"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            className="stroke-accent"
          />
        </svg>
        {active !== null && (
          <span
            aria-hidden
            className="absolute inset-y-0 w-px bg-line/25"
            style={{ left: `${positions[shown] * 100}%` }}
          />
        )}
        <span
          aria-hidden
          className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent ring-2 ring-surface"
          style={{ left: `${positions[shown] * 100}%`, top: `${y(points[shown].value)}%` }}
        />
      </div>
      <div aria-hidden className="tnum mt-1.5 flex justify-between text-cap text-ink-3">
        <span>{points[0].label}</span>
        <span>{points[points.length - 1].label}</span>
      </div>
      <DataTable {...props} />
    </div>
  );
};
