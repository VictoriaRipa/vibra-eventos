const { z } = require('zod');

const inquirySchema = z.strictObject({
  name: z.string().trim().min(2).max(80),
  email: z.email().max(254),
  event: z.string().trim().min(2).max(120),
  date: z.string().trim().min(2).max(80),
  venue: z.string().trim().max(120).default(''),
  sector: z.string().trim().max(120).default(''),
  quantity: z.number().int().min(1).max(30),
  message: z.string().trim().max(500).default(''),
  website: z.string().max(100).default(''),
});

function validateInquiry(input) {
  const parsed = inquirySchema.safeParse(input);
  if (!parsed.success) return null;
  return parsed.data;
}

async function deliverInquiry(inquiry, options = {}) {
  const destination = options.destination || process.env.CONTACT_EMAIL;
  const transport = options.fetch || fetch;
  if (!destination) throw new Error('CONTACT_EMAIL no configurado.');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await transport(`https://formsubmit.co/ajax/${encodeURIComponent(destination)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        _subject: `Consulta Vibra · ${inquiry.event}`,
        _template: 'table',
        _captcha: 'false',
        name: inquiry.name,
        email: inquiry.email,
        evento: inquiry.event,
        fecha: inquiry.date,
        lugar: inquiry.venue || 'A confirmar',
        sector: inquiry.sector || 'Sin preferencia',
        cantidad: inquiry.quantity,
        mensaje: inquiry.message || 'Sin mensaje adicional',
      }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`El proveedor respondió ${response.status}.`);
    const result = await response.json();
    if (result.success !== 'true' && result.success !== true) throw new Error('El proveedor rechazó la consulta.');
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = { validateInquiry, deliverInquiry };
