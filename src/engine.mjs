import { REQUIRED } from './csv.mjs';
export const CATALOG = ['FRT', 'HND', 'TRK', 'SUR', 'DOC'];
const INT = /^\d+$/;
export function parseMapping(text) {
  const codes = new Map(), units = new Map();
  for (const raw of String(text ?? '').split('\n')) {
    const l = raw.trim(); if (!l || l.startsWith('#')) continue;
    const m = l.match(/^(unit:)?([^=]+)=(.+)$/); if (!m) continue;
    (m[1] ? units : codes).set(m[2].trim().toUpperCase(), m[3].trim().toUpperCase());
  }
  return { codes, units };
}
// Nilai asli (rawCode, rawUnit) dipertahankan; normalisasi hanya pada field code/unit.
export function normalize(rows, side, map) {
  const lines = [], errors = [];
  rows.forEach((r, idx) => {
    const n = idx + 2, bad = [];
    for (const k of REQUIRED) if (!String(r[k] ?? '').trim()) bad.push(k + ' kosong');
    for (const k of ['quantity', 'unit_rate']) { const v = String(r[k] ?? '').trim(); if (v && !INT.test(v)) bad.push(k + ' harus bilangan bulat >= 0'); }
    if (!bad.length && !Number.isSafeInteger(Number(r.quantity) * Number(r.unit_rate))) bad.push('nilai terlalu besar');
    if (bad.length) { errors.push(`${side} baris ${n}: ${bad.join('; ')}`); return; }
    const rawCode = r.service_code.trim(), up = rawCode.toUpperCase(), rawUnit = r.unit.trim(), uu = rawUnit.toUpperCase();
    const quantity = Number(r.quantity), unit_rate = Number(r.unit_rate);
    lines.push({ side, shipment_id: r.shipment_id.trim(), document_id: r.document_id.trim(), line_id: r.line_id.trim(), rawCode, code: map.codes.get(up) ?? up, rawUnit, unit: map.units.get(uu) ?? uu, quantity, unit_rate, currency: r.currency.trim().toUpperCase(), tax_basis: r.tax_basis.trim().toUpperCase(), charge: quantity * unit_rate });
  });
  return { lines, errors };
}
export function compare(Q, I) {
  const m = new Map();
  for (const l of [...Q, ...I]) { const k = l.shipment_id + '\u0000' + l.code; if (!m.has(k)) m.set(k, { ship: l.shipment_id, code: l.code, q: [], i: [] }); m.get(k)[l.side === 'quotation' ? 'q' : 'i'].push(l); }
  const out = [];
  for (const k of [...m.keys()].sort()) {
    const { ship, code, q, i } = m.get(k);
    const f = { id: `F-${ship}-${code}`, shipment: ship, code, quote: q, invoice: i, fields: [], delta: null, group: null, status: '' };
    const grp = (l) => `${l.currency}|${l.tax_basis}`;
    if (!CATALOG.includes(code)) f.status = 'unmapped';
    else if (q.length > 1 || i.length > 1) f.status = 'duplicate';
    else if (q.length === 1 && !i.length) { f.status = 'missing'; f.delta = -q[0].charge; f.group = grp(q[0]); }
    else if (!q.length && i.length === 1) { f.status = 'new'; f.delta = i[0].charge; f.group = grp(i[0]); }
    else {
      const a = q[0], b = i[0];
      if (a.currency !== b.currency) f.fields.push('currency');
      if (a.tax_basis !== b.tax_basis) f.fields.push('tax_basis');
      if (a.unit !== b.unit) f.fields.push('unit');
      if (f.fields.length) f.status = 'not_comparable';
      else {
        if (a.unit_rate !== b.unit_rate) f.fields.push('unit_rate');
        if (a.quantity !== b.quantity) f.fields.push('quantity');
        f.status = !f.fields.length ? 'matched' : f.fields.length === 2 ? 'rate_quantity_mismatch' : f.fields[0] === 'unit_rate' ? 'rate_mismatch' : 'quantity_mismatch';
        f.delta = b.charge - a.charge; f.group = grp(a);
      }
    }
    f.flag = f.status === 'matched' ? null : 'perlu klarifikasi';
    out.push(f);
  }
  return out;
}
export function decisionOf(f, reviews) {
  const r = reviews?.[f.id]; if (!r || !r.decision) return 'none';
  if (r.decision === 'accepted' && !String(r.evidence ?? '').trim()) return 'evidence_required';
  return r.decision;
}
export function summarize(findings, reviews) {
  const g = new Map(); let open = 0;
  for (const f of findings) {
    if (f.status !== 'matched' && decisionOf(f, reviews) !== 'accepted') open++;
    if (f.delta === null) continue;
    if (!g.has(f.group)) g.set(f.group, { group: f.group, quoted: 0, invoiced: 0, delta: 0, gross: 0, unresolved: 0 });
    const s = g.get(f.group), qc = f.quote[0]?.charge ?? 0, ic = f.invoice[0]?.charge ?? 0;
    s.quoted += qc; s.invoiced += ic; s.delta += f.delta;
    if (f.status !== 'matched') { s.gross += f.delta; if (decisionOf(f, reviews) !== 'accepted') s.unresolved += f.delta; }
  }
  return { groups: [...g.values()].sort((a, b) => a.group.localeCompare(b.group)), open, held: findings.filter((f) => f.delta === null).map((f) => f.id) };
}
