#!/usr/bin/env node

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
import OpenAI from "openai";
import topics from "./topics.mjs";
import { buildIndex } from "./build-index.mjs";
import { updateSitemap } from "./update-sitemap.mjs";
import { articleTemplate } from "./template.mjs";
import { researchFacts, renderSources } from "./sources.mjs";
import { countBodyInbound, loadArticles, pickRelated } from "./related.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = resolve(__dirname, "../..");
// LANDING_DIR permite generar sobre otra copia del repo landing (ver daily-publish.sh)
// En el repo de la landing ROOT ya es la landing; en la copia vieja de la Mac (/Users/leandro/forkcast/scripts) es la carpeta padre.
const LANDING_DIR = process.env.LANDING_DIR ? resolve(process.env.LANDING_DIR) : existsSync(resolve(ROOT, "landing")) ? resolve(ROOT, "landing") : ROOT;
const BLOG_DIR = resolve(LANDING_DIR, "blog");

// ---------- Load .env from api ----------
function loadEnv() {
  const envPath = resolve(ROOT, "api/.env");
  if (!existsSync(envPath)) {
    console.error("ERROR: api/.env not found at", envPath);
    process.exit(1);
  }
  const lines = readFileSync(envPath, "utf-8").split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    // Remove surrounding quotes
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

// ---------- CLI args ----------
export function parseArgs() {
  const args = process.argv.slice(2);
  let count = 1;
  let slug = null;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--count" && args[i + 1]) {
      count = parseInt(args[i + 1], 10);
      i++;
    } else if (args[i] === "--slug" && args[i + 1]) {
      slug = args[i + 1];
      i++;
    }
  }
  return { count, slug };
}

// ---------- Check which articles exist ----------
export function getExistingArticles() {
  const existing = new Set();
  for (const t of topics) {
    const filePath = resolve(BLOG_DIR, `${t.slug}.html`);
    if (existsSync(filePath)) existing.add(t.slug);
  }
  return existing;
}

// ---------- Category labels ----------
const CATEGORY_LABELS = {
  costos: "Costos",
  compras: "Compras",
  recetas: "Recetas",
  franquicias: "Franquicias",
  proveedores: "Proveedores",
  ia: "Inteligencia Artificial",
  gestion: "Gestion",
};

const CATEGORY_COLORS = {
  costos: "#C9A84C",
  compras: "#4A8C5C",
  recetas: "#E07A5F",
  franquicias: "#3D5A42",
  proveedores: "#5B8C8A",
  ia: "#7B68EE",
  gestion: "#2A3C2E",
};

// Qué es ForkCast para el prompt (foco 2026-10: compra de insumos restaurante <-> proveedor + costo por plato)
const FORKCAST_PITCH =
  "una plataforma para que los restaurantes le compren a todos sus proveedores desde un solo lugar " +
  "(web o WhatsApp), controlen lo que les entregan, comparen precios entre proveedores, reciban alertas de precios " +
  "y vean el costo por plato y el CMV con los precios reales de sus compras; " +
  "y para que las distribuidoras reciban pedidos ordenados por WhatsApp y web, manejen listas de precios por cliente, " +
  "stock, entregas con repartidor y facturen lo realmente entregado.";

const FORKCAST_PITCH_ES =
  "una plataforma para que los restaurantes hagan los pedidos a todos sus proveedores desde un solo sitio " +
  "(web o WhatsApp), revisen lo que les entregan, comparen precios entre proveedores, reciban alertas de precios " +
  "y vean el coste por plato con los precios reales de sus compras; " +
  "y para que los distribuidores de hostelería reciban pedidos ordenados por WhatsApp y web, manejen tarifas por cliente, " +
  "stock y entregas con repartidor.";

const MODEL = "gpt-4.1";
const MIN_WORDS = 1500;

const countWords = (html) => html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;

