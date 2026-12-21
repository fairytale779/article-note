// 선 아이콘. 이모지 아이콘은 쓰지 않음(PRD 5장)
const base = {
  width: 24,
  height: 24,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export const IconToday = () => (
  <svg {...base}>
    <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
  </svg>
);

export const IconLibrary = () => (
  <svg {...base}>
    <path d="M4.5 4.5h4v15h-4zM10 4.5h4v15h-4z" />
    <path d="m15.4 5.6 3.4-.9 3 14.5-3.4.8z" />
  </svg>
);

export const IconPlus = () => (
  <svg {...base} strokeWidth={2.2}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);
