FUZION - Lab Assistant Selection Engine (PHP native + MySQL + Chart.js)

PASANG (XAMPP)
1. Salin folder fuzion ke htdocs, start Apache & MySQL.
2. Nama database: fuzion (config.php: user root, password kosong).
3. Buka http://localhost/<folder>/install.php -> Install / Reset Database (membuat DB, tabel, data demo, akun admin).
4. Login: admin / admin123 -> ganti di menu Settings. Lalu set ALLOW_INSTALL=false di config.php.
5. Hapus kandidat demo (Candidate Pool) sebelum mengimpor data asli.

MODUL
Dashboard | Candidate Pool (CRUD, upload Excel/CSV, card/tabel, sort, filter, pagination, bulk delete)
Fuzzy Playground | Rule Studio (builder + pratinjau aktivasi + validasi duplikat) | Ranking Arena
Decision Report (cetak, PDF, CSV, Excel) | Settings (identitas, password, tema, parameter himpunan fuzzy)
Pintasan: Ctrl+K cari, Alt+1..7 pindah menu.

Butuh internet untuk memuat Chart.js, Lucide, SheetJS, jsPDF dari CDN.
