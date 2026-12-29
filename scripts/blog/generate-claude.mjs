#!/usr/bin/env node
// Genera la nota del día con Claude Code (suscripción, sin API de OpenAI).
// Claude busca y lee las fuentes y escribe la nota; este script comprueba en código
// cada cita (sitio confiable, 2 sitios distintos, cita textual en la página),
// borra lo que no se pudo comprobar, pide una auditoría aparte y recién ahí guarda.
//
// Uso: node generate-claude.mjs [--slug <slug>] [--count 1]
// Variables: LANDING_DIR (copia de la landing), BLOG_MODEL (default opus),
//            CLAUDE_BIN, DEBUG_SOURCES=1

import { spawnSync } from "child_process";
import { existsSync, mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join, dirname, resolve } from "path";
import { fileURLToPath } from "url";
import { writeFileSync } from "fs";
import { MARKETS, NO_FACTS, markFailed, parseArgs, pickTopics, saveArticle } from "./generate.mjs";
import { isTrusted, siteOf, quoteFound, parseJson, renderSources } from "./sources.mjs";
import { buildIndex } from "./build-index.mjs";
import { updateSitemap } from "./update-sitemap.mjs";

// En la Mac está instalado en ~/.local/bin; en la nube se usa el que esté en el PATH.
const CLAUDE_BIN = process.env.CLAUDE_BIN ?? (existsSync("/Users/leandro/.local/bin/claude") ? "/Users/leandro/.local/bin/claude" : "claude");
const MODEL = process.env.BLOG_MODEL ?? "opus";
const MIN_WORDS = 1500;
const MIN_SOURCES = 2;
const DEBUG = !!process.env.DEBUG_SOURCES;
// Lector propio: Claude lee el mismo texto que después se comprueba (WebFetch le pasa un resumen)
const PAGETEXT = resolve(dirname(fileURLToPath(import.meta.url)), "pagetext.mjs");
// process.execPath = el node que está corriendo este script (Mac: /opt/homebrew/bin/node; nube: otro).
const READ_CMD = `${process.execPath} ${PAGETEXT}`;

const countWords = (html) => html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;

