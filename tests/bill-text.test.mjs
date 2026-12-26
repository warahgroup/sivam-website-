// node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { amountInWords, describe, describeNote, NOTES, parseBill, parsePrice, sectionTotal, splitItem } from '../src/admin/bill-text.js';

test('prices are read exactly as given', () => {
  for (const [raw, want] of [['30k', '30,000'], ['2.5k', '2,500'], ['8-9k', '8,000 – 9,000'], ['30k to 45k', '30,000 – 45,000'], ['1.5 lakh', '1,50,000'], ['Rs. 1,49,400/-', '1,49,400'], ['free', 'FREE'], ['discuss later', 'To Be Discussed'], ['as required', 'As Per Requirement'], ['sofa', null], ['', null]])
    assert.equal(parsePrice(raw), want, raw);
});

test('items split into words and amount without mistaking sizes or counts for prices', () => {
  for (const [raw, text, amount] of [
    ['entrance arch 5 layer - 30k', 'entrance arch 5 layer', '30,000'], ['name board free', 'name board', 'FREE'], ['manavarai-50k', 'manavarai', '50,000'],
    ['fog entry - 8-9k', 'fog entry', '8,000 – 9,000'], ['selfie stand 4000', 'selfie stand', '4,000'], ['red carpet 22 nos', 'red carpet 22 nos', ''], ['stage 20x8', 'stage 20x8', ''], ['stage 20-30 ft - 5k', 'stage 20-30 ft', '5,000']])
    assert.deepEqual([splitItem(raw).text, splitItem(raw).amount], [text, amount], raw);
  assert.equal(splitItem('ice cream 1000 servings @ 12').amount, '12,000');
});

test('the example note becomes a full quotation', () => {
  const b = parseBill(`new bill\n\nto: customer name\n\n1. stage decoration original flower artificial flower sofa mat lighting - 60k\n2. manavarai next day - 50k\n3. entrance arch 5 layer - 30k\n4. name board - free\n5. transport - 10k\n\nnote: price negotiable based on final design`);
  assert.equal(b.to, 'customer name'); assert.equal(b.type, 'quotation');
  assert.equal(b.sections.length, 1);
  assert.deepEqual(b.sections[0].items.map(i => i.amount), ['60,000', '50,000', '30,000', 'FREE', '10,000']);
  assert.match(b.sections[0].items[0].text, /^Stage Decoration – .*sofa, mat arrangement, lighting, and a combination of original and artificial flowers/);
  assert.match(b.sections[0].items[1].text, /^Next-Day Manavarai \(மணவறை\) Decoration – /);
  assert.equal(sectionTotal(b.sections[0].items).text, '₹1,50,000');
  assert.deepEqual(b.notes.map(n => n.text), [NOTES.negotiable]);
});

test('packages stay separate and optional services stay out of the total', () => {
  const b = parseBill('to: X\nOption 1 - N design\n1. stage decoration - 60k\nOption 2 - AI design\n1. stage decoration - 80k\n2. fog entry - 8k optional');
  assert.deepEqual(b.sections.map(s => [s.title, s.optional, s.items.length]), [['Option 1 - N Design', false, 1], ['Option 2 - AI Design', false, 1], ['Optional Services', true, 1]]);
});

test('missing prices are never invented', () => {
  const { sections: [s] } = parseBill('1. valamaram\n2. dj setup - 15k');
  assert.equal(s.items[0].amount, 'To Be Confirmed'); assert.equal(sectionTotal(s.items).complete, false);
});

test('words that are not understood are kept', () => {
  assert.match(describe('stage decoration with vinayagar idol 6 pillars'), /vinayagar idol 6 pillars/);
  assert.match(describe('welcome board 14 nos with light'), /14 nos/);
});

test('free transport is promised only when the note says so', () => {
  assert.equal(describeNote('transport free by us'), NOTES.transport);
  assert.equal(describeNote('transport not free'), 'Transport not free.');
});

test('amount in words uses lakh and crore', () => assert.equal(amountInWords(149400), 'Rupees One Lakh Forty Nine Thousand Four Hundred Only'));

test('a pasted table keeps its exact wording', () => {
  const b = parseBill('| Description | Amount (₹) |\n|---|---|\n| Round tables (10 tables × 600) | 6,000 |\n| Name board | FREE |\n| **TOTAL** | 6,000 |');
  assert.deepEqual(b.sections[0].items, [{ text: 'Round tables (10 tables × 600)', amount: '6,000' }, { text: 'Name board', amount: 'FREE' }]);
  assert.equal(b.serial, false); assert.equal(b.statedTotal, 6000);
  const n = parseBill('| S. No. | Particulars | Amount |\n|---|---|---:|\n| 1 | DJ setup | 15,000 |\n| | **TOTAL AMOUNT** | **₹15,000** |');
  assert.deepEqual([n.serial, n.sections[0].items, n.statedTotal], [true, [{ text: 'DJ setup', amount: '15,000' }], 15000]);
});

test('Tamil names are spelled right, with Tamil in brackets', () => {
  assert.match(describe('nagaswaram medium'), /^Nadaswaram \(நாதஸ்வரம்\) – /); assert.match(describe('chendai melam 12 members'), /^Chenda Melam \(செண்டை மேளம்\) – /);
});