// ---------- Generate article via OpenAI ----------
export const MARKETS = {
  ar: {
    country: "Argentina",
    system: `Sos un experto en gestion gastronomica y marketing de contenidos para restaurantes en Argentina.
Escribis en espanol argentino (vos, tenes, podes, etc). Tu tono es profesional pero cercano, practico y directo.
Nunca uses gendered language exclusivo — usa formas neutras cuando sea posible.`,
    rules: `- Pensa en Argentina: precios en pesos, inflacion y listas que cambian, y vocabulario local (remito, distribuidora, insumos, encargado, mozos, cuadril, lomo; nunca meseros, res ni costes)
- Numeros con punto de miles ($150.000)`,
    readers: {
      proveedor: "duenos y encargados de distribuidoras y proveedores gastronomicos que le venden a restaurantes en Argentina",
      restaurante: "duenos, gerentes y encargados de compras de restaurantes, bares y cafeterias en Argentina",
    },
    sourcesHeading: "Fuentes",
    pitch: FORKCAST_PITCH,
  },
  es: {
    country: "España",
    system: `Eres un experto en gestion de hosteleria y marketing de contenidos para restaurantes en España.
Escribes en espanol de España, tuteando al lector (tú, tienes, puedes; nunca vos ni ustedes como trato). Tu tono es profesional pero cercano, practico y directo.
Usa formas neutras cuando sea posible.`,
    rules: `- Piensa en España: precios en euros (12,50 €), IVA, y vocabulario local (hostelería, escandallo, coste, albarán, proveedor, distribuidor, camarero, jefe de cocina, carta, menú del día; nunca mozo, remito, insumos, costo ni CMV)
- Numeros con punto de miles y coma decimal (1.250,00 €)`,
    readers: {
      proveedor: "gerentes y comerciales de distribuidores y proveedores de hosteleria que venden a restaurantes en España",
      restaurante: "propietarios, gerentes y jefes de cocina de restaurantes, bares y cafeterias en España",
    },
    sourcesHeading: "Fuentes",
    pitch: FORKCAST_PITCH_ES,
  },
};

// Regla del usuario (6/11/2026): todo dato publicado lleva 2+ fuentes confiables; nada inventado
const articleRules = (market, facts) => `Reglas:
${MARKETS[market].rules}
- DATOS VERIFICADOS que podes usar (cada uno con 2+ fuentes comprobadas):
${facts.length ? facts.map((f) => `  [${f.id}] ${f.claim}`).join("\n") : "  (ninguno)"}
- Cada vez que uses uno de esos datos, pone su marcador al final de la oracion, por ejemplo [F1]
- Fuera de esa lista NO afirmes ningun dato de la realidad: cifras, porcentajes, promedios del sector, alicuotas, leyes, normas, organismos, registros, precios de mercado, estudios, empresas, ni frases como "la mayoria de los restaurantes" o "suele estar entre". Si un dato no esta en la lista, explicalo como criterio o como ejemplo
- Los ejemplos con numeros tienen que decir que son ilustrativos, y las cuentas tienen que dar bien (revisalas). NO inventes casos de clientes
- NO hables de IVA ni de impuestos, y no los incluyas en ningun ejemplo ni calculo (los costes y precios de los ejemplos van sin impuestos). Tampoco des consejos contables ni legales
- Porcentajes de merma, rendimiento o desperdicio: solo dentro de un "Ejemplo ilustrativo:", nunca como dato real de un producto
- En los ejemplos con merma deja claro si la cantidad es en crudo o ya limpia, y usa el precio que corresponde a esa cantidad
- Con merma, el coste por kilo util = precio por kilo / (1 - merma). Ejemplo: 10 € con 20 % de merma = 10 / 0,80 = 12,50 € (no 10 x 1,20)
- No repitas la misma idea con otras palabras ni escribas frases vacias como "utiliza el calculo adecuado": cada oracion tiene que decir algo concreto
- Usa cada marcador [F#] como mucho una vez por seccion, y solo para lo que el dato dice textualmente (no lo apliques a otra persona, actividad o lugar)
- NUNCA inventes nombres de empresas, proveedores, marcas, comercios ni personas, ni siquiera como ejemplo: usa "Proveedor A", "Proveedor B"
- Cada ejemplo empieza con "Ejemplo ilustrativo:" y trae TODOS los numeros, completos y coherentes de principio a fin. Nunca un ejemplo con pasos como "consulta el precio" o "calcula el coste" sin la cifra, ni conclusiones que no salen de las cifras mostradas
- Si el tema es una ciudad o region, no afirmes nada sobre ese lugar (mercados, zonas, empresas, costumbres) que no este en los datos verificados: da criterios para elegir y comparar
- Evita frases genericas como "en el mundo actual", "en este articulo exploraremos" o "en conclusion"
- Que es ForkCast: ${MARKETS[market].pitch}
- NO digas que ForkCast es un POS, un ERP o una "solucion integral", ni que maneja reservas, personal, contabilidad o el inventario del restaurante`;

