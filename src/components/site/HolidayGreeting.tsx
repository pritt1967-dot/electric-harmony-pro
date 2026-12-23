import { useEffect, useState } from "react";
import { Snowflake } from "lucide-react";

const START = new Date("2026-12-24T00:00:00");
const END = new Date("2027-01-14T00:00:00");

const MESSAGE =
  "С наступающим Новым годом и светлого Рождества! Спасибо, что доверяете SM Electric!";

export function HolidayGreeting() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const now = new Date();
    setVisible(now >= START && now < END);
  }, []);

  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label="Новогоднее поздравление SM Electric"
      className="holiday-marquee relative z-50 overflow-hidden border-b border-brand/40 bg-[#17191c] text-white"
    >
      <style>{`
        @keyframes sm-electric-holiday-marquee {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }
        .holiday-marquee__track {
          display: flex;
          width: max-content;
          animation: sm-electric-holiday-marquee 34s linear infinite;
        }
        .holiday-marquee:hover .holiday-marquee__track,
        .holiday-marquee:focus-within .holiday-marquee__track {
          animation-play-state: paused;
        }
        @media (prefers-reduced-motion: reduce) {
          .holiday-marquee__track { animation: none; width: 100%; justify-content: center; }
          .holiday-marquee__copy--duplicate { display: none; }
        }
      `}</style>
      <div className="holiday-marquee__track min-h-9 items-center py-2">
        {[0, 1].map((copy) => (
          <span
            key={copy}
            aria-hidden={copy === 1}
            className={`flex shrink-0 items-center gap-3 px-8 text-xs font-semibold tracking-wide sm:px-12 sm:text-sm ${copy === 1 ? "holiday-marquee__copy--duplicate" : ""}`}
          >
            <Snowflake className="size-4 shrink-0 text-brand" aria-hidden="true" />
            <span>{MESSAGE}</span>
            <Snowflake className="size-4 shrink-0 text-brand" aria-hidden="true" />
            <span className="text-brand/80" aria-hidden="true">✦</span>
          </span>
        ))}
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-brand to-transparent"
      />
    </div>
  );
}
