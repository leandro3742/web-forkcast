/**
 * Generates the full HTML page for a blog article.
 */
export function articleTemplate({
  slug,
  title,
  metaDescription,
  content,
  keyword,
  category,
  categoryLabel,
  categoryColor,
  date,
  related,
  categoryLabels,
  market = "ar",
  audience = "restaurante",
}) {
  const readingTime = Math.max(3, Math.ceil(content.replace(/<[^>]+>/g, "").split(/\s+/).length / 200));
  const formattedDate = formatDate(date);
  const copy = COPY[market];
  const whatsappLink = whatsappFor(market);
  const registerLink = (medium) => registerFor(slug, medium);

  // Caja a mitad de nota: el generador deja <!--MID_CTA--> entre secciones
  content = content.replace("<!--MID_CTA-->", midCtaHtml({ slug, market, audience }));

  const relatedHtml = related.length > 0
    ? `
    <section class="mt-16 pt-12 border-t border-gray-200">
      <h2 class="text-2xl font-bold text-brand-dark mb-8">${copy.related}</h2>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
        ${related
          .map(
            (r) => `
        <a href="/blog/${r.slug}.html" class="group block rounded-2xl border border-gray-200 overflow-hidden hover:border-brand-green hover:shadow-lg transition-all">
          <div class="h-32 flex items-center justify-center text-white text-sm font-semibold" style="background-color: ${categoryLabels[r.category] ? getCategoryColor(r.category) : "#2A3C2E"}">${categoryLabels[r.category] || r.category}</div>
          <div class="p-5">
            <h3 class="text-base font-semibold text-brand-dark group-hover:text-brand-green transition-colors leading-snug">${escapeHtml(r.title)}</h3>
          </div>
        </a>`
          )
          .join("\n")}
      </div>
    </section>`
    : "";

  return `<!DOCTYPE html>
<html lang="${copy.lang}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title.length <= 49 ? `${title} | ForkCast` : title)}</title>
  <meta name="description" content="${escapeAttr(metaDescription)}">
  <meta name="keywords" content="${escapeAttr(keyword)}, restaurante, gastronomia, gestion, ForkCast">
  <meta name="author" content="ForkCast">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="https://www.forkcast.tech/blog/${slug}.html">

  <!-- Open Graph -->
  <meta property="og:type" content="article">
  <meta property="og:url" content="https://www.forkcast.tech/blog/${slug}.html">
  <meta property="og:title" content="${escapeAttr(title)}">
  <meta property="og:description" content="${escapeAttr(metaDescription)}">
  <meta property="og:image" content="https://www.forkcast.tech/forkcast-logo.png">
  <meta property="og:locale" content="${copy.locale}">
  <meta property="og:site_name" content="ForkCast">
  <meta property="article:published_time" content="${date}">

  <!-- Twitter -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeAttr(title)}">
  <meta name="twitter:description" content="${escapeAttr(metaDescription)}">
  <meta name="twitter:image" content="https://www.forkcast.tech/forkcast-logo.png">

  <!-- Favicon -->
  <link rel="icon" type="image/png" href="../forkcast-logo.png">
  <link rel="apple-touch-icon" href="../forkcast-logo.png">

  <!-- Structured Data — BlogPosting -->
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "headline": ${JSON.stringify(title)},
    "description": ${JSON.stringify(metaDescription)},
    "datePublished": "${date}",
    "dateModified": "${date}",
    "author": {
      "@type": "Organization",
      "name": "ForkCast",
      "url": "https://www.forkcast.tech"
    },
    "publisher": {
      "@type": "Organization",
      "name": "ForkCast",
      "url": "https://www.forkcast.tech",
      "logo": {
        "@type": "ImageObject",
        "url": "https://www.forkcast.tech/forkcast-logo.png"
      }
    },
    "mainEntityOfPage": {
      "@type": "WebPage",
      "@id": "https://www.forkcast.tech/blog/${slug}.html"
    },
    "keywords": ${JSON.stringify(keyword)},
    "wordCount": ${content.replace(/<[^>]+>/g, "").split(/\s+/).length},
    "articleSection": ${JSON.stringify(categoryLabel)}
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
    .article-content h2 { font-size: 1.5rem; font-weight: 700; color: #2A3C2E; margin-top: 2rem; margin-bottom: 0.75rem; line-height: 1.3; }
    .article-content h3 { font-size: 1.25rem; font-weight: 600; color: #3D5A42; margin-top: 1.5rem; margin-bottom: 0.5rem; line-height: 1.4; }
    .article-content p { margin-bottom: 1rem; line-height: 1.75; color: #374151; }
    .article-content ul, .article-content ol { margin-bottom: 1rem; padding-left: 1.5rem; color: #374151; }
    .article-content ul { list-style-type: disc; }
    .article-content ol { list-style-type: decimal; }
    .article-content li { margin-bottom: 0.5rem; line-height: 1.6; }
    .article-content strong { color: #2A3C2E; }
    .article-content a { color: #4A8C5C; text-decoration: underline; }
    .article-content sup a { text-decoration: none; font-weight: 600; }
    .article-content ol.fuentes { font-size: 0.875rem; }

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
        <a href="/blog/" class="hover:text-brand-gold transition-colors">Blog</a>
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
        <a href="/blog/" class="block hover:text-brand-gold transition-colors">Blog</a>
        <a href="/#restaurantes" class="block hover:text-brand-gold transition-colors">Restaurantes</a>
        <a href="/#franquicias" class="block hover:text-brand-gold transition-colors">Franquicias</a>
        <a href="/#proveedores" class="block hover:text-brand-gold transition-colors">Proveedores</a>
        <a href="/#precios" class="block hover:text-brand-gold transition-colors">Precios</a>
        <a href="${whatsappLink}" target="_blank" rel="noopener" class="block bg-brand-gold text-brand-dark text-center px-4 py-2 rounded-lg hover:bg-brand-gold-light transition-colors font-semibold">Solicita una demo</a>
      </div>
    </div>
  </nav>

  <!-- Breadcrumb -->
  <div class="pt-20 bg-brand-light">
    <div class="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
      <nav class="text-sm text-gray-500" aria-label="Breadcrumb">
        <a href="/" class="hover:text-brand-green transition-colors">Inicio</a>
        <span class="mx-2">/</span>
        <a href="/blog/" class="hover:text-brand-green transition-colors">Blog</a>
        <span class="mx-2">/</span>
        <span class="text-brand-dark font-medium">${escapeHtml(categoryLabel)}</span>
      </nav>
    </div>
  </div>

  <!-- Article -->
  <main class="bg-brand-light pb-20">
    <article class="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
      <!-- Header -->
      <header class="pb-8 border-b border-gray-200 mb-8">
        <div class="flex items-center gap-3 mb-4">
          <span class="inline-block text-xs font-semibold uppercase tracking-wide px-3 py-1 rounded-full text-white" style="background-color: ${categoryColor}">${escapeHtml(categoryLabel)}</span>
          <span class="text-sm text-gray-400">${readingTime} min de lectura</span>
        </div>
        <h1 class="text-3xl sm:text-4xl font-extrabold text-brand-dark leading-tight">${escapeHtml(title)}</h1>
        <div class="mt-4 flex items-center gap-4 text-sm text-gray-500">
          <time datetime="${date}">${formattedDate}</time>
          <span>|</span>
          <span>Por ForkCast</span>
        </div>
      </header>

      <!-- Content -->
      <div class="article-content">
        ${content}
      </div>

      <!-- CTA Banner -->
      <div class="mt-12 rounded-2xl bg-brand-dark p-8 sm:p-10 text-center">
        <h2 class="text-2xl font-bold text-white mb-3">${copy.ctaTitle}</h2>
        <p class="text-gray-300 mb-6 max-w-lg mx-auto">${copy.ctaText}</p>
        <div class="flex flex-col sm:flex-row gap-4 justify-center">
          <a href="${registerLink("cta")}" class="inline-flex items-center justify-center px-8 py-3.5 bg-brand-gold text-brand-dark font-semibold rounded-xl hover:bg-brand-gold-light transition-colors">
            ${copy.signUp}
          </a>
          <a href="${whatsappLink}" target="_blank" rel="noopener" class="inline-flex items-center justify-center px-8 py-3.5 text-white font-semibold rounded-xl border border-gray-600 hover:border-brand-gold hover:text-brand-gold transition-colors">
            <svg class="mr-2 w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
            ${copy.whatsappCta}
          </a>
        </div>
      </div>

      <!-- Related articles -->
      ${relatedHtml}
    </article>
  </main>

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
    const menuBtn = document.getElementById('mobile-menu-btn');
    const mobileMenu = document.getElementById('mobile-menu');
    menuBtn.addEventListener('click', () => mobileMenu.classList.toggle('hidden'));
    mobileMenu.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => mobileMenu.classList.add('hidden'));
    });
  </script>
</body>
</html>`;
}

