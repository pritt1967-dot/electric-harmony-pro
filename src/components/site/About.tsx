import { Reveal } from "./Reveal";
import { Eyebrow } from "./SectionHeading";

const SECTION_TITLES = new Set(["Что мы делаем", "Наш подход", "География работ"]);

export function About({ title, text }: { title: string; text: string }) {
  return (
    <section id="about" className="scroll-mt-24 bg-background py-20 lg:py-28">
      <div className="mx-auto grid max-w-7xl items-start gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:gap-16">
        <Reveal>
          <div className="overflow-hidden rounded-3xl border border-border soft-shadow">
            <img
              src="/about-work.jpg"
              alt="Электромонтажные работы S&M Electric на объекте"
              loading="lazy"
              className="aspect-[4/3] w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
            />
          </div>
        </Reveal>
        <Reveal delay={100}>
          <Eyebrow>О компании</Eyebrow>
          <h2 className="mt-5 text-3xl font-extrabold uppercase leading-tight tracking-normal sm:text-4xl lg:text-5xl">
            {title}
          </h2>
          <div className="mt-5 max-w-xl space-y-5 leading-relaxed text-muted-foreground">
            {text.split(/\n\s*\n/).filter((block) => block.trim()).map((block, index) => {
              const content = block.trim();
              if (SECTION_TITLES.has(content)) {
                return <h3 key={index} className="border-t border-border pt-6 text-xl font-bold tracking-normal text-foreground">{content}</h3>;
              }
              const lines = content.split("\n").filter((line) => line.trim());
              if (lines.length > 1) {
                return (
                  <ul key={index} className="list-disc space-y-2 pl-5 marker:text-brand">
                    {lines.map((line, lineIndex) => <li key={lineIndex}>{line}</li>)}
                  </ul>
                );
              }
              return <p key={index}>{content}</p>;
            })}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
