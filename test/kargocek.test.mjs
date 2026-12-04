import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv } from '../src/csv.mjs';
import { parseMapping, normalize, compare, summarize, decisionOf } from '../src/engine.mjs';
import { reportCsv, cell } from '../src/report.mjs';
import { QUOTE_CSV, INVOICE_CSV, MAPPING } from '../src/seed.mjs';
const H = 'shipment_id,document_id,line_id,service_code,quantity,unit,unit_rate,currency,tax_basis\n';
const run = (q, i, map = MAPPING) => { const m = parseMapping(map); const a = normalize(parseCsv(q).rows, 'quotation', m), b = normalize(parseCsv(i).rows, 'invoice', m); return { f: compare(a.lines, b.lines), errors: [...a.errors, ...b.errors] }; };
const row = (doc, id, code, qty, unit, rate, cur = 'IDR', tax = 'PRE_TAX') => `SHP-1,${doc},${id},${code},${qty},${unit},${rate},${cur},${tax}\n`;
// Known-answer dari seed PDF: quotation 8.000.000, invoice 9.200.000, surcharge 1.200.000.
test('seed: surcharge baru, perlu klarifikasi Rp1.200.000, total 8jt vs 9,2jt', () => {
  const { f } = run(QUOTE_CSV, INVOICE_CSV); const s = summarize(f, {});
  assert.equal(f.filter((x) => x.status === 'matched').length, 3);
  const sur = f.find((x) => x.code === 'SUR'); assert.equal(sur.status, 'new'); assert.equal(sur.delta, 1200000); assert.equal(sur.flag, 'perlu klarifikasi');
  assert.deepEqual([s.groups[0].quoted, s.groups[0].invoiced, s.groups[0].delta, s.groups[0].unresolved], [8000000, 9200000, 1200000, 1200000]);
});
test('accepted + bukti: gross tetap 1,2jt, unresolved 0', () => {
  const { f } = run(QUOTE_CSV, INVOICE_CSV); const s = summarize(f, { 'F-SHP-001-SUR': { decision: 'accepted', evidence: 'email vendor 3 Des' } });
  assert.equal(s.groups[0].gross, 1200000); assert.equal(s.groups[0].unresolved, 0); assert.equal(s.open, 0);
});
test('accepted tanpa bukti ditolak: tetap unresolved', () => {
  const { f } = run(QUOTE_CSV, INVOICE_CSV); const rv = { 'F-SHP-001-SUR': { decision: 'accepted', evidence: '  ' } };
  assert.equal(decisionOf(f.find((x) => x.code === 'SUR'), rv), 'evidence_required'); assert.equal(summarize(f, rv).groups[0].unresolved, 1200000);
});
test('rejected dan needs_clarification tetap unresolved', () => {
  const { f } = run(QUOTE_CSV, INVOICE_CSV);
  for (const d of ['rejected', 'needs_clarification']) assert.equal(summarize(f, { 'F-SHP-001-SUR': { decision: d, evidence: 'x' } }).groups[0].unresolved, 1200000);
});
test('exact match: delta 0', () => { const { f } = run(QUOTE_CSV, QUOTE_CSV.replaceAll('QT-001', 'INV-001')); const s = summarize(f, {}); assert.equal(s.groups[0].delta, 0); assert.ok(f.every((x) => x.status === 'matched')); });
test('invoice lebih murah: delta negatif (actual − quoted)', () => { const { f } = run(H + row('Q', 1, 'FRT', 1, 'SHIPMENT', 5000000), H + row('I', 1, 'FRT', 1, 'SHIPMENT', 4800000)); assert.equal(f[0].status, 'rate_mismatch'); assert.equal(f[0].delta, -200000); assert.deepEqual(f[0].fields, ['unit_rate']); });
test('quantity mismatch menunjukkan field', () => { const { f } = run(H + row('Q', 1, 'HND', 1, 'PALLET', 100000), H + row('I', 1, 'HND', 2, 'PALLET', 100000)); assert.equal(f[0].status, 'quantity_mismatch'); assert.equal(f[0].delta, 100000); });
test('rate dan quantity berbeda sekaligus', () => { const { f } = run(H + row('Q', 1, 'HND', 1, 'PALLET', 100000), H + row('I', 1, 'HND', 2, 'PALLET', 150000)); assert.equal(f[0].status, 'rate_quantity_mismatch'); assert.equal(f[0].delta, 200000); });
test('baris quotation tanpa invoice: missing, delta negatif', () => { const { f } = run(H + row('Q', 1, 'TRK', 1, 'SHIPMENT', 700000), H + row('I', 1, 'FRT', 1, 'SHIPMENT', 1)); const m = f.find((x) => x.code === 'TRK'); assert.equal(m.status, 'missing'); assert.equal(m.delta, -700000); });
test('duplikat invoice ditahan, tidak dihapus dan tidak dipasangkan', () => {
  const { f } = run(H + row('Q', 1, 'FRT', 1, 'SHIPMENT', 5000000), H + row('I', 1, 'FRT', 1, 'SHIPMENT', 5000000) + row('I', 2, 'FRT', 1, 'SHIPMENT', 5000000));
  assert.equal(f[0].status, 'duplicate'); assert.equal(f[0].invoice.length, 2); assert.equal(f[0].delta, null); assert.deepEqual(summarize(f, {}).held, [f[0].id]); assert.equal(summarize(f, {}).open, 1);
});
test('kode tidak dikenal: unmapped, ditahan', () => { const { f } = run(H + row('Q', 1, 'ZZZ', 1, 'SHIPMENT', 100), H + row('I', 1, 'ZZZ', 1, 'SHIPMENT', 100)); assert.equal(f[0].status, 'unmapped'); assert.equal(f[0].delta, null); });
test('mata uang berbeda: not_comparable, bukan 0 dan tidak masuk total', () => { const { f } = run(H + row('Q', 1, 'FRT', 1, 'SHIPMENT', 5000000), H + row('I', 1, 'FRT', 1, 'SHIPMENT', 300, 'USD')); const s = summarize(f, {}); assert.equal(f[0].status, 'not_comparable'); assert.equal(f[0].delta, null); assert.deepEqual(f[0].fields, ['currency']); assert.equal(s.groups.length, 0); });
test('tax basis dan unit berbeda: not_comparable', () => {
  assert.deepEqual(run(H + row('Q', 1, 'FRT', 1, 'SHIPMENT', 100), H + row('I', 1, 'FRT', 1, 'SHIPMENT', 100, 'IDR', 'POST_TAX')).f[0].fields, ['tax_basis']);
  assert.deepEqual(run(H + row('Q', 1, 'FRT', 1, 'SHIPMENT', 100), H + row('I', 1, 'FRT', 1, 'TEU', 100)).f[0].fields, ['unit']);
});
test('alias terkonfirmasi: FREIGHT -> FRT, nilai asli dipertahankan', () => { const { f } = run(H + row('Q', 1, 'FRT', 1, 'SHIPMENT', 100), H + row('I', 1, 'freight', 1, 'SHIPMENT', 100)); assert.equal(f[0].status, 'matched'); assert.equal(f[0].invoice[0].rawCode, 'freight'); });
test('tanpa alias: tidak dipasangkan otomatis', () => { const { f } = run(H + row('Q', 1, 'FRT', 1, 'SHIPMENT', 100), H + row('I', 1, 'FREIGHT', 1, 'SHIPMENT', 100), ''); assert.ok(f.some((x) => x.status === 'missing') && f.some((x) => x.status === 'unmapped')); });
test('CSV: koma dalam kutip dan kutip ganda', () => { const r = parseCsv(H + 'S,"D,1",1,FRT,1,SHIPMENT,5,IDR,PRE_TAX\n'); assert.equal(r.rows[0].document_id, 'D,1'); assert.equal(parseCsv('a,b\n"x""y",2').errors[0].includes('header kurang'), true); });
test('CSV: header kurang, kutip tak tertutup, kolom salah, terlalu besar', () => {
  assert.match(parseCsv('a,b\n1,2').errors[0], /header kurang/); assert.match(parseCsv(H + '"abc\n').errors[0], /kutip/); assert.match(parseCsv(H + 'a,b\n').errors[0], /jumlah kolom/); assert.match(parseCsv('x'.repeat(1_000_001)).errors[0], /terlalu besar/);
});
test('nilai kosong/negatif/desimal ditolak, bukan dianggap 0', () => {
  for (const bad of ['', '-5', '1.5', 'abc']) assert.ok(run(H + row('Q', 1, 'FRT', 1, 'SHIPMENT', 100), H + row('I', 1, 'FRT', 1, 'SHIPMENT', bad)).errors.length > 0, bad);
});
test('ekspor CSV formula-safe dan membawa status draft/final', () => {
  assert.equal(cell('=HYPERLINK("x")').startsWith('"\'='), true);
  const { f } = run(QUOTE_CSV, INVOICE_CSV); const c = reportCsv(f, { 'F-SHP-001-SUR': { decision: 'accepted', evidence: '=cmd' } }, 'DRAFT'); assert.match(c, /DRAFT/); assert.match(c, /"'=cmd"/);
});
test('proto pollution: header __proto__ ditolak', () => assert.match(parseCsv(H.trim() + ',__proto__\n1,2,3,4,5,6,7,8,9,10').errors[0], /tidak diizinkan/));
