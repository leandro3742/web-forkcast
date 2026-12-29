#!/usr/bin/env node

import { readFileSync, writeFileSync, existsSync, readdirSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
import topics from "./topics.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = resolve(__dirname, "../..");
// LANDING_DIR permite generar sobre otra copia del repo landing (ver daily-publish.sh)
// En el repo de la landing ROOT ya es la landing; en la copia vieja de la Mac (/Users/leandro/forkcast/scripts) es la carpeta padre.
const LANDING_DIR = process.env.LANDING_DIR ? resolve(process.env.LANDING_DIR) : existsSync(resolve(ROOT, "landing")) ? resolve(ROOT, "landing") : ROOT;
const BLOG_DIR = resolve(LANDING_DIR, "blog");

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

function getArticleInfo(slug) {
  const filePath = resolve(BLOG_DIR, `${slug}.html`);
  if (!existsSync(filePath)) return null;

  const html = readFileSync(filePath, "utf-8");

  // Extract title from <h1>
  const titleMatch = html.match(/<h1[^>]*>([^<]+)<\/h1>/);
  const title = titleMatch ? titleMatch[1] : slug;

  // Extract meta description
  const descMatch = html.match(/<meta\s+name="description"\s+content="([^"]+)"/);
  const description = descMatch ? descMatch[1] : "";

  // Extract date from <time datetime="...">
  const dateMatch = html.match(/<time\s+datetime="([^"]+)"/);
  const date = dateMatch ? dateMatch[1] : new Date().toISOString().split("T")[0];

  // Estimate reading time from content
  const contentMatch = html.match(/<div class="article-content">([\s\S]*?)<\/div>\s*<!--/);
  const wordCount = contentMatch
    ? contentMatch[1].replace(/<[^>]+>/g, "").split(/\s+/).length
    : 500;
  const readingTime = Math.max(3, Math.ceil(wordCount / 200));

  return { slug, title, description, date, readingTime };
}

function formatDate(dateStr) {
  const months = [
    "enero", "febrero", "marzo", "abril", "mayo", "junio",
    "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
  ];
  const [y, m, d] = dateStr.split("-").map(Number);
  return `${d} de ${months[m - 1]} de ${y}`;
}