// ---------- Textos por mercado ----------
// Argentina en voseo; España con tú y vocabulario de hostelería
const COPY = {
  ar: {
    lang: "es-AR",
    locale: "es_AR",
    whatsappText: "Hola, vengo del blog y quiero saber más sobre ForkCast",
    whatsappCta: "Escribinos por WhatsApp",
    signUp: "Empezar gratis",
    related: "Más artículos",
    ctaTitle: "Ordená tus compras con ForkCast",
    ctaText: "Restaurantes: pedile a todos tus proveedores desde un solo lugar y compará precios, gratis. Distribuidoras: recibí pedidos ordenados por WhatsApp y web.",
    mid: {
      restaurante: {
        title: "¿Sabés cuánto te cuesta de verdad cada plato?",
        text: "ForkCast calcula el costo por plato y el CMV con los precios reales de tus compras, y te avisa cuando un proveedor sube un precio. Crear la cuenta es gratis.",
      },
      proveedor: {
        title: "Recibí los pedidos de tus clientes ordenados",
        text: "Con ForkCast tus clientes te piden por WhatsApp o web con su lista de precios, y vos ves pedidos, stock y entregas en un solo lugar.",
      },
    },
  },
  es: {
    lang: "es-ES",
    locale: "es_ES",
    whatsappText: "Hola, vengo del blog y quiero saber más sobre ForkCast",
    whatsappCta: "Escríbenos por WhatsApp",
    signUp: "Empezar gratis",
    related: "Más artículos",
    ctaTitle: "Ordena tus compras con ForkCast",
    ctaText: "Restaurantes: haz los pedidos a todos tus proveedores desde un solo sitio y compara precios, gratis. Distribuidores: recibe pedidos ordenados por WhatsApp y web.",
    mid: {
      restaurante: {
        title: "¿Sabes cuánto te cuesta de verdad cada plato?",
        text: "ForkCast calcula el coste por plato con los precios reales de tus compras y te avisa cuando un proveedor sube un precio. Crear la cuenta es gratis.",
      },
      proveedor: {
        title: "Recibe los pedidos de tus clientes ordenados",
        text: "Con ForkCast tus clientes de hostelería te piden por WhatsApp o web con su tarifa, y tú ves pedidos, stock y entregas en un solo sitio.",
      },
    },
  },
};

