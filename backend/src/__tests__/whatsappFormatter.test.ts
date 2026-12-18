import assert from 'node:assert/strict';
import test from 'node:test';
import { formatShortagesForWhatsApp } from '../utils/whatsappFormatter.js';

test('formatShortagesForWhatsApp ordena por urgencia e incluye cantidad y notas', () => {
  const fixedDate = new Date('2026-12-11T10:00:00Z');
  const text = formatShortagesForWhatsApp(
    [
      {
        productName: 'Harina 1kg',
        urgency: 'normal',
        suggestedQty: '1 fardo',
        note: 'Pedir al proveedor',
      },
      {
        productName: 'Leche entera 1L',
        brand: 'Pil',
        urgency: 'urgente',
        suggestedQty: '2 cajas',
      },
      {
        productName: 'Chinelas goma',
        urgency: 'alta',
        suggestedQty: '6 pares',
        note: 'talla 38/39',
      },
    ],
    { storeName: 'Abarrotes El Sol', date: fixedDate }
  );

  assert.match(text, /LISTA DE PEDIDO — Abarrotes El Sol/);
  assert.match(text, /Total: 3 productos/);

  const posUrgente = text.indexOf('🔴 URGENTE');
  const posAlta = text.indexOf('🟠 ALTA');
  const posNormal = text.indexOf('⚪ NORMAL');
  assert.ok(posUrgente !== -1 && posAlta !== -1 && posNormal !== -1);
  assert.ok(posUrgente < posAlta && posAlta < posNormal);

  assert.match(text, /Leche entera 1L \(Pil\) — Pedir: \*2 cajas\*/);
  assert.match(text, /talla 38\/39/);
});

test('formatShortagesForWhatsApp maneja lista vacía de forma limpia', () => {
  const text = formatShortagesForWhatsApp([], { storeName: 'Mi Tienda' });
  assert.match(text, /No hay productos pendientes por pedir\./);
});
