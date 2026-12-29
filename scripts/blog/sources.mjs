// Datos con fuentes para las notas: regla del usuario (6/11/2026), todo dato publicado
// necesita al menos 2 fuentes confiables y distintas. El modelo propone datos con citas
// textuales; acá se descarga cada página y solo pasan los datos cuya cita aparece en
// 2 dominios distintos.

import { execFileSync } from "node:child_process";
import { existsSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// pdftotext de Homebrew en la Mac; en la nube el del PATH (paquete poppler-utils).
const PDFTOTEXT = existsSync("/opt/homebrew/bin/pdftotext") ? "/opt/homebrew/bin/pdftotext" : "pdftotext";

const RESEARCH_MODEL = "gpt-4.1";
const MIN_SOURCES = 2;

export const normalize = (s) =>
  s
    .replace(/\u00a0/g, " ")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/[^a-z0-9%$€.,]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const cleanUrl = (url) => {
  const u = new URL(url);
  u.searchParams.delete("utm_source");
  return u.toString();
};

// Dominio registrable aproximado: sede.agenciatributaria.gob.es → agenciatributaria.gob.es
export const siteOf = (url) => {
  const parts = new URL(url).hostname.replace(/^www\./, "").split(".");
  const tail = parts.slice(-2).join(".");
  return /^(gob|gov|com|org|net|edu)\.[a-z]{2}$/.test(tail) ? parts.slice(-3).join(".") : tail;
};

// Solo cuentan sitios confiables: el modelo a veces cita blogs de software de la
// competencia o Wikipedia aunque se le pida que no.
const TRUSTED_PATTERNS = [
  /\.gob\.(es|ar)$/, /\.gov(\.[a-z]{2})?$/, /\.edu(\.[a-z]{2})?$/, /(^|\.)europa\.eu$/,
  /(^|\.)boe\.es$/, /(^|\.)ine\.es$/, /(^|\.)(uba|unlp|unc|unr|uncu|utn)\.(edu\.)?ar$/,
  /(^|\.)(gencat\.cat|madrid\.org|juntadeandalucia\.es|comunidad\.madrid|gva\.es|navarra\.es|euskadi\.eus|xunta\.gal)$/,
  /(^|\.)(castillalamancha\.es|jcyl\.es|carm\.es|aragon\.es|asturias\.es|cantabria\.es|larioja\.org|caib\.es|gobiernodecanarias\.org|juntaex\.es)$/,
  /(^|\.)(fao|who|oecd|ilo|paho)\.org$/, /(^|\.)who\.int$/, /(^|\.)saij\.gob\.ar$/,
  /(^|\.)(saludcastillayleon\.es|murciasalud\.es|sanidad\.castillalamancha\.es|saludinforma\.es)$/,
];
const TRUSTED_SITES = new Set([
  // Asociaciones y cámaras del sector
  "hosteleriadeespana.es", "fehgra.org.ar", "hosteleriamadrid.com", "ocu.org", "camarco.org.ar",
  // OTEA = observatorio de Hostelería de España; Mercasa = empresa pública (SEPI) de distribución alimentaria
  "otea.es", "mercasa.es",
  // Medios reconocidos
  "elpais.com", "elmundo.es", "expansion.com", "lavanguardia.com", "abc.es", "rtve.es", "eleconomista.es",
  "cincodias.elpais.com", "20minutos.es", "europapress.es", "efe.com", "hosteltur.com",
  "elespanol.com", "elconfidencial.com", "larazon.es", "eldiario.es", "elperiodico.com", "lavozdegalicia.es",
  "clarin.com", "lanacion.com.ar", "infobae.com", "ambito.com", "cronista.com", "iprofesional.com",
  "perfil.com", "pagina12.com.ar", "telam.com.ar", "lavoz.com.ar", "lacapital.com.ar", "losandes.com.ar",
]);
export const isTrusted = (url) => {
  const host = new URL(url).hostname.replace(/^www\./, "");
  return TRUSTED_SITES.has(host) || TRUSTED_SITES.has(siteOf(url)) || TRUSTED_PATTERNS.some((re) => re.test(host));
};

// Entidades HTML (&iacute;, &#237;, &ntilde;...): sin decodificar, las citas con tildes no se encuentran
const NAMED = { nbsp: " ", amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", laquo: "«", raquo: "»", ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’", ndash: "–", mdash: "—", hellip: "…", iexcl: "¡", iquest: "¿", ordf: "ª", ordm: "º", deg: "°", sup2: "²", sup3: "³", euro: "€", middot: "·", uuml: "ü", Uuml: "Ü", ccedil: "ç", Ccedil: "Ç" };
export function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (m, e) => {
    if (e[0] === "#") {
      const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    if (NAMED[e]) return NAMED[e];
    const acc = e.match(/^([aeiouynAEIOUYN])(acute|tilde|grave|uml|circ)$/);
    if (acc) return (acc[1] + { acute: "\u0301", tilde: "\u0303", grave: "\u0300", uml: "\u0308", circ: "\u0302" }[acc[2]]).normalize("NFC");
    return m;
  });
}

