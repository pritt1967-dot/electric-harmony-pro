import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error: rawError, reset }: { error: unknown; reset: () => void }) {
  const error = rawError instanceof Error ? rawError : new Error(String(rawError));
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "google", content: "notranslate" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Электрик СПб — Электромонтаж, сборка электрощитов | S&M electric" },
      {
        name: "description",
        content:
          "Электромонтаж в Санкт-Петербурге: монтаж электропроводки, сборка электрощитов, услуги электрика. Гарантия, договор, выезд по СПб и области. Бесплатный расчёт.",
      },
      {
        name: "keywords",
        content:
          "электрик Санкт-Петербург, электромонтаж СПб, сборка электрощитов, монтаж электропроводки, услуги электрика спб",
      },
      { name: "author", content: "S&M electric" },
      { property: "og:title", content: "Электрик СПб — Электромонтаж, сборка электрощитов | S&M electric" },
      {
        property: "og:description",
        content:
          "Электромонтаж в Санкт-Петербурге: монтаж электропроводки, сборка электрощитов, услуги электрика. Гарантия, договор, выезд по СПб и области. Бесплатный расчёт.",
      },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "S&M electric" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Электрик СПб — Электромонтаж, сборка электрощитов | S&M electric" },
      { name: "twitter:description", content: "Электромонтаж в Санкт-Петербурге: монтаж электропроводки, сборка электрощитов, услуги электрика. Гарантия, договор, выезд по СПб и области. Бесплатный расчёт." },
      { property: "og:url", content: "https://sm-electric.ru/" },
    ],
    styles: [
      {
        // Загрузочная анимация: мигающая молния на графитовом фоне.
        // Инлайн-CSS, чтобы работала до загрузки основного styles.css и JS.
        children: `#app-splash{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:radial-gradient(ellipse at 50% 44%,#202329 0%,#111419 52%,#080a0d 100%);opacity:1;transition:opacity .55s ease}#app-splash.splash-hide{opacity:0;pointer-events:none}#app-splash .sm-splash-mark{position:relative;display:block;width:min(120px,28vw);max-height:16vh;aspect-ratio:3/2;isolation:isolate}#app-splash .sm-splash-mark img{display:block;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 18px 34px rgba(0,0,0,.42))}#app-splash .sm-splash-bolt{position:absolute;inset:0;width:100vw;height:100vh;overflow:visible;pointer-events:none;mix-blend-mode:screen;animation:sm-splash-flicker 3.4s ease-in-out infinite}#app-splash .sm-splash-bolt .bolt-halo{fill:none;stroke:#ffc72c;stroke-width:22;stroke-linecap:round;stroke-linejoin:round;opacity:.78;filter:blur(8px)}#app-splash .sm-splash-bolt .bolt-core{fill:none;stroke:#fff2b0;stroke-width:4.5;stroke-linecap:round;stroke-linejoin:round;opacity:.96;filter:blur(.7px)}@keyframes sm-splash-flicker{0%,25%,100%{opacity:.16;filter:drop-shadow(0 0 3px rgba(247,190,20,.25))}29%{opacity:1;filter:drop-shadow(0 0 17px rgba(255,199,44,.95)) drop-shadow(0 0 34px rgba(255,185,0,.55))}32%{opacity:.24}36%{opacity:.92;filter:drop-shadow(0 0 13px rgba(255,220,110,.9)) drop-shadow(0 0 28px rgba(255,185,0,.5))}41%,68%{opacity:.18}71%{opacity:.95;filter:drop-shadow(0 0 16px rgba(255,199,44,.9))}75%,88%{opacity:.2}}@media(prefers-reduced-motion:reduce){#app-splash .sm-splash-bolt{animation:none;opacity:.38}}`,
      },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      {
        rel: "preconnect",
        href: "https://fonts.gstatic.com",
        crossOrigin: "anonymous",
      },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap",
      },
    ],
    scripts: [
      {
        // Одноразовое восстановление при устаревшем HTML/кеше:
        // если браузер не может загрузить JS-чанк (старые хэши), перезагружаем страницу без кеша.
        children: `(function(){try{var K='__stale_reload__';var done=sessionStorage.getItem(K)==='1';function rec(){if(done)return;done=true;try{sessionStorage.setItem(K,'1')}catch(e){}
if(window.caches&&caches.keys){caches.keys().then(function(ks){return Promise.all(ks.map(function(k){return caches.delete(k)}))}).catch(function(){}).then(function(){location.reload()})}else{location.reload()}}
window.addEventListener('error',function(e){var t=e&&e.target;if(t&&(t.tagName==='SCRIPT'||t.tagName==='LINK'))rec()},true);
window.addEventListener('unhandledrejection',function(e){var m=(e&&e.reason&&(e.reason.message||e.reason))+'';if(/dynamically imported module|Importing a module script failed|Loading chunk|error loading dynamically imported/i.test(m))rec()});
window.addEventListener('load',function(){setTimeout(function(){try{sessionStorage.removeItem(K)}catch(e){}},5000)});}catch(e){}})();`,
      },
      {

        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Electrician",
          name: "S&M Electric",
          url: "https://sm-electric.ru/",
          logo: "https://sm-electric.ru/favicon.png",
          image: "https://sm-electric.ru/favicon.png",
          description:
            "Электромонтаж в Санкт-Петербурге: монтаж электропроводки, сборка электрощитов, услуги электрика.",
          areaServed: ["Санкт-Петербург", "Ленинградская область"],
          address: {
            "@type": "PostalAddress",
            addressLocality: "Санкт-Петербург",
            addressCountry: "RU",
          },
          telephone: "+79817726663",
        }),
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  // Сплэш рендерится на сервере и виден до гидратации; после монтирования
  // React плавно гаснет и убирается из DOM. Начальное состояние одинаково
  // на сервере и клиенте, поэтому несоответствия гидратации нет.
  const [splashHiding, setSplashHiding] = useState(false);
  const [splashGone, setSplashGone] = useState(false);

  useEffect(() => {
    const hideTimer = window.setTimeout(() => setSplashHiding(true), 1300);
    const removeTimer = window.setTimeout(() => setSplashGone(true), 1850);
    return () => {
      window.clearTimeout(hideTimer);
      window.clearTimeout(removeTimer);
    };
  }, []);

  return (
    <html lang="ru" translate="no" className="notranslate">
      <head>
        <HeadContent />
      </head>
      <body>
        {!splashGone && (
          <div
            id="app-splash"
            aria-hidden="true"
            className={splashHiding ? "splash-hide" : undefined}
          >
            <div className="sm-splash-mark">
              <img src="/logo-transparent.png" alt="S&M Electric — Safety & Mastery" />
            </div>
            <svg className="sm-splash-bolt" viewBox="0 0 1536 1024" preserveAspectRatio="none" fill="none" aria-hidden="true">
                <path className="bolt-halo" d="M1120 -40 L1035 105 L1065 130 L950 260 L980 285 L865 405 L895 430 L768 512 L800 540 L675 675 L705 700 L565 840 L595 865 L470 1025 M1035 105 L900 70 L835 10 M950 260 L820 220 L750 150 L680 125 M865 405 L1010 385 L1100 315 L1195 285 L1280 200 M768 512 L635 470 L550 395 L455 365 L375 285 M675 675 L805 700 L895 775 L1005 815 L1105 905 M565 840 L430 795 L345 725 L245 690 L145 605 M895 430 L1045 490 L1155 510 L1270 585 L1405 610 M768 512 L745 635 L665 740" />
                <path className="bolt-core" d="M1062 24 L930 240 L954 228 L820 365 L845 365 L610 590 L645 585 L500 820" />
            </svg>
          </div>
        )}
        {children}
        <SiteSnowfall />
        <EnergyDayGreeting />
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
    </QueryClientProvider>
  );
}

