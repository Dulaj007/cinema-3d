import type { Layout } from "@/hall/layout";

/** One round dot per seat, all in one line of SVG. */
const dotsOf = ({ seats }: Layout) =>
  seats
    .map(
      (seat) =>
        `M${seat.x.toFixed(1)} ${(seat.z + (seat.kind === "box" ? 0.2 : 0)).toFixed(1)}h0`,
    )
    .join("");

/**
 * The hall from above, true to scale. The lines show how much of the screen somebody sees
 * from the marked seats.
 */
export function HallPlan({
  layout,
  seats,
  className,
  label,
}: {
  layout: Layout;
  seats: string[];
  className?: string;
  label?: string;
}) {
  const marked = seats.flatMap((id) => layout.byId.get(id) ?? []);
  const x = marked.reduce((sum, seat) => sum + seat.x, 0) / (marked.length || 1);
  const z = (marked[0]?.z ?? 12) - 0.3;
  const half = layout.screen.width / 2;
  const side = layout.room.wall + 0.23;
  const end = (layout.rows.at(-1)?.z ?? 18) + 1.35;
  return (
    <svg
      viewBox={`${-side} -1.2 ${side * 2} ${end + 1.2}`}
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <path
        d={`M${x} ${z}L${-half} 0Q0 -1.2 ${half} 0Z`}
        fill="var(--accent)"
        opacity="0.2"
        className="transition-all duration-500"
      />
      <path
        d={dotsOf(layout)}
        stroke="#fff"
        strokeOpacity="0.28"
        strokeWidth="0.42"
        strokeLinecap="round"
      />
      {marked.map((seat) => (
        <circle key={seat.id} cx={seat.x} cy={seat.z} r="0.42" fill="var(--accent)" />
      ))}
      <path
        d={`M${-half} 0Q0 -1.2 ${half} 0`}
        stroke="#fff"
        strokeWidth="0.2"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}
