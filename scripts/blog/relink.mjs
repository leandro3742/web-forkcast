#!/usr/bin/env node
// Rehace los enlaces internos del blog.
//  - Notas fusionadas (MERGES): borra la vieja, cambia sus enlaces por la nota que la absorbe
//    y la redirección 301 queda en vercel.json.
//  - Rehace "Más artículos" de todas las notas con related.mjs (reparte los enlaces).
//  - Notas de proveedores y compras: la primera tarjeta lleva a la guía de proveedores.
// Uso: LANDING_DIR=<copia de landing> node relink.mjs   (lo corre daily-publish.sh)
import { existsSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
import topics from "./topics.mjs";
import { RELATED_RE, countBodyInbound, loadArticles, pickRelated } from "./related.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
// En el repo de la landing ROOT ya es la landing; en la copia vieja de la Mac (/Users/leandro/forkcast/scripts) es la carpeta padre.
const LANDING_DIR = process.env.LANDING_DIR ? resolve(process.env.LANDING_DIR) : existsSync(resolve(ROOT, "landing")) ? resolve(ROOT, "landing") : ROOT;
const BLOG_DIR = resolve(LANDING_DIR, "blog");

// Nota vieja → nota que la absorbe. Dic 2026: notas cortas de costeo que se pisaban entre sí
// y que Google rastreaba pero no indexaba. Mantener sincronizado con vercel.json.
export const MERGES = {
  "cmv-restaurante-que-es": "diferencia-food-cost-cmv",
  "como-calcular-food-cost": "diferencia-food-cost-cmv",
  "food-cost-ideal-porcentaje": "diferencia-food-cost-cmv",
  "que-es-cac-gastronomia": "calcular-precio-plato-restaurante",
  "costear-recetas-restaurante": "planilla-costo-por-plato",
  "costo-porcion-receta": "planilla-costo-por-plato",
  "actualizar-costos-recetas": "planilla-costo-por-plato",
  "inflacion-costos-gastronomia": "planilla-costo-por-plato",
  "receta-estandar-que-es": "ficha-tecnica-receta",
  "subrecetas-gastronomia": "ficha-tecnica-receta",
  "escalar-recetas-restaurante": "ficha-tecnica-receta",
  "margen-ganancia-restaurante": "calcular-rentabilidad-restaurante",
  "ingenieria-menu-restaurante": "calcular-rentabilidad-restaurante",
  "costos-fijos-variables-restaurante": "punto-equilibrio-restaurante",
  "proveedores-centralizados-franquicia": "compras-centralizadas-cadena",
};

const COLORS = {
  costos: "#C9A84C", compras: "#4A8C5C", recetas: "#E07A5F", franquicias: "#3D5A42",
  proveedores: "#5B8C8A", ia: "#7B68EE", gestion: "#2A3C2E",
};
const LABELS = {
  costos: "Costos", compras: "Compras", recetas: "Recetas", franquicias: "Franquicias",
  proveedores: "Proveedores", ia: "Inteligencia Artificial", gestion: "Gestion",
};
const GUIDE = { href: "/guia-gestion-proveedores", title: "Guía de gestión de proveedores para restaurantes", label: "Guía", color: "#2A3C2E" };

// Desde 24/12/2026 cada nota lleva como primera tarjeta una página comercial de su tema
// (plan "de tráfico a clientes"). Notas para proveedores → /proveedores.
const COMMERCIAL = {
  proveedor: { href: "/proveedores", title: "ForkCast para proveedores: catálogo, pedidos y entregas", label: "ForkCast", color: "#2A3C2E" },
  compras: { href: "/pedidos-a-proveedores-whatsapp", title: "Pedidos a proveedores por WhatsApp, ordenados", label: "ForkCast", color: "#2A3C2E" },
  proveedores: { href: "/comparador-precios-proveedores", title: "Comparador de precios de proveedores", label: "ForkCast", color: "#2A3C2E" },
  costos: { href: "/costo-por-plato-restaurante", title: "Costo por plato y CMV con precios reales", label: "ForkCast", color: "#2A3C2E" },
  recetas: { href: "/costo-por-plato-restaurante", title: "Costo por plato y CMV con precios reales", label: "ForkCast", color: "#2A3C2E" },
  default: { href: "/software-compras-restaurantes", title: "Software de compras para restaurantes en Argentina", label: "ForkCast", color: "#2A3C2E" },
};
const commercialFor = (a) =>
  a.audience === "proveedor" ? COMMERCIAL.proveedor : COMMERCIAL[a.category] ?? COMMERCIAL.default;

const esc = (s) => s.replace(/&(?!(?:[a-z]+|#\d+);)/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

const card = ({ href, title, label, color }) => `
        <a href="${href}" class="group block rounded-2xl border border-gray-200 overflow-hidden hover:border-brand-green hover:shadow-lg transition-all">
          <div class="h-32 flex items-center justify-center text-white text-sm font-semibold" style="background-color: ${color}">${label}</div>
          <div class="p-5">
            <h3 class="text-base font-semibold text-brand-dark group-hover:text-brand-green transition-colors leading-snug">${esc(title)}</h3>
          </div>
        </a>`;

const section = (cards) => `
    <section class="mt-16 pt-12 border-t border-gray-200">
      <h2 class="text-2xl font-bold text-brand-dark mb-8">Más artículos</h2>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
        ${cards.map(card).join("\n")}
      </div>
    </section>`;

// Cambia enlaces a notas fusionadas; en la propia nota destino el enlace se quita (queda el texto)
function rewriteMerged(html, selfSlug) {
  let out = html;
  for (const [from, to] of Object.entries(MERGES)) {
    const re = new RegExp(`(https://www\\.forkcast\\.tech)?/blog/${from}\\.html`, "g");
    out = out.replace(re, (_m, abs) => `${abs ?? ""}/blog/${to}.html`);
  }
  if (selfSlug) {
    const self = new RegExp(`<a href="(?:https://www\\.forkcast\\.tech)?/blog/${selfSlug}\\.html"(?![^>]*class=")[^>]*>([\\s\\S]*?)</a>`, "g");
    out = out.replace(self, "$1");
  }
  return out;
}

export function relink() {
  let changed = 0;
  // 1. Fusiones: solo las que ya tienen su 301 en vercel.json de esta copia
  // (sin la redirección, borrar la nota dejaría un 404)
  const vercel = readFileSync(resolve(LANDING_DIR, "vercel.json"), "utf-8");
  for (const from of Object.keys(MERGES)) {
    if (!vercel.includes(`"/blog/${from}.html"`)) delete MERGES[from];
  }
  for (const from of Object.keys(MERGES)) {
    const p = resolve(BLOG_DIR, `${from}.html`);
    if (existsSync(p)) {
      unlinkSync(p);
      console.log(`  borrada ${from}.html → ${MERGES[from]}`);
    }
  }
  const pages = [
    ...readdirSync(BLOG_DIR).filter((f) => f.endsWith(".html") && f !== "index.html").map((f) => resolve(BLOG_DIR, f)),
    ...readdirSync(LANDING_DIR).filter((f) => f.endsWith(".html") || f === "llms.txt").map((f) => resolve(LANDING_DIR, f)),
  ];
  for (const p of pages) {
    const html = readFileSync(p, "utf-8");
    const slug = p.startsWith(BLOG_DIR + "/") ? p.slice(BLOG_DIR.length + 1, -5) : null;
    const out = rewriteMerged(html, slug);
    if (out !== html) writeFileSync(p, out);
  }

  // 2. "Más artículos"
  const articles = loadArticles(BLOG_DIR, topics);
  const inbound = countBodyInbound(articles);
  for (const a of articles.values()) {
    const p = resolve(BLOG_DIR, `${a.slug}.html`);
    const html = readFileSync(p, "utf-8");
    if (!RELATED_RE.test(html)) continue;
    const body = html.replace(RELATED_RE, "");
    const commercial = commercialFor(a);
    const withCommercial = !body.includes(`href="${commercial.href}"`);
    const withGuide = ["proveedores", "compras"].includes(a.category) && a.audience !== "proveedor" && !body.includes(`href="${GUIDE.href}"`);
    const picked = pickRelated(a, articles, inbound, 3 - (withCommercial ? 1 : 0) - (withGuide ? 1 : 0));
    const cards = [
      ...(withCommercial ? [commercial] : []),
      ...(withGuide ? [GUIDE] : []),
      ...picked.map((r) => ({ href: `/blog/${r.slug}.html`, title: r.title, label: LABELS[r.category] ?? r.category, color: COLORS[r.category] ?? "#2A3C2E" })),
    ];
    const out = html.replace(RELATED_RE, section(cards));
    if (out !== html) {
      writeFileSync(p, out);
      changed++;
    }
  }
  const counts = [...articles.keys()].map((s) => inbound.get(s) ?? 0);
  console.log(`  Más artículos: ${changed} notas cambiadas; enlaces entrantes por nota: mín ${Math.min(...counts)}, máx ${Math.max(...counts)}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) relink();
