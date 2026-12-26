/**
 * The hills of Nawalapitiya at night, with the train that climbs towards the tea country.
 * Every ridge is drawn from a few waves, so it costs no picture.
 */
const W = 1440;
const ridge = (
  base: number,
  waves: [height: number, length: number, shift: number][],
) => {
  const points = Array.from({ length: 49 }, (_, i) => {
    const x = (i / 48) * W;
    const y = waves.reduce(
      (sum, [height, length, shift]) =>
        sum - height * Math.sin((x / length) * 2 * Math.PI + shift),
      base,
    );
    return `${Math.round(x)} ${Math.round(y)}`;
  });
  return `M0 420L${points.join("L")}L${W} 420Z`;
};

const ridges = [
  {
    d: ridge(150, [
      [44, 1250, 0.4],
      [20, 430, 2.1],
      [6, 130, 1],
    ]),
    fill: "#2c1c33",
  },
  {
    d: ridge(205, [
      [40, 900, 2.6],
      [18, 310, 0.6],
      [4, 90, 3],
    ]),
    fill: "#21162a",
  },
  {
    d: ridge(268, [
      [26, 1100, 4.2],
      [12, 360, 1.7],
      [3, 75, 0],
    ]),
    fill: "#17101e",
  },
];

export function Hills({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute inset-x-0 overflow-hidden ${className ?? ""}`}
    >
      <svg
        viewBox={`0 0 ${W} 420`}
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-0 size-full"
      >
        <path d={ridges[0].d} fill={ridges[0].fill} />
        <path d={ridges[1].d} fill={ridges[1].fill} />
        <g className="train" style={{ transform: "translateX(420px)" }}>
          {[0, 1, 2, 3].map((i) => (
            <g key={i} transform={`translate(${i * 31} 245)`}>
              <rect width="29" height="9" rx="2" fill="#0c0812" />
              <path d="M4 4h3m4 0h3m4 0h3m4 0h2" stroke="#ffc774" strokeWidth="2.6" />
            </g>
          ))}
          <path d="M126 254v-7q0-2 2-2h15q5 0 6 5l1 4z" fill="#0c0812" />
          <circle cx="150" cy="251" r="1.8" fill="#fff1c9" />
        </g>
        <path d={`M0 255.5H${W}`} stroke="#0f0a15" strokeOpacity="0.7" strokeWidth="2" />
        <path d={ridges[2].d} fill={ridges[2].fill} />
      </svg>
      <div className="mist bottom-0 h-3/5 opacity-40" />
      <div className="from-night absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t to-transparent" />
    </div>
  );
}
