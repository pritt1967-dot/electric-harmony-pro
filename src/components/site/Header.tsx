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
        <svg className="new-year-ticker__goat" viewBox="0 0 96 76" role="img" aria-label="Золотой новогодний силуэт козы">
          <defs>
            <linearGradient id="sm-goat-gold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#fff2b0" />
              <stop offset=".52" stopColor="#e9bd48" />
              <stop offset="1" stopColor="#a97819" />
            </linearGradient>
          </defs>
          <path d="M34 22 C27 12 27 5 31 2 C39 8 41 14 41 21 M59 21 C64 10 72 6 77 8 C75 17 70 23 64 27" fill="none" stroke="url(#sm-goat-gold)" strokeWidth="3" strokeLinecap="round" />
          <path d="M27 27 L18 17 L20 35 C13 40 11 49 15 57 C20 67 34 70 49 66 C59 64 66 57 67 47 L76 39 L70 28 L59 25 C49 19 36 20 27 27Z" fill="#d9aa39" fillOpacity=".13" stroke="url(#sm-goat-gold)" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M24 31 C31 26 39 25 48 28 C54 30 58 36 58 43 C58 52 50 59 39 59 C29 59 22 53 22 44 C22 39 23 35 24 31Z" fill="none" stroke="url(#sm-goat-gold)" strokeWidth="1.8" />
          <path d="M31 39 L33 40 M49 39 L51 40 M39 49 Q43 52 47 48 M17 58 L12 68 M29 63 L27 72 M55 61 L58 70 M64 54 L70 62" fill="none" stroke="#f4d36d" strokeWidth="2" strokeLinecap="round" />
          <path d="M76 17 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2Z M84 45 l1.5 3 3 1.5 -3 1.5 -1.5 3 -1.5 -3 -3 -1.5 3 -1.5Z" fill="#fff0b0" opacity=".9" />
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
