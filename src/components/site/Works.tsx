import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, MapPin, CalendarDays, X } from "lucide-react";

import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";
import type { ProjectRow } from "@/lib/content.functions";
import { beforeAfterLabel, detectBeforeAfter } from "@/lib/before-after";

function BaBadge({
  caption,
  alt,
  className = "",
}: {
  caption?: string | null;
  alt?: string | null;
  className?: string;
}) {
  const ba = detectBeforeAfter(caption, alt);
  if (!ba) return null;
  return (
    <span
      className={`pointer-events-none absolute left-3 top-3 rounded-sm px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.14em] ${
        ba === "before" ? "bg-foreground/85 text-background" : "bg-brand text-brand-foreground"
      } ${className}`}
    >
      {beforeAfterLabel(ba)}
    </span>
  );
}

function ImageCaption({
  caption,
  alt,
  className = "",
}: {
  caption?: string | null;
  alt?: string | null;
  className?: string;
}) {
  const ba = detectBeforeAfter(caption, alt);
  if (!ba) return null;
  return (
    <figcaption
      className={`mt-1.5 text-center text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground ${className}`}
    >
      {beforeAfterLabel(ba)}
    </figcaption>
  );
}

function formatWorkDate(value: string | null) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("ru-RU", { month: "long", year: "numeric" });
}

type Lightbox = { project: ProjectRow; index: number };

export function Works({
  projects,
  title,
  subtitle,
}: {
  projects: ProjectRow[];
  title: string;
  subtitle: string;
}) {
  const [visible, setVisible] = useState(3);
  const [box, setBox] = useState<Lightbox | null>(null);

  const shown = projects.slice(0, visible);

  return (
    <section
      id="works"
      className="scroll-mt-24 border-y border-border bg-secondary/60 py-20 lg:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <Reveal>
          <SectionHeading eyebrow="Наши работы" title={title} subtitle={subtitle} />
        </Reveal>

        <div className="mt-10 space-y-10 lg:space-y-14">
          {shown.map((project, i) => (
            <ProjectBlock
              key={project.id}
              project={project}
              index={i}
              onOpen={(index) => setBox({ project, index })}
            />
          ))}
          {projects.length === 0 && (
            <p className="rounded-2xl border border-dashed border-border bg-background p-10 text-center text-muted-foreground">
              Объекты скоро появятся — сейчас мы готовим фотоотчёты.
            </p>
          )}
        </div>

        {visible < projects.length && (
          <div className="mt-10 flex justify-center">
            <button
              type="button"
              onClick={() => setVisible((v) => v + 3)}
              className="rounded-full border border-border bg-background px-7 py-3.5 text-sm font-bold transition hover:border-brand hover:bg-brand hover:text-brand-foreground"
            >
              Показать ещё объекты ({projects.length - visible})
            </button>
          </div>
        )}
      </div>

      {box && (
        <Lightbox
          project={box.project}
          index={box.index}
          onIndex={(index) => setBox({ project: box.project, index })}
          onClose={() => setBox(null)}
        />
      )}
    </section>
  );
}

