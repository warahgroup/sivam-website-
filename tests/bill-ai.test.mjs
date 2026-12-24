import test from 'node:test';
import assert from 'node:assert/strict';
import { masker, rankModels, sameNumbers } from '../src/admin/bill-ai.js';

test('newest free text model comes first', () => {
  const m = n => ({ name: `models/${n}`, supportedGenerationMethods: ['generateContent'] });
  assert.deepEqual(rankModels(['gemini-3.1-pro', 'gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.8-flash', 'gemini-3-pro-image', 'gemini-3.1-flash-tts', 'gemma-3'].map(m)), ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-pro']);
});
test('customer details are masked and come back', () => {
  const { mask, unmask } = masker('Test Mahal');
  const t = mask('stage at test mahal, call 98765 43210 or a@b.com');
  assert.equal(t, 'stage at [P1], call [P3] or [P2]'); assert.equal(unmask(t), 'stage at test mahal, call 98765 43210 or a@b.com');
});
test('changed quantities are noticed', () => {
  assert.ok(sameNumbers('entrance arch 5 layer', 'Entrance Arch – Five-layer arch'));
  assert.ok(!sameNumbers('14 boards', 'Welcome boards')); assert.ok(!sameNumbers('sofa', '2 sofas'));
});
