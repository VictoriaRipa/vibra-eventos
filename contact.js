const { z } = require('zod');

const inquirySchema = z.strictObject({
  name: z.string().trim().min(2).max(80).regex(/^[^\r\n]+$/),
  email: z.email().max(254),
  phone: z.string().trim().min(11).max(25).regex(/^\+[0-9 ()-]+$/).refine(value => {
    const digits = value.replace(/\D/g, '');
    return digits.length >= 11 && digits.length <= 15;
  }),
  event: z.string().trim().min(2).max(120).regex(/^[^\r\n]+$/),
  date: z.string().trim().min(2).max(80).regex(/^[^\r\n]+$/),
  venue: z.string().trim().max(120).regex(/^[^\r\n]*$/).default(''),
  sector: z.string().trim().max(120).regex(/^[^\r\n]*$/).default(''),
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
  const apiKey = options.apiKey || process.env.RESEND_API_KEY;
  const transport = options.fetch || fetch;
  if (!destination) throw new Error('CONTACT_EMAIL no configurado.');
  if (!apiKey) throw new Error('RESEND_API_KEY no configurado.');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await transport('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization:`Bearer ${apiKey}` },
      body: JSON.stringify({
        from: 'Vibra Tickets <onboarding@resend.dev>',
        to: [destination],
        reply_to: inquiry.email,
        subject: `Consulta Vibra · ${inquiry.event}`,
        text: [
          `Nombre: ${inquiry.name}`,
          `Correo: ${inquiry.email}`,
          `WhatsApp: ${inquiry.phone}`,
          `Abrir chat: https://wa.me/${inquiry.phone.replace(/\D/g, '')}`,
          `Evento: ${inquiry.event}`,
          `Fecha: ${inquiry.date}`,
          `Lugar: ${inquiry.venue || 'A confirmar'}`,
          `Sector: ${inquiry.sector || 'Sin preferencia'}`,
          `Cantidad: ${inquiry.quantity}`,
          `Mensaje: ${inquiry.message || 'Sin mensaje adicional'}`,
        ].join('\n'),
      }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`El proveedor respondió ${response.status}.`);
    const result = await response.json();
    if (typeof result.id !== 'string' || !result.id) throw new Error('El proveedor rechazó la consulta.');
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = { validateInquiry, deliverInquiry };
