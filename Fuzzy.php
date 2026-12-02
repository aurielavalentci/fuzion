<?php
/** Mesin Fuzzy Mamdani: membership, fuzzifikasi, rule evaluation, implikasi MIN, agregasi MAX, defuzzifikasi centroid. */
final class Fuzzy {
  /* Membership functions: tri(a,b,c) trap(a,b,c,d) left(a,b) right(a,b) */
  public static function mu(array $s, float $x): float {
    [$a,$b,$c,$d]=[(float)$s['a'],(float)$s['b'],(float)$s['c'],(float)$s['d']];
    switch($s['type']){
      case 'left':  return $x<=$a?1.0:($x>=$b?0.0:($b-$x)/($b-$a));
      case 'right': return $x<=$a?0.0:($x>=$b?1.0:($x-$a)/($b-$a));
      case 'tri':   if($x<=$a||$x>=$c) return 0.0; return $x<=$b?($x-$a)/($b-$a):($c-$x)/($c-$b);
      case 'trap':  if($x<=$a||$x>=$d) return 0.0; if($x<$b) return ($x-$a)/($b-$a); return $x<=$c?1.0:($d-$x)/($d-$c);
    }
    return 0.0;
  }
  public static function curve(array $s, float $min, float $max, int $n=120): array {
    $o=[]; for($i=0;$i<=$n;$i++){ $x=$min+($max-$min)*$i/$n; $o[]=['x'=>round($x,3),'y'=>round(self::mu($s,$x),4)]; } return $o;
  }
  /* Muat model (kriteria, himpunan, rule) dari database */
  public static function loadModel(): array {
    $db=Db::pdo(); $m=['inputs'=>[],'output'=>null,'sets'=>[],'rules'=>[]]; $byId=[];
    foreach($db->query('SELECT * FROM criteria ORDER BY id') as $c){ $c['sets']=[]; $byId[$c['id']]=$c['code']; if($c['is_output']) $m['output']=$c; else $m['inputs'][$c['code']]=$c; }
    foreach($db->query('SELECT * FROM fuzzy_sets ORDER BY id') as $s){
      $m['sets'][$s['id']]=$s; $code=$byId[$s['criterion_id']];
      if($m['output'] && $m['output']['code']===$code) $m['output']['sets'][]=$s; else $m['inputs'][$code]['sets'][]=$s;
    }
    $cond=[]; foreach($db->query('SELECT rule_id,set_id FROM fuzzy_rule_conditions ORDER BY id') as $r) $cond[$r['rule_id']][]=(int)$r['set_id'];
    foreach($db->query('SELECT * FROM fuzzy_rules WHERE is_active=1 ORDER BY id') as $r){ $r['conds']=$cond[$r['id']]??[]; $m['rules'][]=$r; }
    $m['byId']=$byId; return $m;
  }
  /* Inferensi Mamdani lengkap. $in = [IPK=>3.5, TEKNIS=>80, MICRO=>70, SKS=>18] */
  public static function infer(array $m, array $in, float $step=0.5): array {
    $fz=[]; $fuzz=[];
    foreach($m['inputs'] as $code=>$c){
      $x=max((float)$c['min_val'],min((float)$c['max_val'],(float)($in[$code]??0)));
      foreach($c['sets'] as $s){ $v=self::mu($s,$x); $fz[$s['id']]=$v; $fuzz[$code][$s['label']]=round($v,4); }
    }
    $rules=[];
    foreach($m['rules'] as $r){
      $mus=array_map(fn($sid)=>$fz[$sid]??0.0,$r['conds']);
      $w=!$mus?0.0:($r['operator']==='OR'?max($mus):min($mus));          // AND=MIN, OR=MAX
      $out=$m['sets'][$r['output_set_id']];
      $rules[]=['id'=>(int)$r['id'],'code'=>$r['code'],'operator'=>$r['operator'],'strength'=>round($w,4),'output'=>$out['label'],'_o'=>$out,
        'conds'=>array_map(fn($sid)=>['set'=>$m['sets'][$sid]['label'],'crit'=>$m['byId'][$m['sets'][$sid]['criterion_id']],'mu'=>round($fz[$sid]??0,4)],$r['conds'])];
    }
    $num=0;$den=0;$agg=[];
    for($x=(float)$m['output']['min_val'];$x<=(float)$m['output']['max_val']+1e-9;$x+=$step){
      $mu=0.0; foreach($rules as $r) if($r['strength']>0) $mu=max($mu,min($r['strength'],self::mu($r['_o'],$x)));  // implikasi MIN, agregasi MAX
      $num+=$x*$mu; $den+=$mu; if(fmod($x,1.0)==0.0) $agg[]=['x'=>$x,'y'=>round($mu,4)];
    }
    $crisp=$den>0?$num/$den:0.0;                                                        // centroid of area
    $best=['label'=>'Tidak Layak','mu'=>0.0];
    foreach($m['output']['sets'] as $s){ $v=self::mu($s,$crisp); if($v>$best['mu']) $best=['label'=>$s['label'],'mu'=>$v]; }
    foreach($rules as &$r) unset($r['_o']); unset($r);
    return ['input'=>$in,'fuzzification'=>$fuzz,'rules'=>$rules,'aggregate'=>$agg,'crisp'=>round($crisp,2),'label'=>$best['label'],'confidence'=>round($best['mu'],4)];
  }
  /* Ranking: evaluasi semua kandidat, urut berdasarkan crisp, simpan ke evaluation_*. */
  public static function evaluateAll(array $m): array {
    $db=Db::pdo(); $rows=$db->query('SELECT c.id,c.nim,c.name,c.program,c.email,c.is_dummy,a.ipk,a.tech_score,a.micro_score,a.sks FROM candidates c JOIN assessments a ON a.candidate_id=c.id')->fetchAll();
    foreach($rows as &$r){ $r['eval']=self::infer($m,['IPK'=>$r['ipk'],'TEKNIS'=>$r['tech_score'],'MICRO'=>$r['micro_score'],'SKS'=>$r['sks']]); $r['crisp']=$r['eval']['crisp']; $r['label']=$r['eval']['label']; } unset($r);
    usort($rows,fn($a,$b)=>$b['crisp']<=>$a['crisp']);
    $db->beginTransaction();
    $db->exec('DELETE FROM evaluation_results');
    $ir=$db->prepare('INSERT INTO evaluation_results(candidate_id,crisp,label,rank_no) VALUES(?,?,?,?)');
    $id=$db->prepare('INSERT INTO evaluation_details(result_id,rule_id,strength) VALUES(?,?,?)');
    foreach($rows as $i=>&$r){ $r['rank']=$i+1; $ir->execute([$r['id'],$r['crisp'],$r['label'],$r['rank']]); $rid=$db->lastInsertId();
      foreach($r['eval']['rules'] as $ru) $id->execute([$rid,$ru['id'],$ru['strength']]); } unset($r);
    $db->commit(); return $rows;
  }
}
