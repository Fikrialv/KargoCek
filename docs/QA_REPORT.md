# QA Report — KargoCek (4 Des 2026, sandbox Node v22.23.5)

## Dijalankan nyata
- `npm test` (node:test): # tests 20 # pass 20 # fail 0 
- Cek browser Playwright + Chromium, 1440px dan 390px: landing memuat pratinjau dari engine (Rp8.000.000 / Rp9.200.000 / SUR Rp1.200.000); demo: Diterima tanpa bukti tetap terbuka (Rp1.200.000); dengan bukti belum terjelaskan Rp0 sementara selisih kotor tetap Rp1.200.000; finalisasi lalu edit review kembali ke DRAFT; CSV rusak ditolak utuh dan data lama dipakai; reload mempertahankan review. Console error: 0. Overflow horizontal: tidak ada.
- Screenshot: docs/screens/.

## Cacat ditemukan dan diperbaiki
1. Pesan error impor CSV tidak terlihat (panel input menutup setelah render ulang): error kini tampil di atas dan status panel diingat.
2. Dropdown filter status terlalu lebar: dirapikan.

## Belum dijalankan / keterbatasan
- Tidak ada lint/typecheck (tanpa TypeScript). Cek browser dijalankan ad hoc, belum tersimpan sebagai berkas E2E.
- Belum diuji di 768 dan 1024px, belum ada audit kontras WCAG formal, belum ada ekspor PDF.
- Editor tabel berupa CSV teks, bukan sel-sel grid. Belum di-deploy, Supabase belum terhubung, belum ada git remote.
