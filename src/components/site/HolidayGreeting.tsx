import { useEffect, useState } from "react";
import { Snowflake, Sparkles } from "lucide-react";

const START = new Date("2026-12-24T00:00:00");
const END = new Date("2027-01-14T00:00:00");

export function HolidayGreeting() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const now = new Date();
    setVisible(now >= START && now < END);
  }, []);

  if (!visible) return null;

  return (
    <section
      aria-labelledby="holiday-greeting-title"
      className="holiday-greeting relative isolate overflow-hidden border-y border-brand/20 bg-[linear-gradient(115deg,#17191c_0%,#202329_52%,#17191c_100%)] text-white"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-30"
        style={{
          backgroundImage:
            "radial-gradient(circle at 12% 18%, rgba(232,184,50,.22) 0, transparent 22%), radial-gradient(circle at 88% 82%, rgba(232,184,50,.16) 0, transparent 25%)",
        }}
      />
      <div className="pointer-events-none absolute -right-8 -top-10 text-brand/10" aria-hidden="true">
        <Snowflake className="size-52 sm:size-64" strokeWidth={0.7} />
      </div>
      <div className="relative mx-auto grid max-w-7xl gap-6 px-5 py-10 sm:px-8 sm:py-14 lg:grid-cols-[1fr_auto] lg:items-center lg:gap-12 lg:py-16">
        <div className="max-w-3xl">
          <p className="mb-4 inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.24em] text-brand sm:text-xs">
            <Sparkles className="size-4" aria-hidden="true" />
            S&amp;M Electric · 2027
          </p>
          <h2
            id="holiday-greeting-title"
            className="text-balance text-3xl font-extrabold uppercase leading-[1.05] tracking-[-0.04em] sm:text-4xl lg:text-5xl"
          >
            С наступающим <span className="text-brand">Новым годом!</span>
            <span className="mt-2 block text-xl font-bold normal-case tracking-normal text-white/90 sm:text-2xl lg:text-3xl">
              И светлого Рождества!
            </span>
          </h2>
          <p className="mt-5 max-w-2xl text-sm leading-relaxed text-white/70 sm:text-base">
            Пусть новый год принесёт в каждый дом тепло, спокойствие и уверенность
            в завтрашнем дне. Спасибо, что доверяете нам!
          </p>
          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-brand/90">
            С уважением, команда SM Electric
          </p>
        </div>
        <div className="hidden items-center justify-center lg:flex" aria-hidden="true">
          <div className="grid size-36 place-items-center rounded-full border border-brand/30 bg-brand/[0.06] shadow-[0_0_70px_rgba(232,184,50,0.10)]">
            <Snowflake className="size-20 text-brand/80" strokeWidth={0.8} />
          </div>
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-brand/60 to-transparent" aria-hidden="true" />
    </section>
  );
}
