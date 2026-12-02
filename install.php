<?php
require_once __DIR__.'/bootstrap.php';
if(!ALLOW_INSTALL){ http_response_code(403); exit('Installer dinonaktifkan (ALLOW_INSTALL=false di config.php).'); }
$log=[]; $ok=false;
if($_SERVER['REQUEST_METHOD']==='POST' && csrf_ok($_POST['csrf']??null)){
  try{
    $opt=[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_EMULATE_PREPARES=>true];
    try{ $pdo=new PDO(Db::dsn(),DB_USER,DB_PASS,$opt); $log[]='✔ Terhubung ke database "'.DB_NAME.'".'; }
    catch(PDOException $x){
      if((int)($x->errorInfo[1]??0)!==1049) throw $x;                      // 1049 = database belum ada
      $pdo=new PDO(Db::dsn(false),DB_USER,DB_PASS,$opt);
      $pdo->exec('CREATE DATABASE `'.str_replace('`','',DB_NAME).'` CHARACTER SET utf8mb4'); $pdo->exec('USE `'.str_replace('`','',DB_NAME).'`');
      $log[]='✔ Database "'.DB_NAME.'" dibuat otomatis.';
    }
    $sql=preg_replace('/^\s*--.*$/m','',file_get_contents(__DIR__.'/database/schema.sql')); $n=0;
    foreach(preg_split('/;\s*[\r\n]+/',$sql) as $st){ if(trim($st)!==''){ $pdo->exec($st); $n++; } }
    $log[]="✔ $n perintah SQL dijalankan (tabel + data awal).";
    $pdo->exec("INSERT INTO users(username,full_name,password_hash) VALUES('admin','Admin FUZION','".password_hash('admin123',PASSWORD_DEFAULT)."')");
    $log[]='✔ Akun admin dibuat: admin / admin123 (segera ganti).'; $ok=true;
  }catch(Throwable $x){ $log[]='✖ '.$x->getMessage(); if(str_contains($x->getMessage(),'1049')||str_contains($x->getMessage(),'denied')) $log[]='Buat database "'.DB_NAME.'" lewat phpMyAdmin/cPanel atau perbaiki user/password di config.php.'; }
}
?><!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>FUZION · Install</title><link rel="stylesheet" href="assets/css/app.css"></head>
<body class="login"><form method="post" class="panel loginbox" style="width:460px"><h1 class="brand">FUZION Installer</h1>
<p class="muted">Database target: <b><?= e(DB_NAME) ?></b> · host <?= e(DB_HOST) ?> · user <?= e(DB_USER) ?><br>Instalasi akan <b>menghapus &amp; membuat ulang</b> semua tabel FUZION.</p>
<?php foreach($log as $l): ?><p class="<?= $l[0]==='✖'?'err':'' ?>"><?= e($l) ?></p><?php endforeach; ?>
<input type="hidden" name="csrf" value="<?= csrf_token() ?>">
<?php if($ok): ?><a class="btn" style="text-align:center;text-decoration:none" href="login.php">Lanjut ke Login</a><p class="muted">Setelah selesai, ubah <code>ALLOW_INSTALL</code> menjadi false di config.php.</p>
<?php else: ?><button class="btn">Install / Reset Database</button><?php endif; ?></form></body></html>
