export const LIMITS = { bytes: 1_000_000, rows: 2000 };
export const REQUIRED = ['shipment_id', 'document_id', 'line_id', 'service_code', 'quantity', 'unit', 'unit_rate', 'currency', 'tax_basis'];
export function parseCsv(text, label = 'CSV') {
  const errors = [], rows = [];
  text = String(text ?? '');
  if (text.length > LIMITS.bytes) return { rows, errors: [`${label}: file terlalu besar (maks ${LIMITS.bytes} karakter)`] };
  const recs = []; let rec = [], f = '', q = false;
  for (let k = 0; k < text.length; k++) {
    const c = text[k];
    if (q) { if (c === '"') { if (text[k + 1] === '"') { f += '"'; k++; } else q = false; } else f += c; }
    else if (c === '"' && f === '') q = true;
    else if (c === ',') { rec.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[k + 1] === '\n') k++; rec.push(f); f = ''; if (rec.some((x) => x.trim() !== '')) recs.push(rec); rec = []; }
    else f += c;
  }
  if (q) return { rows, errors: [`${label}: tanda kutip tidak ditutup`] };
  rec.push(f); if (rec.some((x) => x.trim() !== '')) recs.push(rec);
  if (!recs.length) return { rows, errors: [`${label}: kosong`] };
  const header = recs[0].map((x) => x.trim().toLowerCase());
  const miss = REQUIRED.filter((c) => !header.includes(c));
  if (miss.length) return { rows, errors: [`${label}: header kurang: ${miss.join(', ')}`] };
  if (header.some((x) => x === '__proto__' || x === 'constructor' || x === 'prototype')) return { rows, errors: [`${label}: nama kolom tidak diizinkan`] };
  if (recs.length - 1 > LIMITS.rows) return { rows, errors: [`${label}: terlalu banyak baris (maks ${LIMITS.rows})`] };
  recs.slice(1).forEach((r, n) => {
    if (r.length !== header.length) { errors.push(`${label} baris ${n + 2}: jumlah kolom ${r.length}, seharusnya ${header.length}`); return; }
    const o = Object.create(null); header.forEach((h, j) => { o[h] = r[j]; }); rows.push(o);
  });
  return { rows, errors };
}
