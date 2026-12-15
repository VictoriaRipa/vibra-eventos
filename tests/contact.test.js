const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validateInquiry, deliverInquiry } = require('../contact');

const inquiry = {
  name: 'Ana Pérez', email: 'ana@example.com', event: 'Lali',
  date: '18/12/2026', venue: 'Movistar Arena', sector: 'Platea Baja 104',
  quantity: 2, message: '', website: '',
};

test('la consulta rechaza datos inválidos y campos extra', () => {
  assert.equal(validateInquiry({ ...inquiry, email:'no-es-correo' }), null);
  assert.equal(validateInquiry({ ...inquiry, quantity:31 }), null);
  assert.equal(validateInquiry({ ...inquiry, event:'Lali\nOtro asunto' }), null);
  assert.equal(validateInquiry({ ...inquiry, admin:true }), null);
  assert.deepEqual(validateInquiry(inquiry), inquiry);
});

test('el destino queda del lado servidor y la entrega incluye la selección', async () => {
  let called = false;
  await deliverInquiry(inquiry, {
    destination:'private@example.com',
    apiKey:'test-key',
    fetch:async (url, options) => {
      called = true;
      assert.equal(url, 'https://api.resend.com/emails');
      assert.equal(options.headers.Authorization, 'Bearer test-key');
      const body = JSON.parse(options.body);
      assert.equal(body.to[0], 'private@example.com');
      assert.equal(body.reply_to, 'ana@example.com');
      assert.match(body.text, /Platea Baja 104/);
      assert.match(body.text, /Cantidad: 2/);
      return { ok:true, json:async () => ({ id:'email-123' }) };
    },
  });
  assert.equal(called, true);
});

test('el rechazo del proveedor no se informa como entrega exitosa', async () => {
  await assert.rejects(
    deliverInquiry(inquiry, { destination:'private@example.com', apiKey:'test-key', fetch:async () => ({ ok:true, json:async () => ({ error:'blocked' }) }) }),
    /rechazó/
  );
});
