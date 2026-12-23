import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, MapPin, Layers3, CalendarDays, Images } from "lucide-react";

import { Header, MobileCtaBar } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { FloatingActions } from "@/components/site/FloatingActions";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { canonical, breadcrumbSchema } from "@/lib/seo";
import { worksQuery } from "@/lib/public-queries";

const TITLE = "Наши работы — реализованные электромонтажные проекты | S&M Electric";
const DESCRIPTION =
  "Реальные объекты S&M Electric в Санкт-Петербурге и Ленинградской области: электрощиты, электроснабжение, освещение, заземление и видеонаблюдение. Фото и описание выполненных работ.";

export const Route = createFileRoute("/raboty/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(worksQuery),
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: canonical("/raboty") },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: DESCRIPTION },
    ],
    links: [{ rel: "canonical", href: canonical("/raboty") }],
    scripts: [{
      type: "application/ld+json",
      children: JSON.stringify(breadcrumbSchema([
        { label: "Главная", href: "/" },
        { label: "Наши работы", href: "/raboty" },
      ])),
    }],
  }),
  component: WorksIndex,
  errorComponent: ({ error }) => (
    <div role="alert" className="p-8 text-center text-muted-foreground">
      Не удалось загрузить объекты. {error instanceof Error ? error.message : String(error)}
    </div>
  ),
});

function WorksIndex() {
  const { data: works } = useSuspenseQuery(worksQuery);

  return (
    <div className="dark min-h-screen overflow-x-hidden bg-background text-foreground">
      <Header />
      <Breadcrumbs items={[
        { label: "Главная", href: "/" },
        { label: "Наши работы", href: "/raboty" },
      ]} />
      <main>
        <section className="relative overflow-hidden border-b border-ink-border bg-ink text-ink-foreground">
          <div className="pointer-events-none absolute inset-0 tech-grid opacity-20" aria-hidden />
          <div className="relative mx-auto grid max-w-7xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[1.05fr_.95fr] lg:items-end lg:py-20">
            <div>
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.28em] text-brand">Реализованные проекты / S&amp;M Electric</p>
              <h1 className="mt-5 max-w-4xl text-[clamp(2.2rem,5.5vw,4.4rem)] font-extrabold uppercase leading-[.98] tracking-[-.045em]">
                Проекты, выполненные <span className="text-brand">без компромиссов</span>
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg">
                Реальные объекты, инженерные решения и результат нашей работы — от частных домов до коммерческих помещений.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {[
                { icon: Layers3, value: "01", label: "Задача и решение" },
                { icon: Images, value: "02", label: "Фотоотчёт" },
                { icon: CalendarDays, value: "03", label: "Результат работ" },
              ].map(({ icon: Icon, value, label }) => (
                <div key={value} className="rounded-lg border border-ink-border bg-ink-elevated/80 p-3 sm:p-4">
                  <Icon className="size-5 text-brand" />
                  <p className="mt-4 font-mono text-xl font-extrabold text-brand">{value}</p>
                  <p className="mt-1 text-[11px] leading-snug text-ink-muted sm:text-xs">{label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-16">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.24em] text-brand">Портфолио</p>
              <h2 className="mt-2 text-2xl font-extrabold uppercase tracking-tight text-foreground sm:text-3xl">Выполненные объекты</h2>
            </div>
            <p className="max-w-md text-sm text-muted-foreground">{works.length} {works.length === 1 ? "проект" : works.length < 5 ? "проекта" : "проектов"} в портфолио. Каждый объект — отдельная задача и техническое решение.</p>
          </div>

          {works.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-10 text-center text-muted-foreground">
              Объекты скоро появятся — сейчас мы готовим фотоотчёты.
            </p>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {works.map((w, index) => (
                <a key={w.id} href={`/raboty/${w.slug}`} className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card transition-all duration-300 hover:-translate-y-1 hover:border-brand hover:shadow-xl">
                  <div className="relative overflow-hidden bg-secondary">
                    {w.cover_image ? (
                      <img
                        src={w.cover_image}
                        alt={`${w.title} — фото объекта, ${w.location || "Санкт-Петербург"}`}
                        loading={index < 3 ? "eager" : "lazy"}
                        className={`aspect-[16/10] w-full transition-transform duration-500 group-hover:scale-[1.035] ${
                          w.slug === "elektromontazhnye-raboty-na-sekretnom-obekte" || w.slug === "elektromontazh-v-derevyannom-dome-retroprovodka" ? "object-contain" : "object-cover"
                        }`}
                      />
                    ) : (
                      <div className="grid aspect-[16/10] place-items-center text-muted-foreground"><Layers3 className="size-10" /></div>
                    )}
                    <span className="absolute left-3 top-3 max-w-[80%] truncate rounded-sm border border-brand/50 bg-ink/90 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.12em] text-brand backdrop-blur">
                      {w.category || "Электромонтаж"}
                    </span>
                    <span className="absolute bottom-3 right-3 rounded-sm bg-ink/85 px-2.5 py-1 font-mono text-[10px] text-ink-foreground">{String(index + 1).padStart(2, "0")}</span>
                  </div>
                  <div className="flex flex-1 flex-col p-5 sm:p-6">
                    <h3 className="text-lg font-extrabold leading-snug text-foreground transition-colors group-hover:text-brand">{w.title}</h3>
                    {w.location && <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground"><MapPin className="size-3.5 text-brand" />{w.location}</p>}
                    {(w.task || w.description) && <p className="mt-4 line-clamp-3 text-sm leading-relaxed text-muted-foreground">{w.task || w.description}</p>}
                    {w.works_done && <p className="mt-3 line-clamp-2 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">{w.works_done}</p>}
                    <span className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-brand">
                      Смотреть проект <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                    </span>
                  </div>
                </a>
              ))}
            </div>
          )}
        </section>

        <section className="border-y border-ink-border bg-ink py-12 text-ink-foreground lg:py-16">
          <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[.24em] text-brand">Ваш объект — следующий</p>
              <h2 className="mt-3 max-w-2xl text-2xl font-extrabold uppercase leading-tight sm:text-3xl">Обсудим задачу и подготовим расчёт</h2>
              <p className="mt-2 text-sm text-ink-muted">Подберём техническое решение и рассчитаем стоимость по позициям.</p>
            </div>
            <a href="/#contacts" className="inline-flex h-13 shrink-0 items-center justify-center gap-2 rounded-sm bg-brand px-7 text-sm font-extrabold uppercase tracking-wide text-brand-foreground transition-transform hover:scale-[1.02]">
              Получить расчёт <ArrowRight className="size-4" />
            </a>
          </div>
        </section>
      </main>
      <Footer />
      <FloatingActions />
      <MobileCtaBar />
    </div>
  );
}