// Texto legible de una página (HTML o PDF), sin normalizar: lo usa pagetext.mjs para que
// Claude lea exactamente lo mismo que después se comprueba
export async function readableText(url) {
  const res = await fetch(url, {
    redirect: "follow",
    signal: AbortSignal.timeout(20000),
    headers: { "user-agent": "Mozilla/5.0 (compatible; ForkCastBlog/1.0)", "accept-language": "es" },
  });
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  if (type.includes("pdf")) {
    const file = join(tmpdir(), `forkcast-read-${process.pid}.pdf`);
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    try {
      return execFileSync(PDFTOTEXT, ["-q", "-layout", file, "-"], { maxBuffer: 50 * 1024 * 1024 }).toString();
    } finally {
      rmSync(file, { force: true });
    }
  }
  if (!type.includes("html")) throw new Error(`tipo no soportado: ${type}`);
  return (await res.text())
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|tr|br|section|article)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .split("\n").map(decodeEntities).join("\n")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

const pageCache = new Map();
async function pageText(url) {
  if (pageCache.has(url)) return pageCache.get(url);
  let text = "";
  try {
    const res = await fetch(url, {
      redirect: "follow",
      signal: AbortSignal.timeout(20000),
      headers: { "user-agent": "Mozilla/5.0 (compatible; ForkCastBlog/1.0)", "accept-language": "es" },
    });
    const type = res.headers.get("content-type") ?? "";
    // Páginas que no cargan no se pueden comprobar: no cuentan como fuente
    if (res.ok && type.includes("html")) {
      text = normalize(decodeEntities((await res.text()).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ")));
    } else if (res.ok && type.includes("pdf")) {
      // Muchas fuentes oficiales son PDF (BOE, guías): se leen con pdftotext
      const file = join(tmpdir(), `forkcast-src-${process.pid}-${pageCache.size}.pdf`);
      writeFileSync(file, Buffer.from(await res.arrayBuffer()));
      try {
        text = normalize(execFileSync(PDFTOTEXT, ["-q", file, "-"], { maxBuffer: 50 * 1024 * 1024 }).toString());
      } finally {
        rmSync(file, { force: true });
      }
    }
  } catch {}
  pageCache.set(url, text);
  return text;
}

// La cita tiene que estar en la página: entera o, si el modelo la recortó, sus palabras con números
export async function quoteFound(url, quote) {
  const text = await pageText(url);
  const q = normalize(quote);
  if (!text || q.length < 15) return false;
  if (text.includes(q)) return true;
  const words = q.split(" ");
  for (let i = 0; i + 8 <= words.length; i++) {
    const chunk = words.slice(i, i + 8).join(" ");
    if (/\d/.test(chunk) && text.includes(chunk)) return true;
  }
  // Cita larga con alguna diferencia menor (comillas, un signo): alcanza con 12 palabras seguidas
  for (let i = 0; i + 12 <= words.length; i++) {
    if (text.includes(words.slice(i, i + 12).join(" "))) return true;
  }
  return false;
}

export function parseJson(text) {
  const match = text.match(/\{[\s\S]*\}/);
  try {
    return match ? JSON.parse(match[0]) : {};
  } catch {
    return {};
  }
}

const TRUSTED_HINT = `SOLO valen: organismos públicos (.gob.es, .gob.ar, boe.es, boletín oficial, comunidades autónomas, Unión Europea), universidades, cámaras o asociaciones del sector (Hostelería de España, FEHGRA) y diarios nacionales reconocidos. NO valen Wikipedia, blogs de empresas de software o proveedores, foros ni agregadores.
Copiá cada URL completa, tal cual la visitaste, sin acortarla.`;

// Búsqueda web; devuelve el JSON pedido y las URLs que la búsqueda visitó de verdad
async function webSearch(openai, input) {
  const response = await openai.responses.create({ model: RESEARCH_MODEL, tools: [{ type: "web_search" }], input });
  const visited = response.output
    .flatMap((o) => o.content ?? [])
    .flatMap((c) => c.annotations ?? [])
    .map((a) => a.url)
    .filter(Boolean)
    .map(cleanUrl);
  return { json: parseJson(response.output_text), visited };
}

// El modelo a veces acorta la URL con "…": se cambia por la visitada que empieza igual
function resolveUrl(raw, visited) {
  let url;
  try {
    url = cleanUrl(raw);
  } catch {
    return null;
  }
  const cut = url.search(/%E2%80%A6|…|\.\.\./);
  if (cut === -1) return url;
  return visited.find((v) => v.startsWith(url.slice(0, cut))) ?? null;
}

// Que la cita exista no alcanza: tiene que decir lo mismo que el dato (lugar, año, alcance)
async function quoteSupports(openai, claim, source) {
  const response = await openai.chat.completions.create({
    model: RESEARCH_MODEL,
    temperature: 0,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "user",
        content: `Afirmación: "${claim}"
Fuente: ${source.publisher} (${source.url})
Cita textual de esa página: "${source.quote}"

¿La cita, leída junto con qué página es (por ejemplo, el texto de una norma en el boletín oficial identifica a esa norma), respalda la afirmación? Revisá lugar, fechas, cifras, alcance y quién está obligado. Es false si la afirmación agrega una cifra, fecha, lugar u obligación que la cita no dice, o si la cita es de otro lugar o época.
Respondé SOLO con JSON: {"supports": true|false}`,
      },
    ],
  });
  return parseJson(response.choices[0].message.content).supports === true;
}