async function ask(openai, system, userPrompt, json = false, temperature = 0.7) {
  const response = await openai.chat.completions.create({
    model: MODEL,
    messages: [
      { role: "system", content: system },
      { role: "user", content: userPrompt },
    ],
    temperature,
    max_tokens: 3000,
    ...(json ? { response_format: { type: "json_object" } } : {}),
  });
  return response.choices[0].message.content;
}

const askJson = async (openai, system, userPrompt) => JSON.parse(await ask(openai, system, userPrompt, true));

// Las secciones se piden como HTML plano: en modo JSON el modelo rompía los acentos
const askHtml = async (openai, system, userPrompt) =>
  (await ask(openai, system, userPrompt)).replace(/^```(?:html)?\s*/i, "").replace(/\s*```\s*$/, "").trim();

// Revisión final: oraciones con datos que no salen de la lista verificada
async function findUnsupported(openai, system, content, facts) {
  const text = content.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const raw = await ask(openai, system, `Sos un verificador de datos. Este es el texto de un articulo:
"""${text}"""

Datos verificados con fuentes:
${facts.length ? facts.map((f) => `[${f.id}] ${f.claim}`).join("\n") : "(ninguno)"}

Busca SOLO afirmaciones que se puedan comprobar o refutar con una fuente: cifras o porcentajes de la realidad, rangos tipicos del sector, promedios, alicuotas, leyes, normas, organismos, registros obligatorios, precios de mercado, estudios, nombres de empresas, o generalizaciones cuantitativas como "la mayoria de los restaurantes".
Una oracion NO es un problema si:
- es una opinion, un consejo, un criterio o un procedimiento ("es clave", "te ayuda a", "conviene revisar")
- es un ejemplo con numeros que dice ser ilustrativo o hipotetico
- tiene un marcador [F#] y lo que afirma coincide con el dato F#
- afirma algo que coincide con alguno de los datos verificados
Tambien son problematicas:
- las oraciones con una cuenta mal hecha (rehace cada calculo de los ejemplos: sumas, multiplicaciones, porcentajes, margenes)
- los precios o cantidades de ejemplo que no aclaran que son ilustrativos, porque el lector puede tomarlos como precios reales de mercado
- los nombres de empresas, proveedores, marcas o personas (aunque se presenten como ejemplo)
- los ejemplos que dejan pasos sin cifras ("consulta el precio con tu proveedor") o sacan conclusiones que no salen de las cifras mostradas
- las oraciones que aplican un dato verificado a algo distinto de lo que el dato dice
- cualquier mencion de IVA o impuestos, y los ejemplos que los suman o restan
- porcentajes de merma o rendimiento de un producto presentados como dato real ("la merluza pierde un 35 %")
Lista TEXTUALMENTE las oraciones problematicas. Si no hay, devolve una lista vacia.
Responde SOLO con JSON: {"unsupported":[{"sentence":"oracion copiada tal cual del texto"}]}`, true, 0);
  const { unsupported = [] } = JSON.parse(raw);
  return unsupported.map((u) => u.sentence).filter(Boolean);
}

