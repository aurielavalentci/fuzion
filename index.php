<?php
require_once __DIR__.'/../bootstrap.php';
if(empty($_SESSION['uid'])) json_out(['error'=>'Unauthenticated'],401);
$r=$_GET['r']??'';
try{
  $m=Fuzzy::loadModel();
  $critList=function() use($m){ $o=[]; foreach(array_merge(array_values($m['inputs']),[$m['output']]) as $c){ $o[]=['code'=>$c['code'],'name'=>$c['name'],'output'=>(int)$c['is_output'],'min'=>(float)$c['min_val'],'max'=>(float)$c['max_val'],
    'sets'=>array_map(fn($x)=>['id'=>(int)$x['id'],'label'=>$x['label'],'type'=>$x['type'],'a'=>(float)$x['a'],'b'=>(float)$x['b'],'c'=>(float)$x['c'],'d'=>(float)$x['d']],$c['sets'])]; } return $o; };
  $ruleList=fn()=>array_map(fn($x)=>['id'=>(int)$x['id'],'code'=>$x['code'],'operator'=>$x['operator'],'output_set_id'=>(int)$x['output_set_id'],'output'=>$m['sets'][$x['output_set_id']]['label'],
    'conds'=>array_map(fn($sid)=>['set_id'=>$sid,'label'=>$m['sets'][$sid]['label'],'crit'=>$m['byId'][$m['sets'][$sid]['criterion_id']]],$x['conds'])],$m['rules']);
  $postGuard=function(){ if($_SERVER['REQUEST_METHOD']!=='POST') json_out(['error'=>'Method not allowed'],405); if(!csrf_ok($_SERVER['HTTP_X_CSRF_TOKEN']??null)) json_out(['error'=>'CSRF invalid'],403); return json_decode(file_get_contents('php://input'),true)?:[]; };
  switch($r){
    case 'dashboard': case 'ranking':
      $rank=Fuzzy::evaluateAll($m); $n=max(1,count($rank));
      $sel=(int)($_GET['cand']??($rank[0]['id']??0)); $selected=null; $avg=['IPK'=>0,'TEKNIS'=>0,'MICRO'=>0,'SKS'=>0];
      foreach($rank as $x){ $avg['IPK']+=$x['ipk']/$n; $avg['TEKNIS']+=$x['tech_score']/$n; $avg['MICRO']+=$x['micro_score']/$n; $avg['SKS']+=$x['sks']/$n; if($x['id']==$sel) $selected=$x; }
      if(!$selected) $selected=$rank[0]??null;
      $list=array_map(fn($x)=>array_diff_key($x,['eval'=>1]),$rank);
      if($r==='ranking') json_out(['ranking'=>$list]);
      $curves=[]; foreach($m['inputs'] as $code=>$c){ $curves[$code]=['name'=>$c['name'],'min'=>(float)$c['min_val'],'max'=>(float)$c['max_val'],
        'sets'=>array_map(fn($s)=>['label'=>$s['label'],'points'=>Fuzzy::curve($s,$c['min_val'],$c['max_val'])],$c['sets'])]; }
      $oc=$m['output']; $out=array_map(fn($s)=>['label'=>$s['label'],'points'=>Fuzzy::curve($s,$oc['min_val'],$oc['max_val'],100)],$oc['sets']);
      json_out(['stats'=>['total'=>count($rank),'recommended'=>count(array_filter($rank,fn($x)=>in_array($x['label'],['Layak','Sangat Layak']))),
          'unfit'=>count(array_filter($rank,fn($x)=>$x['label']==='Tidak Layak')),'top_score'=>$rank[0]['crisp']??0,'top_name'=>$rank[0]['name']??'-','rules'=>count($m['rules'])],
        'ranking'=>$list,'selected'=>$selected,'average'=>$avg,'curves'=>$curves,'output_curves'=>$out]);
    case 'simulate':
      if($_SERVER['REQUEST_METHOD']!=='POST') json_out(['error'=>'Method not allowed'],405);
      if(!csrf_ok($_SERVER['HTTP_X_CSRF_TOKEN']??null)) json_out(['error'=>'CSRF invalid'],403);
      $b=json_decode(file_get_contents('php://input'),true)?:[];
      json_out(Fuzzy::infer($m,['IPK'=>(float)($b['IPK']??0),'TEKNIS'=>(float)($b['TEKNIS']??0),'MICRO'=>(float)($b['MICRO']??0),'SKS'=>(float)($b['SKS']??0)]));
    case 'candidates':
      $o=array_map(fn($x)=>array_diff_key($x,['eval'=>1]),Fuzzy::evaluateAll($m)); usort($o,fn($a,$b)=>$a['id']<=>$b['id']); json_out(['candidates'=>$o]);
    case 'health':
      json_out(['db'=>true,'engine'=>count($m['rules'])>0&&count($m['sets'])>0,'rules'=>count($m['rules']),'sets'=>count($m['sets'])]);
    case 'rule_preview':
      $b=$postGuard(); $cs=array_map('intval',(array)($b['conds']??[])); $op=(($b['operator']??'AND')==='OR')?'OR':'AND'; $res=[];
      foreach(Db::pdo()->query('SELECT c.name,a.ipk,a.tech_score,a.micro_score,a.sks FROM candidates c JOIN assessments a ON a.candidate_id=c.id')->fetchAll() as $x){
        $e=Fuzzy::infer($m,['IPK'=>$x['ipk'],'TEKNIS'=>$x['tech_score'],'MICRO'=>$x['micro_score'],'SKS'=>$x['sks']],5.0); $mus=[];
        foreach($cs as $sid){ $st=$m['sets'][$sid]??null; if($st) $mus[]=$e['fuzzification'][$m['byId'][$st['criterion_id']]][$st['label']]??0; }
        $w=!$mus?0:($op==='OR'?max($mus):min($mus)); $res[]=['name'=>$x['name'],'strength'=>round($w,2)]; }
      usort($res,fn($a,$b)=>$b['strength']<=>$a['strength']);
      json_out(['activated'=>count(array_filter($res,fn($r)=>$r['strength']>0)),'total'=>count($res),'top'=>array_slice($res,0,5)]);
    case 'candidate_save': case 'candidate_delete':
      if($_SERVER['REQUEST_METHOD']!=='POST') json_out(['error'=>'Method not allowed'],405);
      if(!csrf_ok($_SERVER['HTTP_X_CSRF_TOKEN']??null)) json_out(['error'=>'CSRF invalid'],403);
      $b=json_decode(file_get_contents('php://input'),true)?:[]; $db=Db::pdo(); $id=(int)($b['id']??0);
      if($r==='candidate_delete'){ $ids=array_map('intval',(array)($b['ids']??[$id])); $st=$db->prepare('DELETE FROM candidates WHERE id=?'); foreach($ids as $x) $st->execute([$x]); json_out(['ok'=>true,'deleted'=>count($ids)]); }
      $nim=trim((string)($b['nim']??'')); $name=trim((string)($b['name']??'')); $prog=trim((string)($b['program']??'')); $email=trim((string)($b['email']??'')); $err=[];
      if(!preg_match('/^[A-Za-z0-9\-]{1,20}$/',$nim)) $err['nim']='NIM 1-20 karakter (huruf/angka/-)';
      if($name===''||mb_strlen($name)>100) $err['name']='Nama wajib diisi, maks 100 karakter';
      if(mb_strlen($prog)>80) $err['program']='Maks 80 karakter';
      if($email!==''&&!filter_var($email,FILTER_VALIDATE_EMAIL)) $err['email']='Email tidak valid';
      $num=fn($k,$lo,$hi)=>(isset($b[$k])&&is_numeric($b[$k])&&$b[$k]>=$lo&&$b[$k]<=$hi)?$b[$k]+0:null;
      $v=['ipk'=>$num('ipk',0,4),'tech_score'=>$num('tech_score',0,100),'micro_score'=>$num('micro_score',0,100),'sks'=>$num('sks',0,24)];
      foreach($v as $k=>$x) if($x===null) $err[$k]='Nilai di luar rentang';
      if(!$err){ $d=$db->prepare('SELECT id FROM candidates WHERE nim=? AND id<>?'); $d->execute([$nim,$id]); if($d->fetch()) $err['nim']='NIM sudah terdaftar'; }
      if($err) json_out(['error'=>'Validasi gagal','fields'=>$err],422);
      $db->beginTransaction();
      if($id){
        $db->prepare('UPDATE candidates SET nim=?,name=?,program=?,email=? WHERE id=?')->execute([$nim,$name,$prog,$email,$id]);
        $db->prepare('UPDATE assessments SET ipk=?,tech_score=?,micro_score=?,sks=? WHERE candidate_id=?')->execute([$v['ipk'],$v['tech_score'],$v['micro_score'],(int)round($v['sks']),$id]);
      }else{
        $db->prepare('INSERT INTO candidates(nim,name,program,email,is_dummy) VALUES(?,?,?,?,0)')->execute([$nim,$name,$prog,$email]); $id=(int)$db->lastInsertId();
        $db->prepare('INSERT INTO assessments(candidate_id,ipk,tech_score,micro_score,sks) VALUES(?,?,?,?,?)')->execute([$id,$v['ipk'],$v['tech_score'],$v['micro_score'],(int)round($v['sks'])]);
      }
      $db->commit(); json_out(['ok'=>true,'id'=>$id]);
    case 'curves':
      $curves=[]; foreach($m['inputs'] as $code=>$c){ $curves[$code]=['name'=>$c['name'],'min'=>(float)$c['min_val'],'max'=>(float)$c['max_val'],'sets'=>array_map(fn($x)=>['label'=>$x['label'],'points'=>Fuzzy::curve($x,$c['min_val'],$c['max_val'])],$c['sets'])]; }
      $oc=$m['output']; json_out(['curves'=>$curves,'output_curves'=>array_map(fn($x)=>['label'=>$x['label'],'points'=>Fuzzy::curve($x,$oc['min_val'],$oc['max_val'],100)],$oc['sets'])]);
    case 'candidates_import':
      $b=$postGuard(); $rows=$b['rows']??[]; if(!is_array($rows)||!$rows||count($rows)>1000) json_out(['error'=>'Data kosong atau lebih dari 1000 baris'],422);
      $db=Db::pdo(); $ins=0;$upd=0;$errs=[];
      $db->beginTransaction();
      foreach($rows as $i=>$x){
        $e=[]; $nim=trim((string)($x['nim']??'')); $name=trim((string)($x['name']??'')); $prog=mb_substr(trim((string)($x['program']??'')),0,80); $email=trim((string)($x['email']??''));
        if(!preg_match('/^[A-Za-z0-9\-]{1,20}$/',$nim)) $e[]='NIM/kode tidak valid'; if($name===''||mb_strlen($name)>100) $e[]='nama tidak valid'; if($email!==''&&!filter_var($email,FILTER_VALIDATE_EMAIL)) $email='';
        $n=fn($k,$lo,$hi)=>(isset($x[$k])&&is_numeric($x[$k])&&$x[$k]>=$lo&&$x[$k]<=$hi)?$x[$k]+0:null;
        $v=['ipk'=>$n('ipk',0,4),'tech'=>$n('tech',0,100),'micro'=>$n('micro',0,100),'sks'=>$n('sks',0,24)]; foreach($v as $k=>$val) if($val===null) $e[]=$k.' di luar rentang/kosong';
        if($e){ $errs[]=['row'=>$i+1,'nim'=>$nim,'errors'=>$e]; continue; }
        $q=$db->prepare('SELECT id FROM candidates WHERE nim=?'); $q->execute([$nim]); $id=$q->fetchColumn();
        if($id){ $db->prepare('UPDATE candidates SET name=?,program=?,email=? WHERE id=?')->execute([$name,$prog,$email,$id]);
          $db->prepare('UPDATE assessments SET ipk=?,tech_score=?,micro_score=?,sks=? WHERE candidate_id=?')->execute([$v['ipk'],$v['tech'],$v['micro'],(int)round($v['sks']),$id]); $upd++; }
        else{ $db->prepare('INSERT INTO candidates(nim,name,program,email,is_dummy) VALUES(?,?,?,?,0)')->execute([$nim,$name,$prog,$email]); $cid=(int)$db->lastInsertId();
          $db->prepare('INSERT INTO assessments(candidate_id,ipk,tech_score,micro_score,sks) VALUES(?,?,?,?,?)')->execute([$cid,$v['ipk'],$v['tech'],$v['micro'],(int)round($v['sks'])]); $ins++; }
      }
      $db->commit(); json_out(['inserted'=>$ins,'updated'=>$upd,'errors'=>$errs]);
    case 'rules':
      json_out(['rules'=>$ruleList(),'criteria'=>$critList()]);
    case 'rule_save': case 'rule_delete': case 'rule_duplicate':
      $b=$postGuard(); $db=Db::pdo(); $id=(int)($b['id']??0);
      $isDup=false; if($r==='rule_delete'){ $db->prepare('DELETE FROM fuzzy_rules WHERE id=?')->execute([$id]); json_out(['ok'=>true]); }
      if($r==='rule_duplicate'){ $src=null; foreach($m['rules'] as $x) if($x['id']==$id) $src=$x; if(!$src) json_out(['error'=>'Rule tidak ditemukan'],404);
        $b=['operator'=>$src['operator'],'output_set_id'=>$src['output_set_id'],'conds'=>$src['conds']]; $id=0; $isDup=true; }
      $op=(($b['operator']??'AND')==='OR')?'OR':'AND'; $out=(int)($b['output_set_id']??0); $cs=array_values(array_unique(array_map('intval',(array)($b['conds']??[])))); $err=[];
      if(!in_array($out,array_map('intval',array_column($m['output']['sets'],'id')),true)) $err['output']='Pilih output kelayakan';
      if(!$cs) $err['conds']='Minimal satu kondisi IF'; $seen=[];
      foreach($cs as $sid){ $x=$m['sets'][$sid]??null; if(!$x||$m['byId'][$x['criterion_id']]==='OUT'){ $err['conds']='Kondisi tidak valid'; break; } if(isset($seen[$x['criterion_id']])){ $err['conds']='Satu kriteria hanya boleh sekali per rule'; break; } $seen[$x['criterion_id']]=1; }
      if(!$isDup&&!$err){ $c2=$cs; sort($c2); foreach($m['rules'] as $x){ $a=$x['conds']; sort($a); if($x['id']!=$id&&$x['operator']===$op&&$a==$c2){ $err['conds']='Rule dengan kondisi sama sudah ada ('.$x['code'].')'; break; } } }
      if($err) json_out(['error'=>'Validasi gagal','fields'=>$err],422);
      $db->beginTransaction();
      if($id){ $db->prepare('UPDATE fuzzy_rules SET operator=?,output_set_id=? WHERE id=?')->execute([$op,$out,$id]); $db->prepare('DELETE FROM fuzzy_rule_conditions WHERE rule_id=?')->execute([$id]); }
      else{ $db->prepare('INSERT INTO fuzzy_rules(code,operator,output_set_id) VALUES(?,?,?)')->execute(['TMP',$op,$out]); $id=(int)$db->lastInsertId(); $db->prepare('UPDATE fuzzy_rules SET code=? WHERE id=?')->execute(['R'.$id,$id]); }
      $ic=$db->prepare('INSERT INTO fuzzy_rule_conditions(rule_id,set_id) VALUES(?,?)'); foreach($cs as $sid) $ic->execute([$id,$sid]);
      $db->commit(); json_out(['ok'=>true,'id'=>$id]);
    case 'settings':
      json_out(['settings'=>Db::pdo()->query('SELECT k,v FROM settings')->fetchAll(PDO::FETCH_KEY_PAIR),'criteria'=>$critList(),'user'=>$_SESSION['name']??'']);
    case 'settings_save': case 'set_save': case 'password':
      $b=$postGuard(); $db=Db::pdo();
      if($r==='settings_save'){ foreach(['title','institution','period'] as $k) if(isset($b[$k])) $db->prepare('REPLACE INTO settings(k,v) VALUES(?,?)')->execute([$k,mb_substr(trim((string)$b[$k]),0,200)]); json_out(['ok'=>true]); }
      if($r==='password'){ $u=$db->prepare('SELECT password_hash FROM users WHERE id=?'); $u->execute([$_SESSION['uid']]);
        if(!password_verify((string)($b['old']??''),(string)$u->fetchColumn())) json_out(['error'=>'Password lama salah'],422);
        $n=(string)($b['new']??''); if(strlen($n)<8) json_out(['error'=>'Password baru minimal 8 karakter'],422);
        $db->prepare('UPDATE users SET password_hash=? WHERE id=?')->execute([password_hash($n,PASSWORD_DEFAULT),$_SESSION['uid']]); json_out(['ok'=>true]); }
      $x=$m['sets'][(int)($b['id']??0)]??null; if(!$x) json_out(['error'=>'Himpunan tidak ditemukan'],404);
      $a=(float)($b['a']??0);$bb=(float)($b['b']??0);$c=(float)($b['c']??0);$d=(float)($b['d']??0);
      if($x['type']==='left'||$x['type']==='right') $ok=$a<$bb; elseif($x['type']==='tri') $ok=$a<$bb&&$bb<$c; else $ok=$a<$bb&&$bb<=$c&&$c<$d;
      if(!$ok) json_out(['error'=>'Parameter tidak valid untuk tipe '.$x['type'].' (harus a<b'.($x['type']==='tri'?'<c':($x['type']==='trap'?'≤c<d':'')).')'],422);
      $db->prepare('UPDATE fuzzy_sets SET a=?,b=?,c=?,d=? WHERE id=?')->execute([$a,$bb,$c,$d,$x['id']]); json_out(['ok'=>true]);
    case 'report':
      $rank=Fuzzy::evaluateAll($m); foreach($rank as &$x) unset($x['eval']['aggregate']); unset($x);
      json_out(['settings'=>Db::pdo()->query('SELECT k,v FROM settings')->fetchAll(PDO::FETCH_KEY_PAIR),'date'=>date('c'),'criteria'=>$critList(),'rules'=>$ruleList(),'ranking'=>$rank]);
    default: json_out(['error'=>'Endpoint tidak ditemukan'],404);
  }
}catch(Throwable $e){ json_out(['error'=>'Server error','detail'=>$e->getMessage()],500); }