// Fuente candidata: sitio confiable, distinto de los ya usados, y con la cita textual en la página
async function checkSource(s, visited, seenSites) {
  const url = resolveUrl(s.url ?? "", visited);
  let verdict;
  if (!url) verdict = "URL incompleta";
  else if (seenSites.has(siteOf(url))) verdict = "sitio repetido";
  else if (!isTrusted(url)) verdict = "sitio no confiable";
  else if (!(await quoteFound(url, s.quote ?? ""))) verdict = (await pageText(url)) ? "cita no encontrada" : "página no legible";
  else verdict = "cita encontrada";
  if (process.env.DEBUG_SOURCES) console.log(`    [${verdict}] ${url ?? s.url}`);
  if (verdict !== "cita encontrada") return null;
  seenSites.add(siteOf(url));
  return { url, publisher: s.publisher || siteOf(url), quote: s.quote };
}

// Si las citas no dicen exactamente el dato, se reformula con lo que todas respaldan
async function narrowClaim(openai, claim, sources) {
  const response = await openai.chat.completions.create({
    model: RESEARCH_MODEL,
    temperature: 0,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "user",
        content: `Dato propuesto: "${claim}"
Citas textuales de fuentes distintas:
${sources.map((s, i) => `${i + 1}. "${s.quote}"`).join("\n")}

Escribí, en una oración en español, la afirmación más útil que respaldan TODAS estas citas a la vez, sin agregar nada que alguna no diga (lugar, fecha, cifra, alcance). Si no comparten un dato concreto, devolvé null.
Respondé SOLO con JSON: {"claim": "..." | null}`,
      },
    ],
  });
  return parseJson(response.choices[0].message.content).claim ?? null;
}

async function supportedBy(openai, claim, sources) {
  const kept = [];
  for (const s of sources) if (await quoteSupports(openai, claim, s)) kept.push(s);
  return kept;
}

