#!/usr/bin/env node

import { readFileSync, writeFileSync, existsSync, readdirSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = resolve(__dirname, "../..");
// LANDING_DIR permite generar sobre otra copia del repo landing (ver daily-publish.sh)
// En el repo de la landing ROOT ya es la landing; en la copia vieja de la Mac (/Users/leandro/forkcast/scripts) es la carpeta padre.
const LANDING_DIR = process.env.LANDING_DIR ? resolve(process.env.LANDING_DIR) : existsSync(resolve(ROOT, "landing")) ? resolve(ROOT, "landing") : ROOT;
const BLOG_DIR = resolve(LANDING_DIR, "blog");
const SITEMAP_PATH = resolve(LANDING_DIR, "sitemap.xml");

export function updateSitemap() {
  const today = new Date().toISOString().split("T")[0];

  // Start with the main page
  let urls = [
    {
      loc: "https://www.forkcast.tech",
      lastmod: today,
      changefreq: "weekly",
      priority: "1.0",
    },
    // Páginas estáticas además de la home: si se agrega una página nueva a la
    // landing, sumarla acá o el sitemap la pierde en la próxima corrida del blog.
    {
      loc: "https://www.forkcast.tech/proveedores",
      lastmod: today,
      changefreq: "weekly",
      priority: "0.9",
    },
    {
      loc: "https://www.forkcast.tech/guia-gestion-proveedores",
      lastmod: today,
      changefreq: "monthly",
      priority: "0.9",
    },
    {
      loc: "https://www.forkcast.tech/recursos",
      lastmod: today,
      changefreq: "monthly",
      priority: "0.8",
    },
  ];

  // Cualquier otra página .html en la raíz de la landing entra sola (se sirve
  // sin extensión vía vercel.json). El 21/12 la lista fija de arriba borró del
  // sitemap las 6 páginas comerciales publicadas el 19/12.
  const EXCLUDE_ROOT = new Set(["index.html", "contacto.html", "404.html"]);
  const listed = new Set(urls.map((u) => u.loc));
  for (const file of readdirSync(LANDING_DIR).sort()) {
    if (!file.endsWith(".html") || EXCLUDE_ROOT.has(file)) continue;
    const loc = `https://www.forkcast.tech/${file.replace(/\.html$/, "")}`;
    if (listed.has(loc)) continue;
    urls.push({ loc, lastmod: today, changefreq: "monthly", priority: "0.9" });
    listed.add(loc);
  }

  // Collect blog article files
  const blogFiles = [];
  if (existsSync(BLOG_DIR)) {
    const files = readdirSync(BLOG_DIR);
    for (const file of files) {
      if (file.endsWith(".html") && file !== "index.html") {
        const slug = file.replace(".html", "");
        const filePath = resolve(BLOG_DIR, file);
        const html = readFileSync(filePath, "utf-8");

        // Extract date from article
        const dateMatch = html.match(/<time\s+datetime="([^"]+)"/);
        const date = dateMatch ? dateMatch[1] : today;

        blogFiles.push({ slug, date });
      }
    }
  }

  // Add blog index if there are articles
  if (blogFiles.length > 0) {
    urls.push({
      loc: "https://www.forkcast.tech/blog/",
      lastmod: today,
      changefreq: "daily",
      priority: "0.8",
    });
  }

  // Add each blog article
  blogFiles.sort((a, b) => a.slug.localeCompare(b.slug));
  for (const { slug, date } of blogFiles) {
    urls.push({
      loc: `https://www.forkcast.tech/blog/${slug}.html`,
      lastmod: date,
      changefreq: "monthly",
      priority: "0.6",
    });
  }

  // Build XML
  const xmlUrls = urls
    .map(
      (u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${u.lastmod}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
    )
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${xmlUrls}
</urlset>
`;

  writeFileSync(SITEMAP_PATH, xml, "utf-8");
  console.log(`  Sitemap updated: ${SITEMAP_PATH} (${urls.length} URLs)`);
}

// Run standalone
if (process.argv[1] && resolve(process.argv[1]) === __filename) {
  updateSitemap();
}