function ProjectBlock({
  project,
  index,
  onOpen,
}: {
  project: ProjectRow;
  index: number;
  onOpen: (index: number) => void;
}) {
  const images = project.images;
  const coverIdx = Math.max(
    images.findIndex((im) => im.image_url === project.cover_image),
    0,
  );
  const cover = images[coverIdx];
  const rest = images.filter((_, i) => i !== coverIdx);
  const date = formatWorkDate(project.work_date);
  const showFullCover =
    project.slug === "elektromontazhnye-raboty-na-sekretnom-obekte" ||
    project.slug === "elektromontazh-v-derevyannom-dome-retroprovodka";
  const showFullGallery = project.slug === "elektromontazh-v-derevyannom-dome-retroprovodka";
  const Article = showFullGallery ? "article" : Reveal;

  const featured = index === 0;
  const flipped = !featured && index % 2 === 0;

  const media = cover && (
    <figure className="w-full">
      <button
        type="button"
        onClick={() => onOpen(coverIdx)}
        className="group relative block w-full overflow-hidden rounded-2xl border border-border soft-shadow transition-transform duration-500 hover:-translate-y-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        aria-label={`Открыть фото: ${project.title}`}
      >
        <img
          src={cover.image_url}
          alt={cover.alt || `${project.title} — электромонтажные работы`}
          loading={featured ? "eager" : "lazy"}
          className={`w-full transition-transform duration-700 group-hover:scale-[1.03] ${
            showFullCover ? "object-contain bg-muted" : "object-cover"
          } ${
            featured ? "aspect-[4/3] sm:aspect-[21/9]" : "aspect-[4/3]"
          }`}
        />
        <span className="pointer-events-none absolute left-3 top-3 border border-brand/40 bg-ink/70 px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-brand backdrop-blur-sm">
          {String(index + 1).padStart(2, "0")}
        </span>
      </button>
      <ImageCaption caption={cover.caption} alt={cover.alt} />
    </figure>
  );

  const body = (
    <div className={featured ? "mt-6" : ""}>
      <div className="flex items-center gap-3">
        <span className="font-mono text-xs font-bold text-brand">
          {String(index + 1).padStart(2, "0")}
        </span>
        <span className="h-px w-8 bg-brand/50" aria-hidden />
      </div>
      <h3 className="mt-4 text-xl font-extrabold uppercase leading-tight tracking-tight sm:text-3xl">
        {project.title}
      </h3>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
        {project.location && (
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="size-4 shrink-0 text-brand" />
            {project.location}
          </span>
        )}
        {date && (
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="size-4 shrink-0 text-brand" />
            {date}
          </span>
        )}
      </div>
      {project.category && (
        <span className="mt-4 inline-flex rounded-full border border-brand/40 bg-brand/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.08em] text-brand">
          {project.category}
        </span>
      )}
      {project.customer_name && (
        <p className="mt-3 text-sm text-muted-foreground">
          Заказчик: <span className="font-semibold text-foreground">{project.customer_name}</span>
        </p>
      )}
      {project.description && (
        <p className={`mt-4 max-w-3xl leading-relaxed text-muted-foreground ${showFullGallery ? "whitespace-pre-line" : ""}`}>
          {project.description}
        </p>
      )}
      {(project.task || project.works_done || project.equipment || project.result_text || project.warranty_text) && (
        <dl className="mt-6 grid gap-3 sm:grid-cols-2">
          {[
            ["Задача", project.task],
            ["Выполненные работы", project.works_done],
            ["Оборудование и материалы", project.equipment],
            ["Результат", project.result_text],
            ["Гарантия", project.warranty_text],
          ].filter((item) => item[1]?.trim()).map(([label, value]) => (
            <div key={label} className="rounded-xl border border-border bg-background/70 p-4">
              <dt className="text-xs font-bold uppercase tracking-[0.1em] text-brand">{label}</dt>
              <dd className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      )}

      {cover && (
        <button
          type="button"
          onClick={() => onOpen(coverIdx)}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-ink px-5 py-3 text-xs font-bold uppercase tracking-[0.08em] text-ink-foreground transition-colors hover:bg-brand hover:text-brand-foreground"
        >
          Смотреть объект →
        </button>
      )}

      {project.videos.length > 0 && (
        <div className="mt-7">
          <h4 className="mb-3 text-sm font-bold uppercase tracking-[0.1em]">Видео с объекта</h4>
          <div className="grid gap-4 sm:grid-cols-2">
            {project.videos.map((video) => {
              const videoUrl = video.storage_path.split("/").map(encodeURIComponent).join("/");
              return (
                <figure key={video.id} className="overflow-hidden rounded-xl border border-border bg-background">
                  <video
                    className="aspect-video w-full bg-ink"
                    controls
                    playsInline
                    preload="metadata"
                    poster={video.poster_url || undefined}
                  >
                    <source src={`/api/public/video/${videoUrl}`} type={video.mime_type || "video/mp4"} />
                    Ваш браузер не поддерживает воспроизведение видео.
                  </video>
                  {video.caption && <figcaption className="p-3 text-xs leading-relaxed text-muted-foreground">{video.caption}</figcaption>}
                </figure>
              );
            })}
          </div>
        </div>
      )}

      {rest.length > 0 && (
        <div className="mt-6 grid grid-cols-3 gap-2 sm:gap-3">
          {rest.slice(0, showFullGallery ? rest.length : featured ? 6 : 3).map((img) => {
            const realIndex = images.findIndex((x) => x.id === img.id);
            return (
              <figure key={img.id} className="flex flex-col">
                <button
                  type="button"
                  onClick={() => onOpen(realIndex)}
                  className="group relative overflow-hidden rounded-2xl border border-border soft-shadow transition-transform duration-500 hover:-translate-y-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  aria-label={`Открыть фото ${realIndex + 1} объекта ${project.title}`}
                >
                  <img
                    src={img.image_url}
                    alt={img.alt || img.caption || `${project.title} — фото ${realIndex + 1}`}
                    loading="lazy"
                    className={`aspect-square w-full transition-transform duration-300 ${showFullGallery ? "object-contain bg-muted" : "object-cover group-hover:scale-105"}`}
                  />
                  <BaBadge
                    caption={img.caption}
                    alt={img.alt}
                    className="left-2 top-2 px-2 py-0.5 text-[10px]"
                  />
                </button>
                <ImageCaption caption={img.caption} alt={img.alt} />
              </figure>
            );
          })}
        </div>
      )}
    </div>
  );

  if (featured) {
    return (
      <Article as="article">
        <div className="rounded-2xl border border-border bg-card p-5 sm:p-8">
          {media}
          {body}
        </div>
      </Article>
    );
  }

  return (
    <Article as="article" delay={index * 60}>
      <div className="grid items-center gap-6 rounded-2xl border border-border bg-card p-5 sm:p-8 lg:grid-cols-2 lg:gap-10">
        <div className={flipped ? "lg:order-2" : ""}>{media}</div>
        <div className={flipped ? "lg:order-1" : ""}>{body}</div>
      </div>
    </Article>
  );
}


function Lightbox({
  project,
  index,
  onIndex,
  onClose,
}: {
  project: ProjectRow;
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const images = project.images;
  const total = images.length;
  const touchX = useRef<number | null>(null);

  const go = useCallback(
    (delta: number) => onIndex((index + delta + total) % total),
    [index, total, onIndex],
  );

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    }
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [go, onClose]);

  const current = images[index];
  if (!current) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Галерея: ${project.title}`}
      className="fixed inset-0 z-50 flex flex-col bg-foreground/95 backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="flex items-start justify-between gap-3 p-4 text-background">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">{project.title}</p>
          <p className="text-xs opacity-70">
            Фото {index + 1} из {total}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть галерею"
          className="grid size-11 shrink-0 place-items-center rounded-full bg-background/15 transition hover:bg-background/25"
        >
          <X className="size-6" />
        </button>
      </div>

      <div
        className="relative flex flex-1 items-center justify-center overflow-hidden px-2 pb-4"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => {
          touchX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          const start = touchX.current;
          const end = e.changedTouches[0]?.clientX ?? null;
          if (start !== null && end !== null && Math.abs(end - start) > 50) {
            go(end < start ? 1 : -1);
          }
          touchX.current = null;
        }}
      >
        <figure className="flex max-h-full max-w-full flex-col items-center">
          <img
            src={current.image_url}
            alt={current.alt || current.caption || `${project.title} — фото ${index + 1}`}
            className="max-h-full max-w-full select-none object-contain"
          />
          <ImageCaption caption={current.caption} alt={current.alt} className="text-background/80" />
        </figure>
        <BaBadge caption={current.caption} alt={current.alt} className="left-4 top-4" />

        {total > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label="Предыдущее фото"
              className="absolute left-2 grid size-12 place-items-center rounded-full bg-background/20 text-background transition hover:bg-background/35"
            >
              <ChevronLeft className="size-7" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label="Следующее фото"
              className="absolute right-2 grid size-12 place-items-center rounded-full bg-background/20 text-background transition hover:bg-background/35"
            >
              <ChevronRight className="size-7" />
            </button>
          </>
        )}
      </div>

      {total > 1 && (
        <div
          className="flex gap-2 overflow-x-auto px-4 pb-5 scrollbar-hide"
          onClick={(e) => e.stopPropagation()}
        >
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              onClick={() => onIndex(i)}
              aria-label={`Перейти к фото ${i + 1}`}
              className={`size-16 shrink-0 overflow-hidden rounded-lg border-2 transition ${
                i === index ? "border-brand" : "border-transparent opacity-60"
              }`}
            >
              <img
                src={img.image_url}
                alt=""
                loading="lazy"
                className={`size-full ${project.slug === "elektromontazh-v-derevyannom-dome-retroprovodka" ? "object-contain" : "object-cover"}`}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
