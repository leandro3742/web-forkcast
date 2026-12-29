#!/usr/bin/env node
// Agrega la caja de registro a mitad de nota en las notas ya publicadas (las nuevas la traen del template).
// Uso: node add-mid-cta.mjs <carpeta blog del repo landing>

import { readdirSync, readFileSync, writeFileSync } from "fs";
import { resolve } from "path";
import topics from "./topics.mjs";
import { midCtaHtml } from "./template.mjs";

const blogDir = resolve(process.argv[2] ?? "");
const bySlug = new Map(topics.map((t) => [t.slug, t]));
let changed = 0;

for (const file of readdirSync(blogDir).filter((f) => f.endsWith(".html") && f !== "index.html")) {
  const path = resolve(blogDir, file);
  const html = readFileSync(path, "utf-8");
  if (html.includes("<!-- Mid CTA -->")) continue;

  const start = html.indexOf('<div class="article-content">');
  const end = html.indexOf("<!-- CTA Banner -->");
  if (start === -1 || end === -1) {
    console.log(`  sin article-content: ${file}`);
    continue;
  }
  const h2s = [...html.slice(start, end).matchAll(/<h2[\s>]/g)].map((m) => start + m.index);
  if (h2s.length < 3) {
    console.log(`  pocas secciones: ${file}`);
    continue;
  }
  const at = h2s[Math.ceil(h2s.length / 2)];
  const slug = file.replace(/\.html$/, "");
  const topic = bySlug.get(slug);
  const box = midCtaHtml({
    slug,
    market: topic?.market ?? "ar",
    audience: topic?.audience === "proveedor" ? "proveedor" : "restaurante",
  });
  writeFileSync(path, html.slice(0, at) + box + "\n" + html.slice(at), "utf-8");
  changed++;
}
console.log(`Caja agregada en ${changed} notas`);
