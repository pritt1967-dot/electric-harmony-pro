import { createServerFn } from "@tanstack/react-start";
import type { Database } from "@/integrations/supabase/types";
import { createPublicSupabaseClient } from "@/lib/supabase-public";

export type ServiceRow = {
  id: string;
  icon: string;
  title: string;
  text: string;
  sort_order: number;
};




export type ReviewRow = {
  id: string;
  name: string;
  role: string;
  text: string;
  sort_order: number;
};

export type ProjectImage = {
  id: string;
  image_url: string;
  caption: string;
  alt: string;
  sort_order: number;
};

export type ProjectVideo = {
  id: string;
  storage_path: string;
  file_name: string;
  mime_type: string;
  poster_url: string;
  caption: string;
  sort_order: number;
};

export type ProjectRow = {
  id: string;
  slug: string;
  title: string;
  description: string;
  location: string;
  category: string;
  customer_name: string;
  task: string;
  works_done: string;
  equipment: string;
  result_text: string;
  warranty_text: string;
  work_date: string | null;
  cover_image: string;
  sort_order: number;
  images: ProjectImage[];
  videos: ProjectVideo[];
};

export type PriceHighlight = {
  key: string;
  title: string;
  note: string;
  price: number;
  unit: string;
};

export type SiteData = {
  services: ServiceRow[];
  
  projects: ProjectRow[];
  reviews: ReviewRow[];
  content: Record<string, string>;
  priceHighlights: PriceHighlight[];
};

/**
 * Направления прайса на главной. Цифры берутся ТОЛЬКО из price_items:
 * минимальная цена внутри указанной категории.
 */
const PRICE_DIRECTIONS: { key: string; title: string; category: string }[] = [
  { key: "wiring", title: "Электромонтаж", category: "Прокладка кабеля" },
  {
    key: "panel",
    title: "Сборка электрощита",
    category: "Электрощит: сборка, подключение",
  },
  { key: "ground", title: "Заземление", category: "Заземление" },
  {
    key: "light",
    title: "Освещение",
    category: "Потолочное/настенное освещение",
  },
  { key: "measure", title: "Электроизмерения", category: "Электроизмерения" },
  { key: "ev", title: "Зарядные станции", category: "Зарядные станции" },
];

export const getSiteData = createServerFn({ method: "GET" }).handler(
  async (): Promise<SiteData> => {
    const supabase = createPublicSupabaseClient();
    const { createPortfolioPublicClient } = await import('./portfolio-backend.server');
    const portfolio = createPortfolioPublicClient();

    const [services, reviews, content, projects, prices] = await Promise.all([
      supabase
        .from("services")
        .select("id, icon, title, text, sort_order")
        .order("sort_order", { ascending: true }),
      supabase
        .from("reviews")
        .select("id, name, role, text, sort_order")
        .order("sort_order", { ascending: true }),
      supabase.from("site_content").select("key, value"),
      portfolio
        .from("projects")
        .select(
          "id, slug, title, description, location, category, customer_name, task, works_done, equipment, result_text, warranty_text, work_date, cover_image, sort_order, project_images(id, image_url, caption, alt, sort_order), project_videos(id, storage_path, file_name, mime_type, poster_url, caption, sort_order)",
        )
        .eq("is_published", true)
        .order("sort_order", { ascending: true }),
      supabase.from("price_items").select("category, name, price, unit"),
    ]);

    // Ошибки не маскируем: пустой список должен означать реально пустую выдачу.
    const failed = [services, reviews, content, projects, prices].find(
      (r) => r.error,
    );
    if (failed?.error) {
      throw new Error(`Не удалось загрузить контент: ${failed.error.message}`);
    }

    const contentMap: Record<string, string> = {};
    for (const row of content.data ?? []) {
      contentMap[row.key] = row.value;
    }


    const projectRows: ProjectRow[] = (projects.data ?? []).map((p) => ({
      id: p.id,
      slug: p.slug ?? "",
      title: p.title,
      description: p.description,
      location: p.location,
      category: p.category,
      customer_name: p.customer_name,
      task: p.task,
      works_done: p.works_done,
      equipment: p.equipment,
      result_text: p.result_text,
      warranty_text: p.warranty_text,
      work_date: p.work_date,
      cover_image: p.cover_image,
      sort_order: p.sort_order,
      images: [...(p.project_images ?? [])].sort(
        (a, b) => a.sort_order - b.sort_order,
      ),
      videos: [...(p.project_videos ?? [])].sort(
        (a, b) => a.sort_order - b.sort_order,
      ),
    }));

    const priceRows = prices.data ?? [];
    const priceHighlights: PriceHighlight[] = [];
    for (const dir of PRICE_DIRECTIONS) {
      const inCat = priceRows
        .filter((r) => r.category === dir.category && Number(r.price) > 0)
        .sort((a, b) => Number(a.price) - Number(b.price));
      const min = inCat[0];
      if (!min) continue;
      priceHighlights.push({
        key: dir.key,
        title: dir.title,
        note: min.name,
        price: Number(min.price),
        unit: min.unit,
      });
    }

    return {
      services: services.data ?? [],
      
      projects: projectRows,
      reviews: reviews.data ?? [],
      content: contentMap,
      priceHighlights,
    };
  },
);