async function removeUnsupported(openai, system, content, sentences) {
  const { replacements = [] } = await askJson(openai, system, `Estas oraciones de un articulo afirman datos sin fuente:
${sentences.map((s, i) => `${i + 1}. ${s}`).join("\n")}

Reescribi cada una quitando el dato sin fuente y manteniendo el consejo practico. Si es una cuenta, rehacela bien. Si es un ejemplo correcto al que solo le falta la aclaracion, deja los numeros y empeza con "Ejemplo ilustrativo:". Si a un ejemplo le faltan cifras, completalas con numeros ilustrativos coherentes. Si nombra una empresa o persona, reemplazala por "Proveedor A" o similar. Si no queda nada concreto y util (por ejemplo quedaria "aplica el calculo adecuado"), devolve "" para borrarla.
Responde SOLO con JSON: {"replacements":[{"original":"oracion original","replacement":"oracion nueva"}]}`);
  let html = content;
  const plain = (s) => s.replace(/\s+/g, " ").trim();
  for (const r of replacements) {
    const original = plain(r.original ?? "");
    if (!original) continue;
    // La oración puede venir con tags en el HTML: se busca con espacios y tags opcionales entre palabras
    const pattern = original
      .split(" ")
      .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("(?:\\s|<[^>]+>)+");
    html = html.replace(new RegExp(pattern), r.replacement ?? "");
  }
  return html;
}

// gpt-4o no llega a 1800 palabras de una sola vez: primero el índice, después cada sección
async function generateArticle(openai, topic) {
  const market = topic.market ?? "ar";
  const m = MARKETS[market];
  const system = m.system;
  const reader = m.readers[topic.audience === "proveedor" ? "proveedor" : "restaurante"];

  console.log(`  Buscando datos con fuentes para "${topic.slug}" (${m.country})...`);
  // La búsqueda web varía entre corridas: si no salió ningún dato, se prueba una vez más
  let facts = await researchFacts(openai, { title: topic.title, keyword: topic.keyword, country: m.country });
  if (facts.length === 0) {
    console.log("  Sin datos en la primera búsqueda, se busca de nuevo...");
    facts = await researchFacts(openai, { title: topic.title, keyword: topic.keyword, country: m.country });
  }
  // Cada nota lleva al menos un dato con fuentes; el resto es criterio y ejemplos ilustrativos
  // Los datos fiscales se aplicaban mal (IVA general sobre compras de alimentos): fuera del generador
  facts = facts.filter((f) => !/\b(iva|impuest|tribut|al[ií]cuota|ingresos brutos)/i.test(f.claim));
  if (facts.length === 0) throw new Error(NO_FACTS);
  const ARTICLE_RULES = articleRules(market, facts);

  console.log(`  Calling ${MODEL} for "${topic.slug}"...`);

  const outline = await askJson(openai, system, `Planifica un articulo de blog SEO sobre: "${topic.title}"
Keyword principal: "${topic.keyword}"
El articulo es para ${reader}.

${ARTICLE_RULES}

Responde UNICAMENTE con un JSON valido con esta estructura:
{
  "title": "Titulo natural, como lo escribiria una persona (no pegues la keyword tal cual si suena forzada; usa tildes), de maximo 60 caracteres, con mayuscula solo al inicio y en nombres propios",
  "metaDescription": "Meta description SEO de maximo 160 caracteres",
  "intro": "Primer parrafo en HTML (solo tag p): responde directo a la busqueda e incluye la keyword",
  "sections": [{ "heading": "Titulo H2", "brief": "Que tiene que cubrir esta seccion, con pasos, ejemplo o errores comunes" }]
}
Incluye entre 7 y 8 secciones sin solaparse. Al menos un heading debe tener la keyword. Ningun heading menciona ForkCast: de eso se ocupa el cierre.`);

  const parts = [outline.intro];
  for (const section of outline.sections) {
    const html = await askHtml(openai, system, `Estas escribiendo el articulo "${outline.title}" para ${reader}.
Keyword principal: "${topic.keyword}"
Secciones del articulo: ${outline.sections.map((s) => s.heading).join(" | ")}

Escribi SOLO la seccion "${section.heading}": ${section.brief}

- Entre 250 y 350 palabras, concreta y accionable, sin repetir lo de las otras secciones ni cerrar con un resumen
- Si la seccion explica un calculo o un procedimiento, inclui un ejemplo resuelto paso a paso con numeros marcados como ilustrativos (puede ser una lista o una tabla simple con ul/li)
- NO menciones ForkCast en esta seccion

${ARTICLE_RULES}

Responde UNICAMENTE con el HTML, sin markdown. Empieza con <h2>${section.heading}</h2> y usa SOLO estas tags: h2, h3, p, ul, li, ol, strong, em.`);
    parts.push(html);
  }

  const closing = await askHtml(openai, system, `Estas cerrando el articulo "${outline.title}" para ${reader}.
Secciones ya escritas: ${outline.sections.map((s) => s.heading).join(" | ")}

Escribi, en este orden:
1. Una seccion H2 de preguntas frecuentes con 3 a 5 preguntas reales sobre el tema, cada una en un H3, sin repetir lo ya cubierto.
2. Una seccion H2 que cuente de forma natural como ForkCast ayuda con este problema (2 parrafos, sutil, no un pitch de ventas) y cierre invitando a conocer ForkCast.

${ARTICLE_RULES}

Responde UNICAMENTE con el HTML, sin markdown, usando SOLO estas tags: h2, h3, p, ul, li, ol, strong, em.`);
  parts.push(closing);

  // La caja de registro va a mitad de nota, entre secciones (la pone template.mjs)
  parts.splice(Math.ceil(parts.length / 2), 0, "<!--MID_CTA-->");
  let content = parts.join("\n");
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(content) || !/[áéíóúñ]/.test(content)) {
    throw new Error("texto con caracteres rotos");
  }

  // Hasta 2 rondas de limpieza; si sigue habiendo datos sin fuente, la nota no se publica
  for (let round = 1; ; round++) {
    const unsupported = await findUnsupported(openai, system, content, facts);
    if (unsupported.length === 0) break;
    console.log(`  ${unsupported.length} oraciones con datos sin fuente (ronda ${round})`);
    if (round > 2) throw new Error(`datos sin fuente: ${unsupported.slice(0, 3).join(" | ")}`);
    content = await removeUnsupported(openai, system, content, unsupported);
  }

  const { html, used } = renderSources(content, facts, m.sourcesHeading);
  const words = countWords(html);
  console.log(`  ${words} palabras, ${used.length} datos citados`);
  if (words < MIN_WORDS) throw new Error(`salió con ${words} palabras (mínimo ${MIN_WORDS})`);
  if (used.length === 0) throw new Error("no citó ningún dato con fuentes");

  return { title: outline.title, metaDescription: outline.metaDescription, content: html };
}