function escapeHtml(str) {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function buildIndex() {
  const whatsappLink = "https://wa.me/59898361013?text=Hola%2C%20quiero%20saber%20m%C3%A1s%20sobre%20ForkCast";

  // Collect all existing articles
  const articles = [];
  for (const topic of topics) {
    const info = getArticleInfo(topic.slug);
    if (info) {
      articles.push({ ...info, category: topic.category, keyword: topic.keyword });
    }
  }

  // Sort by date desc
  articles.sort((a, b) => b.date.localeCompare(a.date));

  if (articles.length === 0) {
    console.log("  No articles found, skipping index generation.");
    return;
  }

  // Get unique categories that have articles
  const activeCategories = [...new Set(articles.map((a) => a.category))];

  const categoryFilterHtml = activeCategories
    .map(
      (cat) =>
        `<button class="category-filter px-4 py-2 rounded-full text-sm font-medium border border-gray-300 hover:border-brand-green hover:text-brand-green transition-colors" data-category="${cat}">${CATEGORY_LABELS[cat] || cat}</button>`
    )
    .join("\n            ");

  const articleCardsHtml = articles
    .map(
      (a) => `
          <a href="/blog/${a.slug}.html" class="article-card group block rounded-2xl border border-gray-200 overflow-hidden hover:border-brand-green hover:shadow-lg transition-all bg-white" data-category="${a.category}">
            <div class="h-40 flex items-center justify-center text-white text-sm font-semibold tracking-wide uppercase" style="background-color: ${CATEGORY_COLORS[a.category] || "#2A3C2E"}">${CATEGORY_LABELS[a.category] || a.category}</div>
            <div class="p-6">
              <div class="flex items-center gap-3 mb-3">
                <span class="text-xs font-semibold uppercase tracking-wide px-2.5 py-0.5 rounded-full text-white" style="background-color: ${CATEGORY_COLORS[a.category] || "#2A3C2E"}">${CATEGORY_LABELS[a.category] || a.category}</span>
                <span class="text-xs text-gray-400">${a.readingTime} min</span>
              </div>
              <h2 class="text-lg font-bold text-brand-dark group-hover:text-brand-green transition-colors leading-snug mb-2">${escapeHtml(a.title)}</h2>
              <p class="text-sm text-gray-500 line-clamp-2 mb-3">${escapeHtml(a.description)}</p>
              <time class="text-xs text-gray-400" datetime="${a.date}">${formatDate(a.date)}</time>
            </div>
          </a>`
    )
    .join("\n");

  // Schema.org Blog
  const schemaArticles = articles.map((a) => ({
    "@type": "BlogPosting",
    headline: a.title,
    url: `https://www.forkcast.tech/blog/${a.slug}.html`,
    datePublished: a.date,
  }));

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Blog de compras, proveedores y costos para restaurantes | ForkCast</title>
  <meta name="description" content="Guías prácticas para restaurantes, bares y distribuidoras: cómo elegir proveedores, hacer pedidos, controlar entregas, costear platos y calcular el food cost. Argentina y España.">
  <meta name="keywords" content="blog gastronomia, food cost, CMV, CAC, gestion restaurantes, costos restaurante, proveedores gastronomicos">
  <meta name="author" content="ForkCast">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="https://www.forkcast.tech/blog/">

  <!-- Open Graph -->
  <meta property="og:type" content="website">
  <meta property="og:url" content="https://www.forkcast.tech/blog/">
  <meta property="og:title" content="Blog de compras, proveedores y costos para restaurantes | ForkCast">
  <meta property="og:description" content="Guías prácticas para restaurantes y distribuidoras: proveedores, pedidos, entregas, costo por plato y food cost.">
  <meta property="og:image" content="https://www.forkcast.tech/forkcast-logo.png">
  <meta property="og:locale" content="es_AR">
  <meta property="og:site_name" content="ForkCast">

  <!-- Favicon -->
  <link rel="icon" type="image/png" href="../forkcast-logo.png">
  <link rel="apple-touch-icon" href="../forkcast-logo.png">

  <!-- Structured Data — Blog -->
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "Blog",
    "name": "ForkCast Blog",
    "url": "https://www.forkcast.tech/blog/",
    "description": "Guías prácticas de compras, proveedores y costos para restaurantes",
    "publisher": {
      "@type": "Organization",
      "name": "ForkCast",
      "url": "https://www.forkcast.tech"
    },
    "blogPost": ${JSON.stringify(schemaArticles, null, 2)}
  }
  </script>

  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <script>
    tailwind.config = {
      theme: {
        extend: {
          fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
          colors: {
            brand: {
              dark: '#2A3C2E',
              darker: '#1E2E22',
              green: '#4A8C5C',
              gold: '#C9A84C',
              'gold-light': '#D4B85A',
              light: '#F5F5F0',
              circle: '#3D5A42',
            }
          }
        }
      }
    }
  </script>
  <style>
    .line-clamp-2 {
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .wpp-float {
      position: fixed; bottom: 24px; right: 24px; z-index: 100;
      width: 60px; height: 60px; border-radius: 50%; background: #25D366;
      display: flex; align-items: center; justify-content: center;
      box-shadow: 0 4px 20px rgba(37, 211, 102, 0.4);
      transition: transform 0.3s ease, box-shadow 0.3s ease;
    }
    .wpp-float:hover { transform: scale(1.1); box-shadow: 0 6px 28px rgba(37, 211, 102, 0.5); }
  </style>
  <!-- Google Analytics 4 (Consent Mode v2: sin cookies hasta que el visitante acepta) -->
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    var fcConsent = null;
    try { fcConsent = localStorage.getItem('fc_cookie_consent'); } catch (e) {}
    gtag('consent', 'default', {
      analytics_storage: fcConsent === 'granted' ? 'granted' : 'denied',
      ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied'
    });
    gtag('js', new Date());
    gtag('config', 'G-P26D808QF6');
    // Eventos de conversión: clic en registro, WhatsApp y email
    document.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('a[href]') : null;
      if (!a) return;
      var h = a.getAttribute('href') || '';
      if (h.indexOf('app.forkcast.tech/register') !== -1) gtag('event', 'sign_up_click', { link_url: h });
      else if (h.indexOf('wa.me/') !== -1) gtag('event', 'contact_whatsapp', { link_url: h });
      else if (h.indexOf('mailto:') === 0) gtag('event', 'contact_email', { link_url: h });
    });
    // Aviso de cookies: se muestra hasta que el visitante elige
    document.addEventListener('DOMContentLoaded', function () {
      if (fcConsent === 'granted' || fcConsent === 'denied') return;
      var bar = document.createElement('div');
      bar.setAttribute('role', 'dialog');
      bar.setAttribute('aria-label', 'Aviso de cookies');
      bar.style.cssText = 'position:fixed;left:16px;right:16px;bottom:16px;z-index:9999;max-width:560px;margin:0 auto;background:#2A3C2E;color:#F5F5F0;border-radius:16px;padding:16px 20px;box-shadow:0 10px 30px rgba(0,0,0,.25);font:14px/1.5 Inter,system-ui,sans-serif;display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between';
      bar.innerHTML = '<span style="flex:1 1 260px">Usamos cookies para medir cómo se usa el sitio. <a href="/legal/privacidad" style="color:#C9A84C;text-decoration:underline">Más información</a></span>' +
        '<span style="display:flex;gap:8px"><button type="button" data-fc="denied" style="background:transparent;color:#F5F5F0;border:1px solid #3D5A42;border-radius:10px;padding:8px 14px;font-weight:600;cursor:pointer">Rechazar</button>' +
        '<button type="button" data-fc="granted" style="background:#C9A84C;color:#2A3C2E;border:0;border-radius:10px;padding:8px 14px;font-weight:700;cursor:pointer">Aceptar</button></span>';
      bar.addEventListener('click', function (e) {
        var v = e.target.getAttribute && e.target.getAttribute('data-fc');
        if (!v) return;
        try { localStorage.setItem('fc_cookie_consent', v); } catch (err) {}
        gtag('consent', 'update', { analytics_storage: v });
        bar.remove();
      });
      document.body.appendChild(bar);
    });
  </script>
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-P26D808QF6"></script>
</head>
<body class="font-sans text-gray-800 bg-white antialiased">

  <!-- Nav -->
  <nav class="fixed top-0 left-0 right-0 bg-brand-dark/95 backdrop-blur-sm border-b border-brand-circle/30 z-50">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-16">
      <a href="/" class="text-xl font-bold text-white flex items-center gap-2">
        <img src="../forkcast-logo.png" alt="ForkCast" class="h-8 w-8 rounded">
        ForkCast
      </a>
      <div class="hidden md:flex items-center gap-8 text-sm font-medium text-gray-300">
        <a href="/blog/" class="text-brand-gold">Blog</a>
        <a href="/#restaurantes" class="hover:text-brand-gold transition-colors">Restaurantes</a>
        <a href="/#franquicias" class="hover:text-brand-gold transition-colors">Franquicias</a>
        <a href="/#proveedores" class="hover:text-brand-gold transition-colors">Proveedores</a>
        <a href="/#precios" class="hover:text-brand-gold transition-colors">Precios</a>
        <a href="${whatsappLink}" target="_blank" rel="noopener" class="bg-brand-gold text-brand-dark px-4 py-2 rounded-lg hover:bg-brand-gold-light transition-colors font-semibold">Solicita una demo</a>
      </div>
      <button id="mobile-menu-btn" class="md:hidden p-2 text-gray-300 hover:text-brand-gold" aria-label="Menu">
        <svg class="w-6 h-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
      </button>
    </div>
    <div id="mobile-menu" class="hidden md:hidden border-t border-brand-circle/30 bg-brand-dark">
      <div class="px-4 py-4 space-y-3 text-sm font-medium text-gray-300">
        <a href="/blog/" class="block text-brand-gold">Blog</a>
        <a href="/#restaurantes" class="block hover:text-brand-gold transition-colors">Restaurantes</a>
        <a href="/#franquicias" class="block hover:text-brand-gold transition-colors">Franquicias</a>
        <a href="/#proveedores" class="block hover:text-brand-gold transition-colors">Proveedores</a>
        <a href="/#precios" class="block hover:text-brand-gold transition-colors">Precios</a>
        <a href="${whatsappLink}" target="_blank" rel="noopener" class="block bg-brand-gold text-brand-dark text-center px-4 py-2 rounded-lg hover:bg-brand-gold-light transition-colors font-semibold">Solicita una demo</a>
      </div>
    </div>
  </nav>

  <!-- Hero -->
  <section class="pt-24 pb-12 sm:pt-28 sm:pb-16 bg-brand-dark">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
      <h1 class="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white leading-tight">Blog de compras y costos para restaurantes</h1>
      <p class="mt-4 text-lg text-gray-400 max-w-2xl mx-auto">Guías prácticas para comprarles mejor a tus proveedores, controlar lo que te entregan y saber cuánto te cuesta cada plato.</p>
      <p class="mt-4 text-sm text-gray-400">Para empezar: <a href="/guia-gestion-proveedores" class="text-brand-gold hover:text-brand-gold-light underline">guía de gestión de proveedores</a> · <a href="/recursos" class="text-brand-gold hover:text-brand-gold-light underline">planillas gratis en Excel</a></p>
    </div>
  </section>

  <!-- Filters + Articles -->
  <section class="py-12 sm:py-16 bg-brand-light">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <!-- Category Filters -->
      <div class="flex flex-wrap gap-3 mb-10">
        <button class="category-filter active px-4 py-2 rounded-full text-sm font-medium border border-brand-green bg-brand-green text-white transition-colors" data-category="all">Todos</button>
        ${categoryFilterHtml}
      </div>

      <!-- Articles Grid -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6" id="articles-grid">
        ${articleCardsHtml}
      </div>

      <div id="no-articles" class="hidden text-center py-12 text-gray-400">
        <p class="text-lg">No hay articulos en esta categoria todavia.</p>
      </div>
    </div>
  </section>

  <!-- CTA -->
  <section class="py-16 bg-brand-dark">
    <div class="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
      <h2 class="text-2xl sm:text-3xl font-bold text-white mb-4">Lleva tu restaurante al siguiente nivel</h2>
      <p class="text-gray-400 mb-8">Controla costos, gestiona proveedores y optimiza compras con inteligencia artificial.</p>
      <a href="${whatsappLink}" target="_blank" rel="noopener" class="inline-flex items-center justify-center px-8 py-3.5 bg-brand-gold text-brand-dark font-semibold rounded-xl hover:bg-brand-gold-light transition-colors shadow-lg shadow-brand-gold/20">
        Solicita una demo
      </a>
    </div>
  </section>

  <!-- WhatsApp floating button -->
  <a href="${whatsappLink}" target="_blank" rel="noopener" class="wpp-float" aria-label="Contactar por WhatsApp">
    <svg class="w-7 h-7 text-white" fill="currentColor" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
  </a>

  <!-- Footer -->
  <footer class="py-8 bg-brand-darker text-gray-500">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
      <p class="text-sm">&copy; 2026 ForkCast. Todos los derechos reservados.</p>
      <div class="flex gap-6 text-sm">
        <a href="/blog/" class="hover:text-brand-gold transition-colors">Blog</a>
        <a href="/#restaurantes" class="hover:text-brand-gold transition-colors">Restaurantes</a>
        <a href="/#franquicias" class="hover:text-brand-gold transition-colors">Franquicias</a>
        <a href="/#proveedores" class="hover:text-brand-gold transition-colors">Proveedores</a>
        <a href="/#contacto" class="hover:text-brand-gold transition-colors">Contacto</a>
      </div>
    </div>
  </footer>

  <script>
    // Mobile menu
    const menuBtn = document.getElementById('mobile-menu-btn');
    const mobileMenu = document.getElementById('mobile-menu');
    menuBtn.addEventListener('click', () => mobileMenu.classList.toggle('hidden'));
    mobileMenu.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => mobileMenu.classList.add('hidden'));
    });

    // Category filter
    const filterBtns = document.querySelectorAll('.category-filter');
    const cards = document.querySelectorAll('.article-card');
    const noArticles = document.getElementById('no-articles');

    filterBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const cat = btn.dataset.category;

        // Update active button styles
        filterBtns.forEach(b => {
          b.classList.remove('active', 'bg-brand-green', 'text-white', 'border-brand-green');
          b.classList.add('border-gray-300');
        });
        btn.classList.add('active', 'bg-brand-green', 'text-white', 'border-brand-green');
        btn.classList.remove('border-gray-300');

        // Filter cards
        let visible = 0;
        cards.forEach(card => {
          if (cat === 'all' || card.dataset.category === cat) {
            card.style.display = '';
            visible++;
          } else {
            card.style.display = 'none';
          }
        });

        noArticles.classList.toggle('hidden', visible > 0);
      });
    });
  </script>
</body>
</html>`;

  const indexPath = resolve(BLOG_DIR, "index.html");
  writeFileSync(indexPath, html, "utf-8");
  console.log(`  Blog index written: ${indexPath} (${articles.length} articles)`);
}

// Run standalone
if (process.argv[1] && resolve(process.argv[1]) === __filename) {
  buildIndex();
}
