// "Más artículos" de cada nota.
//
// Antes se elegían siempre las 3 primeras notas de topics.mjs de la misma categoría:
// unas pocas notas juntaban todos los enlaces internos (una tenía 30) y muchas quedaban
// sin ninguno, y Google no las indexaba. Ahora se elige por país, categoría y palabras
// del título en común, y a igualdad gana la nota con menos enlaces entrantes.
import { existsSync, readdirSync, readFileSync } from "fs";
import { resolve } from "path";

const STOP = new Set(
  "de del la las el los en un una y o a al para por con sin que qué como cómo tu tus su sus es se lo mi cada mas más".split(" ")
);
const tokens = (s) =>
  new Set(
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 2 && !STOP.has(w))
  );

export function articleSlugs(blogDir) {
  if (!existsSync(blogDir)) return [];
  return readdirSync(blogDir)
    .filter((f) => f.endsWith(".html") && f !== "index.html")
    .map((f) => f.slice(0, -5))
    .sort();
}

export function h1Of(html) {
  const m = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
  return m ? m[1].replace(/<[^>]+>/g, "").trim() : null;
}

// Enlaces del cuerpo de la nota (sin la sección "Más artículos")
export const RELATED_RE =
  /\n?[ \t]*<section class="mt-16 pt-12 border-t border-gray-200">\s*<h2 class="text-2xl font-bold text-brand-dark mb-8">(?:Mas articulos|Más artículos)<\/h2>[\s\S]*?<\/section>/;

export function bodyLinks(html) {
  const body = html.replace(RELATED_RE, "");
  return new Set([...body.matchAll(/href="(?:https:\/\/www\.forkcast\.tech)?\/blog\/([a-z0-9-]+)\.html"/g)].map((m) => m[1]));
}

// Índice de las notas publicadas: título real, categoría, país y enlaces del cuerpo
export function loadArticles(blogDir, topics) {
  const bySlug = new Map(topics.map((t) => [t.slug, t]));
  const articles = new Map();
  for (const slug of articleSlugs(blogDir)) {
    const topic = bySlug.get(slug);
    if (!topic) continue;
    const html = readFileSync(resolve(blogDir, `${slug}.html`), "utf-8");
    const title = h1Of(html) ?? topic.title;
    articles.set(slug, {
      slug,
      title,
      category: topic.category,
      market: topic.market ?? "ar",
      audience: topic.audience ?? "restaurante",
      words: tokens(`${title} ${topic.keyword ?? ""}`),
      links: bodyLinks(html),
    });
  }
  return articles;
}

// inbound: Map slug → cantidad de enlaces entrantes; se actualiza con lo elegido
export function pickRelated(current, articles, inbound, count = 3) {
  const score = (a) => {
    let s = 0;
    if (a.market === current.market) s += 100;
    if (a.category === current.category) s += 20;
    for (const w of a.words) if (current.words.has(w)) s += 6;
    s -= 4 * Math.min(inbound.get(a.slug) ?? 0, 10);
    return s;
  };
  const pool = [...articles.values()]
    .filter((a) => a.slug !== current.slug && !current.links.has(a.slug))
    .sort((a, b) => score(b) - score(a) || a.slug.localeCompare(b.slug));
  const selected = pool.slice(0, count);
  for (const a of selected) inbound.set(a.slug, (inbound.get(a.slug) ?? 0) + 1);
  return selected;
}

export function countBodyInbound(articles) {
  const inbound = new Map();
  for (const a of articles.values()) {
    for (const target of a.links) {
      if (target !== a.slug && articles.has(target)) inbound.set(target, (inbound.get(target) ?? 0) + 1);
    }
  }
  return inbound;
}
