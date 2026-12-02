-- FUZION schema. TIDAK memilih database: jalankan di database yang sudah Anda pilih (lihat config.php).
SET FOREIGN_KEY_CHECKS=0;
DROP TABLE IF EXISTS evaluation_details;
DROP TABLE IF EXISTS evaluation_results;
DROP TABLE IF EXISTS fuzzy_rule_conditions;
DROP TABLE IF EXISTS fuzzy_rules;
DROP TABLE IF EXISTS fuzzy_sets;
DROP TABLE IF EXISTS criteria;
DROP TABLE IF EXISTS assessments;
DROP TABLE IF EXISTS candidates;
DROP TABLE IF EXISTS settings;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS=1;
CREATE TABLE users(id INT AUTO_INCREMENT PRIMARY KEY, username VARCHAR(50) UNIQUE NOT NULL, full_name VARCHAR(100) NOT NULL, password_hash VARCHAR(255) NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE candidates(id INT AUTO_INCREMENT PRIMARY KEY, nim VARCHAR(20) UNIQUE NOT NULL, name VARCHAR(100) NOT NULL, program VARCHAR(80), email VARCHAR(100), is_dummy TINYINT(1) DEFAULT 0);
CREATE TABLE assessments(id INT AUTO_INCREMENT PRIMARY KEY, candidate_id INT NOT NULL UNIQUE, ipk DECIMAL(3,2) NOT NULL, tech_score DECIMAL(5,2) NOT NULL, micro_score DECIMAL(5,2) NOT NULL, sks INT NOT NULL,
  FOREIGN KEY(candidate_id) REFERENCES candidates(id) ON DELETE CASCADE);
CREATE TABLE criteria(id INT PRIMARY KEY, code VARCHAR(10) UNIQUE, name VARCHAR(60), min_val DECIMAL(6,2), max_val DECIMAL(6,2), is_output TINYINT(1) DEFAULT 0);
CREATE TABLE fuzzy_sets(id INT PRIMARY KEY, criterion_id INT NOT NULL, label VARCHAR(30), type ENUM('tri','trap','left','right') NOT NULL, a DECIMAL(6,2), b DECIMAL(6,2), c DECIMAL(6,2) DEFAULT 0, d DECIMAL(6,2) DEFAULT 0,
  FOREIGN KEY(criterion_id) REFERENCES criteria(id) ON DELETE CASCADE);
CREATE TABLE fuzzy_rules(id INT AUTO_INCREMENT PRIMARY KEY, code VARCHAR(10), operator ENUM('AND','OR') DEFAULT 'AND', output_set_id INT NOT NULL, is_active TINYINT(1) DEFAULT 1, FOREIGN KEY(output_set_id) REFERENCES fuzzy_sets(id));
CREATE TABLE fuzzy_rule_conditions(id INT AUTO_INCREMENT PRIMARY KEY, rule_id INT NOT NULL, set_id INT NOT NULL, FOREIGN KEY(rule_id) REFERENCES fuzzy_rules(id) ON DELETE CASCADE, FOREIGN KEY(set_id) REFERENCES fuzzy_sets(id) ON DELETE CASCADE);
CREATE TABLE evaluation_results(id INT AUTO_INCREMENT PRIMARY KEY, candidate_id INT NOT NULL, crisp DECIMAL(6,2), label VARCHAR(30), rank_no INT, evaluated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(candidate_id) REFERENCES candidates(id) ON DELETE CASCADE);
CREATE TABLE evaluation_details(id INT AUTO_INCREMENT PRIMARY KEY, result_id INT NOT NULL, rule_id INT NOT NULL, strength DECIMAL(5,4), FOREIGN KEY(result_id) REFERENCES evaluation_results(id) ON DELETE CASCADE, FOREIGN KEY(rule_id) REFERENCES fuzzy_rules(id) ON DELETE CASCADE);
CREATE TABLE settings(k VARCHAR(40) PRIMARY KEY, v VARCHAR(255));
INSERT INTO settings VALUES('title','Seleksi Asisten Laboratorium Komputer'),('method','Fuzzy Mamdani (MIN-MAX, Centroid)');
INSERT INTO criteria VALUES(1,'IPK','IPK',0,4,0),(2,'TEKNIS','Tes Teknis',0,100,0),(3,'MICRO','Microteaching',0,100,0),(4,'SKS','Beban SKS',0,24,0),(5,'OUT','Kelayakan',0,100,1);
-- Himpunan fuzzy diturunkan dari rentang nilai pada sheet DESKRIPSI (SPK_FINAL.xlsx)
INSERT INTO fuzzy_sets(id,criterion_id,label,type,a,b,c,d) VALUES
(1,1,'Rendah','left',3.00,3.40,0,0),(2,1,'Sedang','tri',3.00,3.40,3.80,0),(3,1,'Tinggi','right',3.40,3.80,0,0),
(4,2,'Rendah','left',55,70,0,0),(5,2,'Sedang','tri',55,70,85,0),(6,2,'Tinggi','right',70,85,0,0),
(7,3,'Rendah','left',55,70,0,0),(8,3,'Sedang','tri',55,70,85,0),(9,3,'Tinggi','right',70,85,0,0),
(10,4,'Ringan','left',16,20,0,0),(11,4,'Sedang','tri',16,20,24,0),(12,4,'Berat','right',20,23,0,0),
(13,5,'Tidak Layak','trap',0,0,25,45),(14,5,'Dipertimbangkan','tri',30,50,70,0),(15,5,'Layak','tri',55,72,88,0),(16,5,'Sangat Layak','right',75,92,0,0);
INSERT INTO fuzzy_rules(id,code,operator,output_set_id) VALUES(1,'R1','AND',16),(2,'R2','AND',15),(3,'R3','AND',13),(4,'R4','AND',15),(5,'R5','AND',14),(6,'R6','AND',16),(7,'R7','AND',13),(8,'R8','AND',15),(9,'R9','AND',14),(10,'R10','AND',14),(11,'R11','AND',14),(12,'R12','AND',15),(13,'R13','AND',13);
INSERT INTO fuzzy_rule_conditions(rule_id,set_id) VALUES(1,3),(1,6),(1,9),(2,2),(2,6),(2,8),(3,1),(3,4),(4,3),(4,5),(4,9),(5,2),(5,5),(6,6),(6,9),(6,10),(7,12),(7,4),(8,3),(8,6),(9,7),(10,1),(10,5),(11,6),(11,8),(11,12),(12,2),(12,6),(12,11),(13,4),(13,7);
-- 5 kandidat pertama dari SPK_FINAL.xlsx (NIM placeholder); 5 terakhir DATA DUMMY
INSERT INTO candidates(id,nim,name,program,email,is_dummy) VALUES
(1,'DUMMY-A1','Rizky Pratama','Informatika','a1@demo.local',1),(2,'DUMMY-A2','Dewi Lestari','Informatika','a2@demo.local',1),(3,'DUMMY-A3','Bayu Nugroho','Sistem Informasi','a3@demo.local',1),
(4,'DUMMY-A4','Anisa Putri','Informatika','a4@demo.local',1),(5,'DUMMY-A5','Fajar Ramadhan','Sistem Informasi','a5@demo.local',1),
(6,'DUMMY-B1','Citra Maharani','Informatika','b1@demo.local',1),(7,'DUMMY-B2','Dimas Prakoso','Teknik Komputer','b2@demo.local',1),(8,'DUMMY-B3','Eka Wulandari','Informatika','b3@demo.local',1),
(9,'DUMMY-B4','Gilang Saputra','Sistem Informasi','b4@demo.local',1),(10,'DUMMY-B5','Hana Pertiwi','Teknik Komputer','b5@demo.local',1);
INSERT INTO assessments(candidate_id,ipk,tech_score,micro_score,sks) VALUES(1,3.82,88,80,18),(2,3.68,79,90,20),(3,3.45,92,72,16),(4,3.91,70,85,22),(5,3.30,83,68,18),
(6,3.55,81,77,19),(7,3.10,62,60,23),(8,3.75,90,88,15),(9,2.90,52,58,21),(10,3.40,74,82,17);
