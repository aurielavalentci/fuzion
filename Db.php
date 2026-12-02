<?php
final class Db {
  private static ?PDO $pdo=null;
  public static function dsn(bool $withDb=true): string { return 'mysql:host='.DB_HOST.($withDb?';dbname='.DB_NAME:'').';charset=utf8mb4'; }
  public static function pdo(): PDO {
    if(!self::$pdo){
      self::$pdo=new PDO(self::dsn(),DB_USER,DB_PASS,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC,PDO::ATTR_EMULATE_PREPARES=>false]);
    }
    return self::$pdo;
  }
  /** Cek apakah skema FUZION sudah terpasang di database config. */
  public static function installed(): bool {
    try{ return (int)self::pdo()->query("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name IN ('users','candidates','assessments','criteria','fuzzy_sets','fuzzy_rules','fuzzy_rule_conditions','evaluation_results','evaluation_details','settings')")->fetchColumn()===10; }
    catch(Throwable $e){ return false; }
  }
}