/** One-day greeting, evaluated in Moscow time for the Russian holiday date. */
function EnergyDayGreeting() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Moscow",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    const key = "sm-energy-day-greeting-dismissed-2026-12-22";
    if (today === "2026-12-22" && localStorage.getItem(key) !== "1") {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    localStorage.setItem("sm-energy-day-greeting-dismissed-2026-12-22", "1");
    setVisible(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Поздравление с Днём энергетика"
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/80 p-3 sm:p-6"
      onClick={dismiss}
    >
      <div className="relative w-full max-w-5xl" onClick={(event) => event.stopPropagation()}>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Закрыть поздравление"
          className="absolute -top-3 -right-2 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-[#171b22] text-2xl text-white shadow-lg transition hover:bg-black"
        >
          ×
        </button>
        <img
          src="/den-energetika-2026.svg"
          alt="SM Electric поздравляет с Днём энергетика"
          className="block max-h-[85vh] w-full rounded-xl border border-[#f4c400] object-contain shadow-2xl"
        />
        <p className="mt-2 text-center text-xs text-white/75">
          Нажмите на изображение или крестик, чтобы закрыть
        </p>
      </div>
    </div>
  );
}

/** Seasonal snowfall, active through January 13, using Moscow calendar dates. */
function SiteSnowfall() {
  const [active, setActive] = useState(false);

  useEffect(() => {
    const update = () => {
      const today = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Europe/Moscow",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());
      setActive(today >= "2026-12-22" && today <= "2027-01-13");
    };

    update();
    const interval = window.setInterval(update, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  if (!active) return null;

  const flakes = [
    [4, 12, 0, 15], [9, 17, 4, 19], [14, 10, 8, 14], [19, 20, 2, 18],
    [24, 13, 6, 16], [29, 18, 10, 21], [34, 11, 3, 17], [39, 19, 12, 20],
    [44, 14, 5, 15], [49, 21, 9, 19], [54, 12, 1, 16], [59, 18, 7, 22],
    [64, 10, 11, 17], [69, 20, 4, 20], [74, 13, 8, 16], [79, 19, 2, 21],
    [84, 11, 6, 18], [89, 17, 10, 15], [94, 12, 3, 20], [98, 20, 9, 17],
    [7, 22, 13, 23], [31, 24, 15, 18], [57, 23, 14, 22], [87, 24, 16, 19],
  ] as const;

  return (
    <div className="sm-site-snowfall" aria-hidden="true">
      <style>{`
        .sm-site-snowfall {
          position: fixed;
          inset: 0;
          z-index: 40;
          overflow: hidden;
          pointer-events: none;
          contain: strict;
        }
        .sm-site-snowflake {
          position: absolute;
          top: -28px;
          color: rgba(255,255,255,.82);
          text-shadow: 0 0 7px rgba(255,255,255,.45);
          line-height: 1;
          user-select: none;
          animation: sm-snow-fall linear infinite;
          will-change: transform;
        }
        @keyframes sm-snow-fall {
          0% { transform: translate3d(0,-24px,0) rotate(0deg); }
          25% { transform: translate3d(14px,28vh,0) rotate(75deg); }
          50% { transform: translate3d(-10px,56vh,0) rotate(150deg); }
          75% { transform: translate3d(12px,84vh,0) rotate(230deg); }
          100% { transform: translate3d(-5px,115vh,0) rotate(320deg); }
        }
        @media (prefers-reduced-motion: reduce) {
          .sm-site-snowflake { animation: none; opacity: .45; }
        }
      `}</style>
      {flakes.map(([left, size, delay, duration], index) => (
        <span
          key={index}
          className="sm-site-snowflake"
          style={{
            left: `${left}%`,
            fontSize: `${size}px`,
            animationDelay: `-${delay}s`,
            animationDuration: `${duration}s`,
          }}
        >
          ❄
        </span>
      ))}
    </div>
  );
}