// ---------- Claude Code sin interfaz ----------
// Corre en una carpeta vacía y sin settings: no carga CLAUDE.md, hooks ni MCP del proyecto
function claude(prompt, { tools = [], allowed = tools, maxTurns = 60, timeoutMin = 25 } = {}) {
  const cwd = mkdtempSync(join(tmpdir(), "forkcast-blog-"));
  try {
    const args = [
      "-p", prompt,
      "--model", MODEL,
      "--output-format", "json",
      "--no-session-persistence",
      "--strict-mcp-config",
      "--setting-sources", "",
      "--max-turns", String(maxTurns),
      "--tools", tools.join(","),
    ];
    if (allowed.length) args.push("--allowedTools", ...allowed);
    const res = spawnSync(CLAUDE_BIN, args, {
      cwd,
      encoding: "utf-8",
      maxBuffer: 64 * 1024 * 1024,
      timeout: timeoutMin * 60000,
      env: { ...process.env, ANTHROPIC_API_KEY: "" }, // siempre la suscripción, nunca una API key suelta
    });
    if (res.error) throw new Error(`claude: ${res.error.message}`);
    let out;
    try {
      out = JSON.parse(res.stdout);
    } catch {
      throw new Error(`claude devolvió algo que no es JSON: ${(res.stdout || res.stderr).slice(0, 300)}`);
    }
    if (out.is_error) throw new Error(`claude: ${String(out.result).slice(0, 300)}`);
    console.log(`    (claude ${MODEL}: ${out.num_turns} pasos, ${Math.round(out.duration_ms / 60000)} min)`);
    return out.result ?? "";
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

// ---------- Prompts ----------
const TRUSTED_TEXT = `Fuentes que valen (y SOLO estas): organismos públicos (.gob.es, .gob.ar, .gov, boe.es, ine.es, boletines oficiales, webs de comunidades autónomas, europa.eu, FAO/OMS/OCDE), universidades (.edu, uba.ar, unc.edu.ar...), asociaciones del sector (hosteleriadeespana.es, otea.es, fehgra.org.ar, hosteleriamadrid.com), Mercasa (mercasa.es), OCU y diarios nacionales reconocidos (elpais.com, elmundo.es, expansion.com, lavanguardia.com, abc.es, rtve.es, eleconomista.es, cincodias.elpais.com, 20minutos.es, europapress.es, hosteltur.com, clarin.com, lanacion.com.ar, infobae.com, ambito.com, cronista.com, iprofesional.com, lavoz.com.ar, lacapital.com.ar, losandes.com.ar).
NO valen: Wikipedia, blogs de empresas de software o de proveedores, foros, agregadores, PDFs de academias.`;

function writerPrompt(topic) {
  const market = topic.market ?? "ar";
  const m = MARKETS[market];
  const reader = m.readers[topic.audience === "proveedor" ? "proveedor" : "restaurante"];
  return `${m.system}

Tu tarea: escribir una nota de blog SEO para forkcast.tech.
Tema: "${topic.title}"
Keyword principal: "${topic.keyword}"
Lectores: ${reader}

PASO 1 — DATOS CON FUENTES (regla dura de la empresa: todo dato publicado tiene al menos 2 fuentes confiables y distintas)
- Busca con WebSearch entre 3 y 8 datos útiles para el tema (definiciones oficiales, normativa, cifras del sector). Nada de impuestos ni IVA.
- Cada dato necesita 2 fuentes de SITIOS DISTINTOS. ${TRUSTED_TEXT}
- Para leer cada fuente usa SOLO este comando en Bash (no hay otra forma de abrir páginas): ${READ_CMD} "<url>" palabra1 palabra2
  Imprime el texto real de la página; con palabras clave, solo las líneas que las contienen (úsalas para no leer páginas enteras). Sirve para HTML y PDF.
- Copia de esa salida una cita TEXTUAL (una frase entera, carácter por carácter, mínimo 15 caracteres) que diga el dato. Si la página no se puede leer ("NO SE PUDO LEER") o no lo dice exactamente, esa fuente no vale.
- El dato tiene que decir solo lo que dicen las dos citas. No combines datos ni los extiendas a otro lugar, actividad o persona.
- Si un dato no consigue 2 fuentes así, descártalo. Es mejor 1 dato bien comprobado que 5 dudosos.

PASO 2 — LA NOTA
- Entre 1800 y 2600 palabras, en HTML con SOLO estas tags: h2, h3, p, ul, ol, li, strong, em. Sin h1 (lo pone la plantilla) y sin markdown.
- Empieza con un párrafo <p> que responda directo a la búsqueda e incluya la keyword. Después 6 a 8 secciones <h2> que no se solapen, una sección de preguntas frecuentes (h2 + 3 a 5 preguntas en h3) y una última sección h2 que cuente de forma natural cómo ayuda ForkCast (2 párrafos, sin tono de venta).
- Pon exactamente una vez el comentario <!--MID_CTA--> entre dos secciones, cerca de la mitad de la nota.
- Cada vez que uses un dato del paso 1, pon su marcador al final de la oración, por ejemplo [F1]. Como mucho una vez por sección cada marcador.
${m.rules}
- Fuera de los datos del paso 1 NO afirmes ningún dato de la realidad: cifras, porcentajes, promedios del sector, leyes, normas, organismos, registros obligatorios, precios de mercado, estudios, empresas, ni frases como "la mayoría de los restaurantes" o "suele estar entre". Lo demás va como criterio, procedimiento o ejemplo.
- NUNCA inventes nombres de empresas, proveedores, marcas ni personas, ni como ejemplo: usa "Proveedor A", "Proveedor B".
- Cada ejemplo empieza con "Ejemplo ilustrativo:" y trae TODOS los números, completos y coherentes. Revisa cada cuenta. Nada de pasos como "consulta el precio" sin la cifra.
- Con merma: coste por kilo útil = precio por kilo / (1 - merma). Deja claro si la cantidad es en crudo o limpia.
- No hables de IVA ni impuestos, ni los metas en ejemplos. Nada de consejos contables ni legales.
- Si el tema es una ciudad o región, no afirmes nada sobre ese lugar que no esté en los datos con fuentes: da criterios para elegir y comparar.
- Nada de frases vacías ("en el mundo actual", "utiliza el cálculo adecuado") ni repetir la misma idea con otras palabras.
- Qué es ForkCast: ${m.pitch}
- NO digas que ForkCast es un POS, un ERP o una "solución integral", ni que maneja reservas, personal, contabilidad o el inventario del restaurante. No menciones ForkCast fuera de la sección final.
- Título: natural, como lo escribiría una persona, con tildes, máximo 60 caracteres, mayúscula solo al inicio y en nombres propios.
- Meta description: máximo 155 caracteres, que diga qué va a encontrar el lector.

RESPUESTA: devuelve SOLO un objeto JSON válido, sin texto antes ni después, con esta forma:
{"title": "...", "metaDescription": "...", "facts": [{"id": "F1", "claim": "el dato en una oración", "sources": [{"url": "URL completa tal cual la abriste", "publisher": "nombre del organismo o medio", "quote": "cita textual copiada de la página"}]}], "content": "<p>...</p>..."}`;
}

function auditPrompt(topic, content, facts) {
  const text = content.replace(/<!--MID_CTA-->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  return `Eres un verificador de datos estricto. No uses herramientas. Este es el texto de una nota de blog para ${MARKETS[topic.market ?? "ar"].country}:
"""${text}"""

Datos comprobados con fuentes (los únicos datos de la realidad permitidos):
${facts.length ? facts.map((f) => `[${f.id}] ${f.claim}`).join("\n") : "(ninguno)"}

Busca oraciones problemáticas:
- afirmaciones comprobables que no salen de esa lista: cifras o porcentajes de la realidad, rangos típicos del sector, promedios, leyes, normas, organismos, registros obligatorios, precios de mercado, estudios, generalizaciones como "la mayoría" o "suele"
- nombres de empresas, proveedores, marcas o personas
- cualquier mención de IVA o impuestos
- porcentajes de merma o rendimiento presentados como dato real de un producto
- ejemplos sin la aclaración de ilustrativos, con cuentas mal hechas (rehaz cada cálculo) o con pasos sin cifras
- oraciones con un marcador [F#] que afirman algo distinto de lo que dice ese dato
- descripciones de ForkCast como POS, ERP, "solución integral", inventario, reservas, personal o contabilidad
NO son problema: opiniones, consejos, criterios, procedimientos, y ejemplos ilustrativos con cuentas correctas.

Para cada oración problemática propone un reemplazo que quite el problema y mantenga el consejo útil (o "" para borrarla si no queda nada concreto).
Devuelve SOLO JSON: {"fixes": [{"original": "oración copiada TAL CUAL del texto", "replacement": "oración nueva"}]}. Si no hay problemas: {"fixes": []}`;
}

// ---------- Comprobación en código ----------
async function verifyFacts(facts = []) {
  const ok = [];
  for (const f of facts) {
    if (!f?.id || !f?.claim || /\b(iva|impuest|tribut|al[ií]cuota)/i.test(f.claim)) continue;
    const sites = new Set();
    const good = [];
    for (const s of f.sources ?? []) {
      let verdict;
      try {
        new URL(s.url);
        if (!isTrusted(s.url)) verdict = "sitio no confiable";
        else if (sites.has(siteOf(s.url))) verdict = "sitio repetido";
        else if (!(await quoteFound(s.url, s.quote ?? ""))) verdict = "cita no encontrada";
        else verdict = "ok";
      } catch {
        verdict = "URL inválida";
      }
      if (DEBUG) console.log(`    [${f.id} ${verdict}] ${s.url}`);
      if (verdict === "ok") {
        sites.add(siteOf(s.url));
        good.push({ url: s.url, publisher: s.publisher || siteOf(s.url), quote: s.quote });
      }
    }
    if (good.length >= MIN_SOURCES) ok.push({ id: f.id, claim: f.claim, sources: good });
    else console.log(`    ${f.id} descartado (${good.length} fuente comprobada): ${f.claim.slice(0, 90)}`);
  }
  return ok;
}

// Saca las oraciones que usan un dato que no pasó la comprobación
function dropUnverified(content, allIds, verifiedIds) {
  let html = content;
  for (const id of allIds) {
    if (verifiedIds.has(id)) continue;
    const marker = `\\[${id}\\]`;
    html = html.replace(new RegExp(`[^.!?<>]*${marker}[^.!?<>]*[.!?]?`, "g"), "");
  }
  return html.replace(/<(p|li)>\s*<\/\1>/g, "");
}

function applyFixes(content, fixes) {
  let html = content;
  let applied = 0;
  for (const fx of fixes) {
    const original = (fx.original ?? "").replace(/\s+/g, " ").trim();
    if (!original) continue;
    // La oración puede venir cortada por tags en el HTML
    const pattern = original
      .split(" ")
      .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("(?:\\s|<[^>]+>)+");
    const re = new RegExp(pattern);
    if (re.test(html)) {
      html = html.replace(re, fx.replacement ?? "");
      applied++;
    }
  }
  return { html: html.replace(/<(p|li)>\s*<\/\1>/g, ""), applied };
}

// ---------- Una nota ----------
async function generateArticle(topic) {
  const market = topic.market ?? "ar";
  console.log(`  Investigando y escribiendo con Claude (${MARKETS[market].country})...`);
  const raw = claude(writerPrompt(topic), {
    tools: ["WebSearch", "Bash"],
    allowed: ["WebSearch", `Bash(${READ_CMD}:*)`],
    maxTurns: 80,
  });
  if (DEBUG) writeFileSync(join(tmpdir(), `forkcast-draft-${topic.slug}.json`), raw);
  const draft = parseJson(raw);
  if (!draft.content || !draft.title) throw new Error("Claude no devolvió la nota en JSON");

  const facts = await verifyFacts(draft.facts);
  console.log(`  Fuentes: ${facts.length}/${(draft.facts ?? []).length} datos con 2+ fuentes comprobadas`);
  if (facts.length === 0) throw new Error(NO_FACTS);

  let content = dropUnverified(draft.content, (draft.facts ?? []).map((f) => f.id), new Set(facts.map((f) => f.id)));

  // Auditoría independiente (otra sesión de Claude, sin herramientas); hasta 3 rondas de arreglos
  for (let round = 1; ; round++) {
    const { fixes = [] } = parseJson(claude(auditPrompt(topic, content, facts), { maxTurns: 3, timeoutMin: 15 }));
    if (fixes.length === 0) break;
    console.log(`  ${fixes.length} oraciones a corregir (ronda ${round})`);
    // Si después de 3 rondas sigue marcando frases, se borran (sacar texto nunca agrega un dato sin fuente)
    const last = round > 3;
    const { html, applied } = applyFixes(content, last ? fixes.map((f) => ({ ...f, replacement: "" })) : fixes);
    if (applied < fixes.length) console.log(`    ${fixes.length - applied} no se encontraron en el HTML`);
    content = html;
    if (last) {
      if (applied < fixes.length) throw new Error(`no se pudieron borrar frases dudosas: ${fixes.map((f) => f.original).join(" | ").slice(0, 300)}`);
      console.log(`  ${applied} frases dudosas borradas`);
      break;
    }
  }

  if (!content.includes("<!--MID_CTA-->")) {
    const h2s = [...content.matchAll(/<h2[\s>]/g)].map((m) => m.index);
    if (h2s.length >= 3) {
      const at = h2s[Math.ceil(h2s.length / 2)];
      content = content.slice(0, at) + "<!--MID_CTA-->\n" + content.slice(at);
    }
  }

  const { html, used } = renderSources(content, facts, MARKETS[market].sourcesHeading);
  const words = countWords(html);
  console.log(`  ${words} palabras, ${used.length} datos citados`);
  if (words < MIN_WORDS) throw new Error(`salió con ${words} palabras (mínimo ${MIN_WORDS})`);
  if (used.length === 0) throw new Error("no citó ningún dato con fuentes");
  return { title: draft.title.slice(0, 70), metaDescription: (draft.metaDescription ?? "").slice(0, 160), content: html };
}

// ---------- Main ----------
async function main() {
  const { count, slug } = parseArgs();
  const toGenerate = pickTopics({ count, slug });
  console.log(`\nGenerando con Claude Code (${MODEL}): hasta ${count} nota(s), ${toGenerate.length} temas candidatos\n`);

  let generated = 0;
  for (const [i, topic] of toGenerate.entries()) {
    if (generated >= count) break;
    console.log(`[${i + 1}/${toGenerate.length}] ${topic.title}`);
    try {
      const article = await generateArticle(topic);
      saveArticle(topic, article);
      generated++;
      console.log("  Done!\n");
    } catch (err) {
      console.error(`  ERROR "${topic.slug}": ${err.message}`);
      // Límite de uso de la suscripción: no tiene sentido seguir hoy
      if (/usage limit|rate limit|limit reached|credit|quota/i.test(err.message)) {
        console.error("Límite de uso de Claude: se corta la corrida.");
        break;
      }
      if (err.message.startsWith(NO_FACTS)) {
        markFailed(topic.slug);
        console.log("  Sin fuentes suficientes: se saltea 14 días y se prueba el tema siguiente.\n");
      } else {
        console.log("  Se prueba el tema siguiente.\n");
      }
    }
  }

  if (generated === 0) {
    console.error("No se generó ninguna nota.");
    process.exit(1);
  }
  console.log("Rebuilding blog index...");
  buildIndex();
  console.log("Updating sitemap...");
  updateSitemap();
  console.log("\nAll done!");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