const whatsappFor = (market) => `https://wa.me/59898361013?text=${encodeURIComponent(COPY[market].whatsappText)}`;
const registerFor = (slug, medium) =>
  `https://app.forkcast.tech/register?utm_source=blog&amp;utm_medium=${medium}&amp;utm_campaign=${slug}`;

// Cierra .article-content, pone la caja y la reabre (los estilos de .article-content pisarían los de la caja).
// También la usa add-mid-cta.mjs para las notas ya publicadas.
export function midCtaHtml({ slug, market = "ar", audience = "restaurante" }) {
  const copy = COPY[market];
  const mid = copy.mid[audience] ?? copy.mid.restaurante;
  return `
      </div>
      <!-- Mid CTA -->
      <aside class="my-10 rounded-2xl border border-brand-gold/40 bg-white p-6 sm:p-8">
        <p class="text-lg font-bold text-brand-dark">${mid.title}</p>
        <p class="mt-2 text-sm text-gray-600">${mid.text}</p>
        <div class="mt-5 flex flex-col sm:flex-row gap-3">
          <a href="${registerFor(slug, "mid")}" class="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-brand-gold text-brand-dark text-sm font-semibold hover:bg-brand-gold-light transition-colors">${copy.signUp}</a>
          <a href="${whatsappFor(market)}" target="_blank" rel="noopener" class="inline-flex items-center justify-center px-6 py-3 rounded-xl border border-gray-300 text-brand-dark text-sm font-semibold hover:border-brand-gold transition-colors">${copy.whatsappCta}</a>
        </div>
      </aside>
      <div class="article-content">`;
}

// ---------- Helpers ----------
function escapeHtml(str) {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function escapeAttr(str) {
  return str.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function formatDate(dateStr) {
  const months = [
    "enero", "febrero", "marzo", "abril", "mayo", "junio",
    "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
  ];
  const [y, m, d] = dateStr.split("-").map(Number);
  return `${d} de ${months[m - 1]} de ${y}`;
}

function getCategoryColor(category) {
  const colors = {
    costos: "#C9A84C",
    compras: "#4A8C5C",
    recetas: "#E07A5F",
    franquicias: "#3D5A42",
    proveedores: "#5B8C8A",
    ia: "#7B68EE",
    gestion: "#2A3C2E",
  };
  return colors[category] || "#2A3C2E";
}
