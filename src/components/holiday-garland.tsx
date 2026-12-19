export function HolidayGarland() {
  const bulbs = [
    { x: 40, y: 11, color: "#BE123C", delay: "0s" },
    { x: 120, y: 15, color: "#15803D", delay: "0.4s" },
    { x: 200, y: 10, color: "#D97706", delay: "0.8s" },
    { x: 280, y: 14, color: "#BE123C", delay: "1.2s" },
    { x: 360, y: 11, color: "#15803D", delay: "0.2s" },
    { x: 440, y: 15, color: "#D97706", delay: "0.6s" },
    { x: 520, y: 10, color: "#BE123C", delay: "1.0s" },
    { x: 600, y: 14, color: "#15803D", delay: "1.4s" },
    { x: 680, y: 11, color: "#D97706", delay: "0.3s" },
    { x: 760, y: 15, color: "#BE123C", delay: "0.7s" },
    { x: 840, y: 10, color: "#15803D", delay: "1.1s" },
    { x: 920, y: 14, color: "#D97706", delay: "1.5s" },
    { x: 1000, y: 11, color: "#BE123C", delay: "0.5s" },
    { x: 1080, y: 15, color: "#15803D", delay: "0.9s" },
    { x: 1160, y: 10, color: "#D97706", delay: "1.3s" },
  ];

  return (
    <div
      className="pointer-events-none w-full overflow-hidden select-none"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1200 22"
        preserveAspectRatio="none"
        className="h-5 w-full"
      >
        <path
          d="M0 3 Q 80 18, 160 5 T 320 5 T 480 5 T 640 5 T 800 5 T 960 5 T 1120 5 T 1200 4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
          className="text-border"
        />
        {bulbs.map((b, i) => (
          <g key={i} className="christmas-bulb" style={{ animationDelay: b.delay }}>
            <rect
              x={b.x - 1.5}
              y={b.y - 4}
              width="3"
              height="3"
              rx="0.6"
              fill="#52525B"
            />
            <circle cx={b.x} cy={b.y + 1.5} r="3.4" fill={b.color} />
          </g>
        ))}
      </svg>
    </div>
  );
}
