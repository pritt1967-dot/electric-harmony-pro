import { useEffect, useState } from "react";
import { Snowflake } from "lucide-react";

const START = new Date("2026-12-24T00:00:00");
const END = new Date("2027-01-14T00:00:00");
const MESSAGE = "С наступающим Новым годом и светлого Рождества! Спасибо, что доверяете SM Electric!";

function GreetingRun() {
  return (
    <span className="holiday-ticker__message">
      <Snowflake aria-hidden="true" className="size-3.5 shrink-0 text-brand" />
      <span>{MESSAGE}</span>
      <Snowflake aria-hidden="true" className="size-3.5 shrink-0 text-brand" />
    </span>
  );
}

export function HolidayGreeting() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const now = new Date();
    setVisible(now >= START && now < END);
  }, []);

  if (!visible) return null;

  return (
    <div
      aria-label={MESSAGE}
      className="holiday-ticker relative z-50 h-9 overflow-hidden border-b border-brand/35 bg-[#15171a] text-white"
    >
      <div className="holiday-ticker__track flex h-full w-max items-center">
        <div className="holiday-ticker__group flex h-full shrink-0 items-center">
          <GreetingRun />
          <span aria-hidden="true" className="px-8 text-brand/70">✦</span>
          <GreetingRun />
          <span aria-hidden="true" className="px-8 text-brand/70">✦</span>
        </div>
        <div aria-hidden="true" className="holiday-ticker__group flex h-full shrink-0 items-center">
          <GreetingRun />
          <span className="px-8 text-brand/70">✦</span>
          <GreetingRun />
          <span className="px-8 text-brand/70">✦</span>
        </div>
      </div>
      <style>{`
        .holiday-ticker__track {
          animation: holiday-ticker-scroll 34s linear infinite;
          will-change: transform;
        }
        .holiday-ticker__group { min-width: max-content; }
        .holiday-ticker__message {
          display: inline-flex;
          align-items: center;
          gap: .65rem;
          padding-inline: 1.5rem;
          white-space: nowrap;
          font-size: 12px;
          font-weight: 600;
          letter-spacing: .015em;
        }
        .holiday-ticker:hover .holiday-ticker__track,
        .holiday-ticker:focus-within .holiday-ticker__track {
          animation-play-state: paused;
        }
        @keyframes holiday-ticker-scroll {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }
        @media (max-width: 640px) {
          .holiday-ticker__track { animation-duration: 42s; }
          .holiday-ticker__message { font-size: 11px; padding-inline: 1rem; }
        }
        @media (prefers-reduced-motion: reduce) {
          .holiday-ticker__track { animation: none; }
          .holiday-ticker__group[aria-hidden="true"] { display: none; }
          .holiday-ticker__track { width: 100%; justify-content: center; }
          .holiday-ticker__group:first-child {
            width: 100%; justify-content: center; overflow: hidden;
          }
          .holiday-ticker__group:first-child > :nth-child(n+3) { display: none; }
        }
      `}</style>
    </div>
  );
}
