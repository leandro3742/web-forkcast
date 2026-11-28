// Recibe el formulario de /demo y lo manda por mail con Resend.
// Variables de entorno en Vercel: RESEND_API_KEY (obligatoria),
// DEMO_TO (opcional, por defecto leandro@forkcast.tech).

const TO = process.env.DEMO_TO || 'leandro@forkcast.tech';
const FROM = 'ForkCast <sales@sales.forkcast.tech>';
const TIPOS = ['Restaurante', 'Cadena o franquicia', 'Proveedor o distribuidora', 'Otro'];

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function clean(v, max) {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return {};
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Método no permitido' });
  }

  const body = await readBody(req);

  // Trampa para bots: campo oculto que una persona no completa.
  if (clean(body.empresa_web, 200)) return res.status(200).json({ ok: true });

  const data = {
    nombre: clean(body.nombre, 120),
    email: clean(body.email, 160),
    telefono: clean(body.telefono, 40),
    negocio: clean(body.negocio, 160),
    tipo: TIPOS.includes(body.tipo) ? body.tipo : '',
    ubicacion: clean(body.ubicacion, 120),
    mensaje: clean(body.mensaje, 2000),
  };

  const faltan = ['nombre', 'email', 'telefono', 'negocio', 'tipo'].filter((k) => !data[k]);
  if (faltan.length) return res.status(400).json({ error: 'Faltan datos', campos: faltan });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    return res.status(400).json({ error: 'El correo no es válido', campos: ['email'] });
  }

  const origen = {};
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'pagina']) {
    const v = clean(body[k], 300);
    if (v) origen[k] = v;
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error('[demo] falta RESEND_API_KEY');
    return res.status(500).json({ error: 'No pudimos enviar el pedido' });
  }

  const filas = [
    ['Nombre', data.nombre],
    ['Correo', data.email],
    ['Teléfono / WhatsApp', data.telefono],
    ['Negocio', data.negocio],
    ['Tipo', data.tipo],
    ['Ciudad / país', data.ubicacion || '—'],
    ['Mensaje', data.mensaje || '—'],
    ...Object.entries(origen),
  ];
  const html =
    '<h2 style="font-family:Georgia,serif;color:#2A3C2E">Pedido de demo</h2>' +
    '<table cellpadding="6" style="border-collapse:collapse;font:14px/1.5 Arial,sans-serif;color:#2A3C2E">' +
    filas.map(([k, v]) => `<tr><td style="font-weight:bold;vertical-align:top">${esc(k)}</td><td style="white-space:pre-wrap">${esc(v)}</td></tr>`).join('') +
    '</table>';

  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: FROM,
        to: [TO],
        reply_to: data.email,
        subject: `Pedido de demo: ${data.negocio} (${data.tipo})`,
        html,
      }),
    });
    if (!r.ok) {
      console.error('[demo] Resend respondió', r.status, await r.text());
      return res.status(502).json({ error: 'No pudimos enviar el pedido' });
    }
  } catch (err) {
    console.error('[demo] error al llamar a Resend', err);
    return res.status(502).json({ error: 'No pudimos enviar el pedido' });
  }

  return res.status(200).json({ ok: true });
};
