#!/usr/bin/env node
// Lector de páginas para el agente del blog: imprime el texto real de una URL.
// Uso: node pagetext.mjs <url> [palabra1 palabra2 ...]
// Con palabras, imprime solo las líneas que contienen alguna (y sus vecinas).
import { readableText } from "./sources.mjs";

const [url, ...words] = process.argv.slice(2);
if (!url) {
  console.error("Uso: node pagetext.mjs <url> [palabras]");
  process.exit(1);
}
try {
  const text = await readableText(url);
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  let out = lines;
  if (words.length) {
    const keys = words.map((w) => w.toLowerCase());
    const keep = new Set();
    lines.forEach((l, i) => {
      if (keys.some((k) => l.toLowerCase().includes(k))) [i - 1, i, i + 1].forEach((j) => j >= 0 && j < lines.length && keep.add(j));
    });
    out = [...keep].sort((a, b) => a - b).map((i) => lines[i]);
  }
  const joined = out.join("\n");
  console.log(joined.length > 60000 ? joined.slice(0, 60000) + "\n[... recortado: usa palabras clave para filtrar]" : joined || "(sin coincidencias)");
} catch (e) {
  console.log(`NO SE PUDO LEER: ${e.message}`);
}
