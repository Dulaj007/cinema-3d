import { useId } from "react";

/**
 * The hills of Nawalapitiya at night, with the train that climbs towards the tea country.
 * Every ridge is drawn from a few waves, so it costs no picture. The drawing is as high as its box and
 * much wider than any screen: a wide window shows more hills and never cuts off their tops.
 */
const W = 6000;
const H = 420;
const POINTS = 160;

const ridge = (
  base: number,
  waves: [height: number, length: number, shift: number][],
) => {
  const points = Array.from({ length: POINTS + 1 }, (_, i) => {
    const x = (i / POINTS) * W - W / 2;
    const y = waves.reduce(
      (sum, [height, length, shift]) =>
        sum - height * Math.sin((x / length) * 2 * Math.PI + shift),
      base,
    );
    return [Math.round(x + W / 2), Math.round(y * 10) / 10];
  });
  // Through the middle between every two points, so that no corner is left.
  const line = points
    .slice(1)
    .map(
      ([x, y], i) =>
        `${points[i].join(" ")} ${(points[i][0] + x) / 2} ${((points[i][1] + y) / 2).toFixed(1)}`,
    );
  return `M0 ${H}V${points[0][1]}Q${line.join("Q")}L${W} ${points[POINTS][1]}V${H}Z`;
};

const far = ridge(104, [
  [46, 1250, 0.4],
  [22, 430, 2.1],
  [5, 130, 1],
]);
const middle = ridge(188, [
  [42, 900, 2.6],
  [18, 310, 0.6],
  [4, 105, 3],
]);
const near = ridge(272, [
  [52, 1060, 3.5],
  [17, 390, 1.7],
  [3, 110, 0],
]);

/** The height of the rails. */
const RAIL = 236;

const sheet = { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "xMidYMin slice" };

export function Hills({ className }: { className?: string }) {
  const id = useId();
  const fade = (name: string, top: string, bottom: string, from: number) => (
    <linearGradient
      id={id + name}
      gradientUnits="userSpaceOnUse"
      x1="0"
      x2="0"
      y1={from}
      y2={from + 190}
    >
      <stop stopColor={top} />
      <stop offset="1" stopColor={bottom} />
    </linearGradient>
  );
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute inset-x-0 overflow-hidden ${className ?? ""}`}
    >
      <svg {...sheet} className="absolute inset-0 size-full">
        <defs>
          {fade("far", "#331f3b", "#5b3450", 40)}
          {fade("middle", "#21152a", "#40263f", 130)}
          <pattern
            id={`${id}arches`}
            width="58"
            height={H}
            y={RAIL + 9}
            patternUnits="userSpaceOnUse"
          >
            <path d={`M0 0H58V9H52V${H}H52V30A23 23 0 0 0 6 30V${H}H0Z`} fill="#150e1b" />
          </pattern>
        </defs>
        <path d={far} fill={`url(#${id}far)`} />
        <path d={middle} fill={`url(#${id}middle)`} />
        <rect y={RAIL + 9} width={W} height={H} fill={`url(#${id}arches)`} />
      </svg>
      <div className="train absolute inset-0">
        <svg viewBox={`0 0 156 ${H}`} className="h-full origin-[0_58%] scale-125">
          {[0, 1, 2, 3].map((i) => (
            <g key={i} transform={`translate(${i * 31} ${RAIL})`}>
              <rect width="29" height="9" rx="2" fill="#0c0812" />
              <path d="M4 4h3m4 0h3m4 0h3m4 0h2" stroke="#ffc774" strokeWidth="2.6" />
            </g>
          ))}
          <g transform={`translate(0 ${RAIL - 245})`}>
            <path d="M126 254v-7q0-2 2-2h15q5 0 6 5l1 4z" fill="#0c0812" />
            <circle cx="150" cy="251" r="1.8" fill="#fff1c9" />
          </g>
        </svg>
      </div>
      <svg {...sheet} className="absolute inset-0 size-full">
        <defs>{fade("near", "#120c18", "#1b1320", 250)}</defs>
        <path d={near} fill={`url(#${id}near)`} />
      </svg>
      <div className="mist bottom-0 h-1/2 opacity-30" />
      <div className="from-night absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t to-transparent" />
    </div>
  );
}