// ---------- Get related articles ----------
// Ver related.mjs: país, categoría, palabras en común y, a igualdad, la nota con menos enlaces.
// relink.mjs (daily-publish.sh) después rehace "Más artículos" de todas las notas.
function getRelatedArticles(topic, title) {
  const articles = loadArticles(BLOG_DIR, topics);
  const current = {
    slug: topic.slug,
    category: topic.category,
    market: topic.market ?? "ar",
    words: new Set(`${title} ${topic.keyword ?? ""}`.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter((w) => w.length > 2)),
    links: new Set(),
  };
  return pickRelated(current, articles, countBodyInbound(articles)).map((a) => ({ slug: a.slug, title: a.title, category: a.category }));
}

// ---------- Save article ----------
export function saveArticle(topic, articleData) {
  mkdirSync(BLOG_DIR, { recursive: true });

  const today = new Date().toISOString().split("T")[0];
  const related = getRelatedArticles(topic, articleData.title);

  const html = articleTemplate({
    slug: topic.slug,
    title: articleData.title,
    metaDescription: articleData.metaDescription,
    content: articleData.content,
    keyword: topic.keyword,
    category: topic.category,
    categoryLabel: CATEGORY_LABELS[topic.category] || topic.category,
    categoryColor: CATEGORY_COLORS[topic.category] || "#2A3C2E",
    date: today,
    related,
    categoryLabels: CATEGORY_LABELS,
    market: topic.market ?? "ar",
    audience: topic.audience === "proveedor" ? "proveedor" : "restaurante",
  });

  const filePath = resolve(BLOG_DIR, `${topic.slug}.html`);
  writeFileSync(filePath, html, "utf-8");
  console.log(`  Saved: ${filePath}`);
}

// ---------- Temas sin fuentes ----------
export const NO_FACTS = "ningún dato con 2+ fuentes comprobadas";
const MAX_FALLBACK_TOPICS = 2;
const FAILED_PATH = resolve(dirname(fileURLToPath(import.meta.url)), "failed-topics.json");
const SKIP_DAYS = 14;

