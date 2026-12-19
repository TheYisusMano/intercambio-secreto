const FLAKES = [
  { left: "4%", delay: "0s", duration: "15s", size: 14, opacity: 0.22 },
  { left: "12%", delay: "3.2s", duration: "19s", size: 10, opacity: 0.16 },
  { left: "21%", delay: "1.5s", duration: "16s", size: 16, opacity: 0.2 },
  { left: "31%", delay: "5.1s", duration: "21s", size: 11, opacity: 0.15 },
  { left: "43%", delay: "2.4s", duration: "17s", size: 15, opacity: 0.22 },
  { left: "54%", delay: "6.8s", duration: "20s", size: 12, opacity: 0.17 },
  { left: "66%", delay: "0.9s", duration: "18s", size: 16, opacity: 0.2 },
  { left: "77%", delay: "4.3s", duration: "16s", size: 11, opacity: 0.16 },
  { left: "88%", delay: "2.9s", duration: "22s", size: 14, opacity: 0.2 },
  { left: "95%", delay: "5.7s", duration: "17s", size: 12, opacity: 0.18 },
];

export function ChristmasBackdrop() {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    >
      {FLAKES.map((flake, idx) => (
        <svg
          key={idx}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          className="christmas-flake text-primary/60 dark:text-primary/40"
          style={{
            left: flake.left,
            width: `${flake.size}px`,
            height: `${flake.size}px`,
            opacity: flake.opacity,
            animationDelay: flake.delay,
            animationDuration: flake.duration,
          }}
        >
          <path d="M12 2v20" />
          <path d="m2 12 20 0" />
          <path d="m5 5 14 14" />
          <path d="m19 5-14 14" />
        </svg>
      ))}
    </div>
  );
}
