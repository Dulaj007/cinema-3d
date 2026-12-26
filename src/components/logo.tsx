/** Projector light that sinks into the mist: the sign of the cinema, drawn as one shape. */
export function Mark({ className, id = "mark" }: { className?: string; id?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={className}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stopColor="#ffd98a" />
          <stop offset="0.5" stopColor="#ff8a3d" />
          <stop offset="1" stopColor="#e8336b" />
        </linearGradient>
        <mask id={`${id}-mist`}>
          <rect width="32" height="32" fill="#fff" />
          <path
            d="M-2 18h23M10 22.4h28M-2 27.2h27"
            stroke="#000"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </mask>
      </defs>
      <circle cx="16" cy="16" r="14.5" fill={`url(#${id})`} mask={`url(#${id}-mist)`} />
    </svg>
  );
}

export function Logo({ id, large }: { id?: string; large?: boolean }) {
  return (
    <span className={`inline-flex items-center ${large ? "gap-3" : "gap-2.5"}`}>
      <Mark id={id} className={large ? "size-11" : "size-8"} />
      <span className="font-display leading-none font-bold tracking-tight">
        <span className={large ? "text-2xl" : "text-lg"}>
          Misty <span className="text-soft font-medium">Lite</span>
        </span>
        <span
          className={`text-faint block font-sans font-medium tracking-normal ${large ? "mt-1.5 text-[13px]" : "mt-1 text-[11px]"}`}
        >
          Nawalapitiya
        </span>
      </span>
    </span>
  );
}
