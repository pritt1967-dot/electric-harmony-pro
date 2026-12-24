import { useEffect, useState } from "react";
import { Menu, X, Phone, ArrowRight } from "lucide-react";

import { LOGO_URL } from "@/lib/logo";
import { CONTACTS } from "./contacts";

const NAV = [
  { label: "Главная", href: "/#top" },
  { label: "Услуги", href: "/#services" },
  { label: "Наши работы", href: "/raboty" },
  { label: "Цены", href: "/prices" },
  { label: "Отзывы", href: "/otzyvy" },
  { label: "О компании", href: "/#about" },
  { label: "Контакты", href: "/#contacts" },
];


export function Header() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
    <header
      className={`sticky top-0 z-50 border-b bg-ink/90 text-ink-foreground backdrop-blur-md transition-colors ${
        scrolled ? "border-ink-border" : "border-transparent"
      }`}
    >
      <div
        className={`mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 transition-[height] duration-300 sm:px-6 lg:grid-cols-[auto_1fr_auto] ${
          scrolled ? "h-14 lg:h-16" : "h-16 lg:h-20"
        }`}
      >
        <a href="/#top" className="flex min-w-0 items-center gap-2.5">
          <span
            className={`grid shrink-0 place-items-center overflow-hidden rounded-xl bg-ink-elevated transition-all ${
              scrolled ? "size-12" : "size-16"
            }`}
          >
            <img
              src={LOGO_URL}
              alt="S&M Electric — логотип электромонтажной компании"
              width={64}
              height={64}
              className="size-full object-contain"
            />
          </span>

          <span className="min-w-0 leading-tight">
            <span className="block truncate text-sm font-extrabold uppercase tracking-[0.14em] sm:text-base">
              S&amp;M Electric
            </span>
            <span className="block truncate text-[9px] font-semibold uppercase tracking-[0.28em] text-ink-muted">
              Electrical Engineering
            </span>
          </span>
        </a>

        <nav className="hidden items-center justify-center gap-6 lg:flex">
          {NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="relative text-[13px] font-semibold uppercase tracking-[0.06em] text-ink-muted transition-colors hover:text-ink-foreground after:absolute after:-bottom-1.5 after:left-0 after:h-px after:w-0 after:bg-brand after:transition-all hover:after:w-full"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <a
            href={CONTACTS.phoneHref}
            className="hidden items-center gap-2 text-sm font-bold text-ink-foreground transition-colors hover:text-brand xl:flex"
          >
            <Phone className="size-4 text-brand" />
            {CONTACTS.phoneDisplay}
          </a>
          <a
            href="/#contacts"
            className="hidden items-center gap-2 rounded-full bg-brand px-5 py-2.5 text-[13px] font-bold uppercase tracking-[0.06em] text-brand-foreground transition-transform hover:scale-[1.03] md:inline-flex"
          >
            Рассчитать стоимость <ArrowRight className="size-4" />
          </a>
          <button
            type="button"
            aria-label={open ? "Закрыть меню" : "Открыть меню"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="grid size-11 place-items-center rounded-xl border border-ink-border text-ink-foreground lg:hidden"
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-ink-border bg-ink lg:hidden">
          <nav className="mx-auto flex max-w-7xl flex-col px-4 py-3 sm:px-6">
            {NAV.map((item, i) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 border-b border-ink-border/60 py-4 text-base font-semibold text-ink-foreground last:border-0"
              >
                <span className="font-mono text-[11px] text-brand">
                  {String(i + 1).padStart(2, "0")}
                </span>
                {item.label}
              </a>
            ))}
            <a
              href={CONTACTS.phoneHref}
              onClick={() => setOpen(false)}
              className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl border border-ink-border py-3.5 text-sm font-bold text-ink-foreground"
            >
              <Phone className="size-4 text-brand" />
              {CONTACTS.phoneDisplay}
            </a>
            <a
              href="/#contacts"
              onClick={() => setOpen(false)}
              className="mb-2 mt-2 rounded-xl bg-brand py-3.5 text-center text-sm font-bold uppercase tracking-[0.06em] text-brand-foreground"
            >
              Рассчитать стоимость
            </a>
          </nav>
        </div>
      )}
    </header>
      <NewYearTicker />
    </>
  );
}

function NewYearTicker() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const now = new Date();
    setVisible(now >= new Date("2026-12-24T00:00:00") && now < new Date("2027-01-14T00:00:00"));
  }, []);

  if (!visible) return null;

  return (
    <div className="new-year-ticker" role="region" aria-label="Новогоднее поздравление S&M Electric">
      <span className="new-year-ticker__snow" aria-hidden="true" />
      <span className="new-year-ticker__beam new-year-ticker__beam--one" aria-hidden="true" />
      <span className="new-year-ticker__beam new-year-ticker__beam--two" aria-hidden="true" />
      <div className="new-year-ticker__inner">
        <div className="new-year-ticker__copy">
          <span className="new-year-ticker__greeting">С НАСТУПАЮЩИМ НОВЫМ ГОДОМ</span>
          <span className="new-year-ticker__second">И РОЖДЕСТВОМ</span>
          <span className="new-year-ticker__brand">S&amp;M ELECTRIC</span>
        </div>
        <svg className="new-year-ticker__goat" viewBox="0 0 128 92" role="img" aria-label="Золотой силуэт козы">
          <defs>
            <linearGradient id="sm-goat-gold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#fff4c4" />
              <stop offset=".48" stopColor="#edc653" />
              <stop offset="1" stopColor="#a97819" />
            </linearGradient>
          </defs>
          <g fill="none" stroke="url(#sm-goat-gold)" strokeLinecap="round" strokeLinejoin="round">
            <path d="M47 29 C38 18 38 8 43 4 C52 12 55 20 55 29 M68 27 C72 14 82 7 88 10 C86 20 80 28 72 33" strokeWidth="3.2"/>
            <path d="M30 37 C39 27 57 25 73 31 C84 35 91 45 90 56 C89 66 81 72 68 74 L43 74 C31 71 23 62 23 51 C23 45 25 40 30 37Z" strokeWidth="2.8"/>
            <path d="M82 42 C91 39 100 42 106 48 L116 51 L105 57 C102 66 95 70 86 68" strokeWidth="2.6"/>
            <path d="M35 72 L32 87 M49 74 L48 88 M75 72 L79 87 M86 67 L94 82" strokeWidth="2.8"/>
            <path d="M31 42 C37 37 45 35 53 36 M102 50 L105 51 M96 56 L98 57" strokeWidth="1.8"/>
            <path d="M78 68 C76 76 72 80 68 82" strokeWidth="2.2"/>
          </g>
          <path d="M112 23 l2.5 5 5 2.5 -5 2.5 -2.5 5 -2.5 -5 -5 -2.5 5 -2.5Z" fill="#fff0b0"/>
          <circle cx="18" cy="24" r="2" fill="#fff0b0" opacity=".8"/>
        </svg>
      </div>
    </div>
  );
}

export function MobileCtaBar() {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-ink-border bg-ink/95 px-3 py-2.5 backdrop-blur md:hidden">
      <div className="grid grid-cols-[auto_1fr] gap-2">
        <a
          href={CONTACTS.phoneHref}
          aria-label="Позвонить"
          className="inline-flex h-12 w-14 items-center justify-center rounded-xl border border-ink-border text-ink-foreground"
        >
          <Phone className="size-5 text-brand" />
        </a>
        <a
          href="/#contacts"
          className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-brand text-sm font-bold uppercase tracking-[0.06em] text-brand-foreground"
        >
          Рассчитать стоимость
        </a>
      </div>
    </div>
  );
}
