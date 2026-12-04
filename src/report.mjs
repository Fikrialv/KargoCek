import { decisionOf } from './engine.mjs';
export const idr = (n) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);
const safe = (v) => (typeof v === 'number' ? String(v) : /^[=+\-@\t\r]/.test(String(v ?? '')) ? "'" + v : String(v ?? ''));
export const cell = (v) => '"' + safe(v).replace(/"/g, '""') + '"';
export function reportCsv(findings, reviews, state) {
  const rows = [['finding_id', 'shipment', 'service_code', 'status', 'fields', 'quoted_line_ids', 'invoice_line_ids', 'delta_actual_minus_quoted', 'review', 'evidence', 'report_state']];
  for (const f of findings) rows.push([f.id, f.shipment, f.code, f.status, f.fields.join('|'), f.quote.map((l) => l.line_id).join('|'), f.invoice.map((l) => l.line_id).join('|'), f.delta ?? 'tidak dapat dibandingkan', decisionOf(f, reviews), reviews?.[f.id]?.evidence ?? '', state]);
  return rows.map((r) => r.map(cell).join(',')).join('\n');
}
export function emailDraft(findings, reviews) {
  const open = findings.filter((f) => f.status !== 'matched' && decisionOf(f, reviews) !== 'accepted');
  if (!open.length) return 'Tidak ada temuan terbuka. Tidak perlu draft klarifikasi.';
  return 'Yth. Tim Billing,\n\nMohon klarifikasi atas temuan berikut sebelum tagihan diselesaikan:\n' + open.map((f) => `- ${f.id} (${f.status}${f.fields.length ? ': ' + f.fields.join(', ') : ''})` + (f.delta !== null ? `, selisih ${idr(f.delta)} (invoice − quotation)` : ', belum dapat dibandingkan')).join('\n') + '\n\nTerima kasih.\n(Draft untuk disalin; tidak dikirim otomatis.)';
}