export function loadFailed() {
  if (!existsSync(FAILED_PATH)) return {};
  const all = JSON.parse(readFileSync(FAILED_PATH, "utf-8"));
  const cutoff = Date.now() - SKIP_DAYS * 86400000;
  return Object.fromEntries(Object.entries(all).filter(([, d]) => new Date(d).getTime() > cutoff));
}

export function markFailed(slug) {
  const all = loadFailed();
  all[slug] = new Date().toISOString();
  writeFileSync(FAILED_PATH, JSON.stringify(all, null, 2));
}

// Elige los temas del día: el pedido por --slug, o los no escritos alternando país (con 2 de repuesto)
export function pickTopics({ count = 1, slug = null } = {}) {
  if (slug) {
    const topic = topics.find((t) => t.slug === slug);
    if (!topic) {
      console.error(`Topic with slug "${slug}" not found in topics.mjs`);
      process.exit(1);
    }
    return [topic];
  }
  const existing = getExistingArticles();
  // Pick next unwritten topics (los que fallaron por falta de fuentes se saltean 14 días)
  const failed = loadFailed();
  // Desde 24/12/2026 solo Argentina (España frenada hasta tener clientes acá) y primero
  // los temas marcados priority (lado proveedor e intención de compra).
  const unwritten = topics
    .filter((t) => !existing.has(t.slug) && !failed[t.slug] && (t.market ?? "ar") === "ar")
    .sort((a, b) => (b.priority ? 1 : 0) - (a.priority ? 1 : 0));
  if (unwritten.length === 0) {
    console.log("All topics already generated!");
    process.exit(0);
  }
  // Desde 7/11/2026 se alterna España y Argentina por día (par = España)
  const dayNumber = Math.floor(Date.now() / 86400000);
  const preferred = dayNumber % 2 === 0 ? "es" : "ar";
  const marketOf = (t) => t.market ?? "ar";
  return [
    ...unwritten.filter((t) => marketOf(t) === preferred),
    ...unwritten.filter((t) => marketOf(t) !== preferred),
  ].slice(0, count + MAX_FALLBACK_TOPICS);
}

// ---------- Main ----------
async function main() {
  loadEnv();

  if (!process.env.OPENAI_API_KEY) {
    console.error("ERROR: OPENAI_API_KEY not found in api/.env");
    process.exit(1);
  }

  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const { count, slug } = parseArgs();
  const toGenerate = pickTopics({ count, slug });

  console.log(`\nGenerating ${toGenerate.length} article(s)...\n`);

  let generated = 0;
  for (const topic of toGenerate) {
    if (generated >= count) break;
    console.log(`[${toGenerate.indexOf(topic) + 1}/${toGenerate.length}] ${topic.title}`);
    // Un timeout de OpenAI (31/10) dejaba el día sin nota: reintentar la nota entera.
    // Sin datos con 2 fuentes no tiene sentido reintentar: se pasa al tema siguiente.
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const articleData = await generateArticle(openai, topic);
        saveArticle(topic, articleData);
        generated++;
        console.log("  Done!\n");
        break;
      } catch (err) {
        console.error(`  ERROR generating "${topic.slug}" (intento ${attempt}/2):`, err.message);
        if (/credit|quota|429/i.test(err.message)) {
          console.error("Sin crédito de OpenAI: se corta la corrida.");
          process.exit(1);
        }
        if (err.message.startsWith(NO_FACTS)) {
          markFailed(topic.slug);
          console.log("  Sin fuentes suficientes: se saltea 14 días y se prueba el tema siguiente.\n");
          break;
        }
        if (attempt === 2) console.log("  Skipping...\n");
      }
    }
  }

  // Sin notas nuevas no se toca índice ni sitemap: evita commits vacíos en main
  if (generated === 0) {
    console.error("No se generó ninguna nota.");
    process.exit(1);
  }

  // Rebuild index and sitemap
  console.log("Rebuilding blog index...");
  buildIndex();

  console.log("Updating sitemap...");
  updateSitemap();

  console.log("\nAll done!");
}

// Solo corre si se ejecuta directo (generate-claude.mjs importa sus funciones)
if (process.argv[1] && resolve(process.argv[1]) === __filename) main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