export async function researchFacts(openai, { title, keyword, country, extra = "" }) {
  const { json, visited } = await webSearch(openai, `Buscá en la web datos verificables para un artículo sobre "${title}" (keyword: "${keyword}") dirigido a restaurantes y proveedores gastronómicos de ${country}.
${extra}
Quiero entre 6 y 10 datos útiles para el lector: normativa vigente, impuestos o alícuotas, registros obligatorios, definiciones oficiales, estadísticas del sector con fecha. Solo de ${country}, salvo definiciones generales.

Cada dato necesita al menos 2 fuentes confiables de sitios DISTINTOS. ${TRUSTED_HINT}
Preferí datos que estén en páginas oficiales.
Cada dato tiene que ser una afirmación corta que CADA cita diga por sí sola: no combines datos de fuentes distintas en una misma afirmación.
Para cada fuente copiá una cita TEXTUAL de la página (una oración, tal cual aparece) que respalde el dato.

Respondé SOLO con JSON:
{"facts":[{"claim":"el dato en una oración en español","sources":[{"url":"https://...","publisher":"nombre del sitio","quote":"cita textual"}]}]}`);

  const facts = json.facts ?? [];
  const verified = [];
  let secondSearches = 0;
  for (const fact of facts) {
    const candidates = [];
    const seenSites = new Set();
    for (const s of fact.sources ?? []) {
      const ok = await checkSource(s, visited, seenSites);
      if (ok) candidates.push(ok);
    }
    // Dato con una sola fuente encontrada: una búsqueda más para la segunda
    if (candidates.length === 1 && secondSearches < 4) {
      secondSearches++;
      const extraSearch = await webSearch(openai, `Buscá en la web una fuente confiable que respalde este dato, en un sitio distinto de ${[...seenSites].join(", ")}:
"${fact.claim}"
${TRUSTED_HINT}
Respondé SOLO con JSON: {"sources":[{"url":"https://...","publisher":"nombre del sitio","quote":"oración copiada textual de la página"}]}`);
      for (const s of extraSearch.json.sources ?? []) {
        const ok = await checkSource(s, extraSearch.visited, seenSites);
        if (ok) candidates.push(ok);
      }
    }
    if (candidates.length < MIN_SOURCES) continue;

    let claim = fact.claim;
    let kept = await supportedBy(openai, claim, candidates);
    if (kept.length < MIN_SOURCES) {
      claim = await narrowClaim(openai, fact.claim, candidates);
      kept = claim ? await supportedBy(openai, claim, candidates) : [];
      if (process.env.DEBUG_SOURCES) console.log(`    reformulado: ${claim} → ${kept.length} fuentes`);
    }
    if (kept.length >= MIN_SOURCES) {
      verified.push({ claim, sources: kept.map(({ url, publisher }) => ({ url, publisher })) });
    }
  }
  console.log(`  Fuentes: ${verified.length}/${facts.length} datos con ${MIN_SOURCES}+ fuentes comprobadas`);
  return verified.map((f, i) => ({ id: `F${i + 1}`, ...f }));
}

// Convierte [F1] en una nota al pie y arma la sección de fuentes con lo citado
export function renderSources(content, facts, heading) {
  const used = facts.filter((f) => content.includes(`[${f.id}]`));
  let html = content;
  used.forEach((f, i) => {
    html = html.replaceAll(`[${f.id}]`, `<sup><a href="#fuentes">${i + 1}</a></sup>`);
  });
  // Marcadores que no corresponden a un dato verificado no se publican
  html = html.replace(/\s?\[F\d+\]/g, "");
  if (used.length === 0) return { html, used };
  const list = used
    .map(
      (f) =>
        `<li>${f.claim} Fuentes: ${f.sources
          .map((s) => `<a href="${s.url}" target="_blank" rel="noopener nofollow">${s.publisher}</a>`)
          .join(", ")}.</li>`
    )
    .join("\n");
  html += `\n<h2 id="fuentes">${heading}</h2>\n<ol class="fuentes">\n${list}\n</ol>`;
  return { html, used };
}
