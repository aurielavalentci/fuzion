<?php
require_once __DIR__.'/config.php';
spl_autoload_register(fn($c)=>is_file($f=__DIR__."/src/$c.php")?require_once $f:null);
session_set_cookie_params(['httponly'=>true,'samesite'=>'Lax']);
session_start();
function csrf_token(): string { return $_SESSION['csrf'] ??= bin2hex(random_bytes(24)); }
function csrf_ok(?string $t): bool { return $t && hash_equals($_SESSION['csrf'] ?? '', $t); }
function e(string $s): string { return htmlspecialchars($s, ENT_QUOTES, 'UTF-8'); }
function json_out($data, int $code=200): void {
  http_response_code($code); header('Content-Type: application/json; charset=utf-8');
  echo json_encode($data, JSON_UNESCAPED_UNICODE); exit;
}
/** Halaman: wajib terpasang. Jika DB bermasalah, tampilkan pesan jelas + arahkan ke install.php (bukan error mentah). */
function require_db_ready(): void {
  try{ Db::pdo(); }catch(Throwable $x){ db_help('Tidak bisa terhubung ke database <b>'.e(DB_NAME).'</b> di host <b>'.e(DB_HOST).'</b> (user: '.e(DB_USER).').<br><small>'.e($x->getMessage()).'</small>'); }
  if(!Db::installed()) db_help('Database <b>'.e(DB_NAME).'</b> terhubung, tetapi tabel FUZION belum terpasang.');
}
function db_help(string $msg): void {
  http_response_code(503);
  echo '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font:15px Inter,sans-serif;background:#0B1110;color:#E8F0EB;display:grid;place-items:center;min-height:100vh;margin:0"><div style="max-width:520px;padding:28px;border:1px solid #20D69A55;border-radius:16px;background:#17231D"><h2 style="color:#20D69A;margin-top:0">FUZION · Setup diperlukan</h2><p>'.$msg.'</p><p>Periksa <code>config.php</code>, lalu buka <a style="color:#C6F36B" href="install.php">install.php</a>.</p></div>'; exit;
}
