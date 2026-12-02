'use strict';
const pref=(k,d)=>{try{return localStorage.getItem(k)??d}catch(e){return d}};const setPref=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
document.documentElement.dataset.theme=pref('fz_theme','dark');const NOTES=[];
const $=(s,r=document)=>r.querySelector(s), view=$('#view'); let D=null, sel=null, charts={}, crit='IPK';
const api=async(r,q='')=>{const x=await fetch(`api/index.php?r=${r}${q}`);if(x.status===401)location='login.php';const j=await x.json();if(!x.ok)throw new Error(j.detail||j.error);return j};
const toast=m=>{const t=document.createElement('div');t.className='toast';t.textContent=m;$('#toasts').append(t);setTimeout(()=>t.remove(),3500);NOTES.unshift({m,t:new Date()});NOTES.length=Math.min(NOTES.length,30);const b=$('#bc');if(b){b.hidden=false;b.textContent=Math.min(99,(+b.textContent||0)+1)}};
const icons=()=>{try{window.lucide&&lucide.createIcons()}catch(e){console.warn('Lucide gagal',e)}};
const badge=l=>`<span class="badge ${l==='Sangat Layak'?'g':l==='Tidak Layak'?'w':l==='Dipertimbangkan'?'m':''}">${l}</span>`;
const ini=n=>n.split(' ').map(w=>w[0]).slice(0,2).join('');
const countUp=(el,to,dec=0)=>{const t0=performance.now();const f=t=>{const p=Math.min(1,(t-t0)/900);el.textContent=(to*(1-Math.pow(1-p,3))).toFixed(dec);p<1&&requestAnimationFrame(f)};requestAnimationFrame(f)};
const mk=(id,cfg)=>{if(!window.Chart){const c=$('#'+id);c&&c.parentNode.insertAdjacentHTML('beforeend','<p class="muted">Chart.js gagal dimuat (cek koneksi internet).</p>');return}charts[id]?.destroy();charts[id]=new Chart($('#'+id),cfg)};
if(window.Chart)Chart.defaults.color='#91A39A';Chart.defaults.borderColor='rgba(68,184,137,.12)';Chart.defaults.maintainAspectRatio=false;
const COL={Rendah:'#ff7b7b',Ringan:'#ff7b7b',Sedang:'#E9C56B',Tinggi:'#20D69A',Berat:'#20D69A'};

const pages={
 async dashboard(){
  view.innerHTML='<div class="hd"><h1>Seleksi Asisten Laboratorium</h1><p>Sistem Pengambilan Keputusan Menggunakan Metode Fuzzy Mamdani</p></div><div class="grid g4"><div class="sk"></div><div class="sk"></div><div class="sk"></div><div class="sk"></div></div><div class="sk" style="min-height:300px"></div>';
  D=await api('dashboard',sel?`&cand=${sel}`:''); sel=D.selected?.id; draw();
 }
};
function draw(){
  const s=D.stats,R=D.ranking,top=[R[1],R[0],R[2]].filter(Boolean),S=D.selected;
  view.innerHTML=`<div class="hd"><h1>Seleksi Asisten Laboratorium</h1><p>Sistem Pengambilan Keputusan Menggunakan Metode Fuzzy Mamdani</p></div>
  <div class="grid g4">${[['users','Total Kandidat',s.total,0,'cu'],['trophy','Direkomendasikan',s.recommended,0,'cu'],['user-x','Tidak Layak',s.unfit,0,'cu'],['star','Skor Tertinggi',s.top_score,2,'cu']].map(k=>`<div class="panel kpi"><i data-lucide="${k[0]}"></i><div><small>${k[1]}</small><span class="num" data-to="${k[2]}" data-d="${k[3]}">0</span>${k[0]==='star'?`<small>${s.top_name}</small>`:''}</div></div>`).join('')}</div>
  <div class="grid g3"><div class="panel"><h3><i data-lucide="bar-chart-3"></i>Top 3 Kandidat</h3><div class="pod">${top.map(c=>`<div class="pc r${c.rank} ${c.id==sel?'sel':''}" data-id="${c.id}"><span class="rk">#${c.rank}</span><div class="av">${ini(c.name)}</div><b>${c.name}</b><small>${c.nim}</small><div class="sc num">${c.crisp.toFixed(2)}</div>${badge(c.label)}</div>`).join('')}</div></div>
  <div class="panel"><h3><i data-lucide="radar"></i>Analisis Data Kandidat</h3><div class="cv"><canvas id="rad"></canvas></div></div>
  <div class="panel"><h3><i data-lucide="activity"></i>Fungsi Keanggotaan</h3><div class="row"><select id="critsel">${Object.entries(D.curves).map(([k,v])=>`<option value="${k}" ${k===crit?'selected':''}>${v.name}</option>`).join('')}</select><small class="muted">μ marker = nilai ${S?.name||''}</small></div><div class="cv" style="height:210px"><canvas id="mf"></canvas></div></div></div>
  <div class="grid g3b"><div class="panel"><h3><i data-lucide="git-branch"></i>Proses Inferensi Fuzzy <span class="badge" style="margin-left:auto">LIVE</span></h3><div class="flow" id="flow"></div></div>
  <div class="panel res"><h3>Hasil Akhir · ${S?.name||''}</h3><div class="big num" id="crisp">0</div>${badge(S?.label||'-')}<div class="bar"><i id="conf"></i></div><small class="muted">Derajat kesesuaian μ = ${S?.eval.confidence}</small></div>
  <div class="panel"><h3><i data-lucide="grid-3x3"></i>Rule Activation Heatmap</h3><div class="hm" id="hm"></div><div class="leg"></div></div></div>
  <div class="panel"><h3><i data-lucide="area-chart"></i>Agregasi Output & Centroid</h3><div class="cv" style="height:220px"><canvas id="agg"></canvas></div></div>`;
  document.querySelectorAll('[data-to]').forEach(e=>countUp(e,+e.dataset.to,+e.dataset.d));
  if(S){countUp($('#crisp'),S.crisp,2);setTimeout(()=>$('#conf').style.width=S.eval.confidence*100+'%',100);radar();mf();flow();heat();agg()}
  document.querySelectorAll('.pc').forEach(e=>e.onclick=()=>{const id=+e.dataset.id;if(id===sel)detailDlg(D.ranking.find(c=>c.id===id));else{sel=id;pages.dashboard()}});
  $('#critsel').onchange=e=>{crit=e.target.value;mf()}; icons();
}
function radar(){const S=D.selected,a=D.average,n=(o,sks=1)=>[o.IPK/4*100,o.TEKNIS,o.MICRO,100-o.SKS/24*100];
 mk('rad',{type:'radar',data:{labels:['IPK','Tes Teknis','Microteaching','Beban SKS (kelonggaran)'],datasets:[
 {label:S.name,data:n({IPK:S.ipk,TEKNIS:S.tech_score,MICRO:S.micro_score,SKS:S.sks}),borderColor:'#20D69A',backgroundColor:'rgba(32,214,154,.25)'},
 {label:'Rata-rata',data:n(a),borderColor:'#16D9C4',borderDash:[5,4],backgroundColor:'transparent'}]},options:{scales:{r:{min:0,max:100,ticks:{display:false},pointLabels:{color:getComputedStyle(document.documentElement).getPropertyValue('--tx').trim()||'#E8F0EB'}}},plugins:{legend:{position:'bottom'}}}})}
function mf(){const c=D.curves[crit],S=D.selected,v=crit==='IPK'?S.ipk:crit==='TEKNIS'?S.tech_score:crit==='MICRO'?S.micro_score:S.sks;
 const ds=c.sets.map(s=>({label:s.label,data:s.points,borderColor:COL[s.label],pointRadius:0,borderWidth:2,tension:0}));
 ds.push({label:'Input',data:[{x:v,y:0},{x:v,y:1}],borderColor:'#C6F36B',borderDash:[4,3],pointRadius:[0,5]});
 mk('mf',{type:'line',data:{datasets:ds},options:{parsing:false,scales:{x:{type:'linear',min:c.min,max:c.max},y:{min:0,max:1}},plugins:{legend:{position:'bottom'},tooltip:{mode:'nearest',intersect:false}}}})}
function flow(){const e=D.selected.eval,fz=Object.entries(e.fuzzification).map(([k,o])=>k+':'+Object.values(o).map(x=>x.toFixed(2)).join('/')).join(' · '),act=e.rules.filter(r=>r.strength>0).length;
 const st=[['file-input','Input Data',Object.values(e.input).join(' | ')],['sigma','Fuzzifikasi',fz.slice(0,40)+'…'],['list-checks','Rule Evaluation',`${act}/${e.rules.length} rule aktif`],['layers','Agregasi','MIN → MAX'],['crosshair','Defuzzifikasi','Centroid = '+e.crisp],['badge-check','Keputusan',e.label]];
 $('#flow').innerHTML=st.map(x=>`<div class="st"><i data-lucide="${x[0]}"></i><b>${x[1]}</b><small>${x[2]}</small></div>`).join('');icons();
 document.querySelectorAll('.st').forEach((el,i)=>setTimeout(()=>el.classList.add('on'),250*(i+1)))}
function heat(){const rs=D.selected.eval.rules,cs=['IPK','TEKNIS','MICRO','SKS'];
 $('#hm').innerHTML='<span></span>'+cs.map(c=>`<span>${c==='TEKNIS'?'Teknis':c==='MICRO'?'Micro':c}</span>`).join('')+rs.map(r=>`<span>${r.code}</span>`+cs.map(c=>{const k=r.conds.find(x=>x.crit===c);const v=k?k.mu:null;
 return v===null?'<span class="c" style="background:rgba(255,255,255,.03)">–</span>':`<span class="c" title="${r.code} ${c}: μ=${v}" style="background:rgba(${32+166*v|0},${214+29*v|0},${154-47*v|0},${.12+.88*v})">${v.toFixed(2)}</span>`}).join('')).join('')}
function agg(){const e=D.selected.eval,ds=D.output_curves.map(s=>({label:s.label,data:s.points,borderColor:COL[s.label]||'#16D9C4',pointRadius:0,borderWidth:1,borderDash:[3,3],fill:false}));
 ds.push({label:'Agregasi (MAX)',data:e.aggregate,borderColor:'#20D69A',backgroundColor:'rgba(32,214,154,.25)',fill:true,pointRadius:0,borderWidth:2});
 ds.push({label:'Centroid = '+e.crisp,data:[{x:e.crisp,y:0},{x:e.crisp,y:1}],borderColor:'#E9C56B',pointRadius:[0,5],borderWidth:2});
 mk('agg',{type:'line',data:{datasets:ds},options:{parsing:false,scales:{x:{type:'linear',min:0,max:100},y:{min:0,max:1}},plugins:{legend:{position:'bottom'}}}})}
function soon(p){const t={pool:'Candidate Pool',play:'Fuzzy Playground',rules:'Rule Studio',rank:'Ranking Arena',report:'Decision Report',settings:'Settings'}[p];
 view.innerHTML=`<div class="panel soon"><i data-lucide="hammer"></i><h2>${t}</h2><p class="muted">Modul ini dikerjakan pada tahap berikutnya. Endpoint <code>simulate</code> &amp; <code>ranking</code> sudah tersedia di API.</p></div>`;icons()}
async function route(){const p=(location.hash||'#dashboard').slice(1);document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('on',a.dataset.page===p));$('#side').classList.remove('open');
 try{await (pages[p]||(()=>soon(p)))()}catch(e){console.error(e);toast('Gagal memuat: '+e.message);view.innerHTML='<div class="panel"><b>Gagal memuat halaman.</b><br><span class="muted">Detail: '+String(e.message).replace(/</g,'&lt;')+'</span><br><small class="muted">Jika terkait database, buka api/index.php?r=ranking untuk melihat error aslinya.</small></div>'}}
if(pref('fz_mini','0')==='1')$('#side').classList.add('mini');$('#collapse').onclick=()=>{$('#side').classList.toggle('mini');setPref('fz_mini',$('#side').classList.contains('mini')?'1':'0')};$('#burger').onclick=()=>$('#side').classList.toggle('open');
addEventListener('hashchange',route);
addEventListener('keydown',e=>{if(e.ctrlKey&&e.key==='k'){e.preventDefault();$('#q').focus()}});
setInterval(()=>$('#clock').textContent=new Date().toLocaleString('id-ID',{dateStyle:'full',timeStyle:'medium'}),1000);
/* ===== util ===== */
const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const post=async(r,b)=>{const x=await fetch('api/index.php?r='+r,{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':CSRF},body:JSON.stringify(b)});const o=await x.json();if(!x.ok){const e=new Error(o.error||'Error');e.fields=o.fields;throw e}return o};
const debounce=(f,ms)=>{let t;return(...a)=>{clearTimeout(t);t=setTimeout(()=>f(...a),ms)}};
const csvOut=(rows,name)=>{const b=new Blob(['\ufeff'+rows.map(r=>r.map(v=>`"${String(v??'').replace(/"/g,'""')}"`).join(',')).join('\n')],{type:'text/csv'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;a.click()};
const xlsxOut=(rows,name)=>{if(!window.XLSX)return toast('Library Excel belum termuat');const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(rows),'Data');XLSX.writeFile(wb,name)};
const norm=s=>String(s??'').toLowerCase().replace(/[^a-z]/g,'');
const numv=v=>{if(typeof v==='number')return v;if(v==null||v==='')return null;const n=parseFloat(String(v).replace(',','.'));return isNaN(n)?null:n};
const dlg=(html,cls='')=>{document.getElementById('dlg')?.remove();const d=document.createElement('dialog');d.id='dlg';d.className=cls;d.innerHTML=html;document.body.append(d);d.showModal();return d};
const aggChart=(id,e,oc)=>{const ds=oc.map(s=>({label:s.label,data:s.points,borderColor:COL[s.label]||'#16D9C4',pointRadius:0,borderWidth:1,borderDash:[3,3]}));
 ds.push({label:'Agregasi (MAX)',data:e.aggregate,borderColor:'#20D69A',backgroundColor:'rgba(32,214,154,.25)',fill:true,pointRadius:0,borderWidth:2});
 ds.push({label:'Centroid = '+e.crisp,data:[{x:e.crisp,y:0},{x:e.crisp,y:1}],borderColor:'#E9C56B',pointRadius:[0,5],borderWidth:2});
 mk(id,{type:'line',data:{datasets:ds},options:{animation:false,parsing:false,scales:{x:{type:'linear',min:0,max:100},y:{min:0,max:1}},plugins:{legend:{position:'bottom'}}}})};
const radarOf=c=>[c.ipk/4*100,+c.tech_score,+c.micro_score,100-c.sks/24*100];

/* ===== Excel/CSV parser: cocok dengan sheet "DATA KANDIDAT" (Kode Alternatif, Nama Kandidat, IPK, ...) ===== */
function parseSheet(wb){
 const names=[...wb.SheetNames].sort((a,b)=>(norm(b).includes('data'))-(norm(a).includes('data')));
 for(const nm of names){
  const a=XLSX.utils.sheet_to_json(wb.Sheets[nm],{header:1,defval:null,raw:true});
  const hi=a.findIndex(r=>{const h=r.map(norm);return h.some(x=>x.includes('nama'))&&h.some(x=>x.includes('ipk'))&&h.some(x=>x.includes('sks'))});
  if(hi<0)continue; const h=a[hi].map(norm),f=fn=>h.findIndex(fn);
  const ix={nim:f(x=>/^(nim|kode|id)/.test(x)),name:f(x=>x.includes('nama')),program:f(x=>x.includes('prodi')||x.includes('program')),email:f(x=>x.includes('email')),ipk:f(x=>x.includes('ipk')),tech:f(x=>x.includes('teknis')),micro:f(x=>x.includes('micro')),sks:f(x=>x.includes('sks'))};
  if(ix.nim<0)throw new Error('Kolom NIM / Kode Alternatif tidak ditemukan di sheet "'+nm+'"');
  const rows=[];
  for(const r of a.slice(hi+1)){const nim=r[ix.nim],name=r[ix.name],ipk=numv(r[ix.ipk]);
   if(nim==null||name==null||ipk==null){if(rows.length)break;else continue}
   rows.push({nim:String(nim).trim(),name:String(name).trim(),program:ix.program>=0?r[ix.program]:'',email:ix.email>=0?r[ix.email]:'',ipk,tech:numv(r[ix.tech]),micro:numv(r[ix.micro]),sks:numv(r[ix.sks])})}
  if(rows.length)return {rows,sheet:nm};
 }
 throw new Error('Format tidak dikenali. Pastikan ada kolom: Kode/NIM, Nama, IPK, Tes Teknis, Microteaching, SKS.');
}

/* ===== CANDIDATE POOL ===== */
pages.pool=async()=>{
 view.innerHTML='<div class="sk" style="min-height:300px"></div>';
 const {candidates}=await api('candidates');let q='',stf='',sk='rank',dir=1,pg=1,ps=10,vw=pref('fz_view','table');const chk=new Set();
 const cmpf=(x,y)=>{const A=x[sk],B=y[sk],a=+A,b=+B;return (isNaN(a)||isNaN(b)?String(A).localeCompare(String(B)):a-b)*dir};
 const data=()=>candidates.filter(c=>(c.name+c.nim+(c.program||'')).toLowerCase().includes(q)&&(!stf||c.label===stf)).sort(cmpf);
 view.innerHTML=`<div class="hd"><h1>Candidate Pool</h1><p>${candidates.length} kandidat · skor dihitung otomatis oleh mesin fuzzy</p></div>
 <div class="row" style="flex-wrap:wrap"><input id="pq" class="in" placeholder="Cari nama / NIM / prodi…"><select id="pf"><option value="">Semua status</option><option>Sangat Layak</option><option>Layak</option><option>Dipertimbangkan</option><option>Tidak Layak</option></select><button class="ghost" id="vt">${vw==='table'?'Tampilan card':'Tampilan tabel'}</button><button class="ghost" id="tpl">Template</button><button class="ghost" id="exp">Export CSV</button><button class="ghost" id="bd" style="display:none"></button><button class="ghost" id="imp">Upload Excel/CSV</button><button class="btn" id="add" style="padding:9px 18px;margin-left:0">+ Tambah</button><input type="file" id="fi" accept=".xlsx,.xls,.csv" hidden></div><div id="pt"></div><div class="row" id="pgn" style="justify-content:center;margin-top:12px"></div>`;
 const sync=()=>{const b=$('#bd');b.style.display=chk.size?'':'none';b.textContent=`Hapus terpilih (${chk.size})`};
 const draw=()=>{const a=data(),np=Math.max(1,Math.ceil(a.length/ps));pg=Math.min(pg,np);const s=a.slice((pg-1)*ps,pg*ps);
  const th=(k,l)=>`<th data-s="${k}" style="cursor:pointer">${l}${sk===k?(dir>0?' ▲':' ▼'):''}</th>`;
  const bt=c=>`<button class="ghost" data-e="${c.id}">Edit</button> <button class="ghost" data-d="${c.id}">Hapus</button>`;
  $('#pt').innerHTML=vw==='table'?`<div class="panel" style="overflow:auto"><table class="tb"><thead><tr><th><input type="checkbox" id="ca"></th>${th('rank','#')}${th('nim','NIM/Kode')}${th('name','Nama')}${th('ipk','IPK')}${th('tech_score','Teknis')}${th('micro_score','Micro')}${th('sks','SKS')}${th('crisp','Skor')}<th>Status</th><th>Aksi</th></tr></thead><tbody>${s.map(c=>`<tr><td><input type="checkbox" data-k="${c.id}" ${chk.has(c.id)?'checked':''}></td><td class="num">#${c.rank}</td><td>${esc(c.nim)}${c.is_dummy==1?' <span class="badge m">demo</span>':''}</td><td><b>${esc(c.name)}</b><br><small class="muted">${esc(c.program)}</small></td><td class="num">${(+c.ipk).toFixed(2)}</td><td class="num">${+c.tech_score}</td><td class="num">${+c.micro_score}</td><td class="num">${c.sks}</td><td class="num"><b>${c.crisp.toFixed(2)}</b></td><td>${badge(c.label)}</td><td>${bt(c)}</td></tr>`).join('')||'<tr><td colspan="11" class="muted">Tidak ada kandidat.</td></tr>'}</tbody></table></div>`
  :`<div class="rgrid">${s.map(c=>`<div class="panel cc"><div class="row"><span class="av">${esc(ini(c.name))}</span><div><b>${esc(c.name)}</b><br><small class="muted">${esc(c.nim)}</small></div><span style="margin-left:auto">${badge(c.label)}</span></div><div class="row" style="margin:6px 0 0"><span class="num" style="font-size:26px;font-weight:700">${c.crisp.toFixed(2)}</span><small class="muted">rank #${c.rank}</small></div><div class="bar"><i style="width:${c.crisp}%"></i></div><small class="muted">IPK ${(+c.ipk).toFixed(2)} · Teknis ${+c.tech_score} · Micro ${+c.micro_score} · SKS ${c.sks}</small><div class="row" style="margin:10px 0 0">${bt(c)}</div></div>`).join('')||'<p class="muted">Tidak ada kandidat.</p>'}</div>`;
  $('#pgn').innerHTML=`<button class="ghost" id="pp" ${pg<=1?'disabled':''}>‹</button><span class="muted">Halaman ${pg}/${np} · ${a.length} data</span><button class="ghost" id="pn" ${pg>=np?'disabled':''}>›</button><select id="ps">${[10,25,50].map(n=>`<option ${n===ps?'selected':''}>${n}</option>`).join('')}</select>`;
  $('#pp').onclick=()=>{pg--;draw()};$('#pn').onclick=()=>{pg++;draw()};$('#ps').onchange=e=>{ps=+e.target.value;pg=1;draw()};
  const ca=$('#ca');if(ca)ca.onchange=e=>{s.forEach(c=>e.target.checked?chk.add(c.id):chk.delete(c.id));draw();sync()};
 };
 $('#pt').onclick=async e=>{const t=e.target.closest('th[data-s]');if(t){const k=t.dataset.s;dir=sk===k?-dir:1;sk=k;draw();return}
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.e)form(candidates.find(c=>c.id==b.dataset.e));
  if(b.dataset.d&&confirm('Hapus kandidat ini? Data penilaiannya ikut terhapus.')){try{await post('candidate_delete',{id:+b.dataset.d});toast('Kandidat dihapus');pages.pool()}catch(x){toast(x.message)}}};
 $('#pt').onchange=e=>{const k=e.target.dataset.k;if(k){e.target.checked?chk.add(+k):chk.delete(+k);sync()}};
 $('#pq').oninput=e=>{q=e.target.value.toLowerCase();pg=1;draw()};$('#pf').onchange=e=>{stf=e.target.value;pg=1;draw()};
 $('#vt').onclick=e=>{vw=vw==='table'?'card':'table';setPref('fz_view',vw);e.target.textContent=vw==='table'?'Tampilan card':'Tampilan tabel';draw()};
 $('#add').onclick=()=>form(null);$('#imp').onclick=()=>$('#fi').click();
 $('#bd').onclick=async()=>{if(!confirm(`Hapus ${chk.size} kandidat terpilih beserta datanya?`))return;try{await post('candidate_delete',{ids:[...chk]});toast('Kandidat dihapus');pages.pool()}catch(x){toast(x.message)}};
 draw();
 $('#exp').onclick=()=>csvOut([['NIM','Nama','Program','Email','IPK','Teknis','Micro','SKS'],...candidates.map(c=>[c.nim,c.name,c.program,c.email,c.ipk,c.tech_score,c.micro_score,c.sks])],'kandidat.csv');
 $('#tpl').onclick=()=>xlsxOut([['Kode Alternatif','Nama Kandidat','IPK','Nilai Tes Teknis (0-100)','Nilai Microteaching (0-100)','Jumlah Beban SKS'],['A1','Contoh Nama',3.75,85,80,18]],'template_kandidat.xlsx');
 $('#fi').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;if(!window.XLSX)return toast('Library Excel gagal dimuat (cek internet)');
  try{const {rows,sheet}=parseSheet(XLSX.read(await f.arrayBuffer(),{type:'array'}));
   const d=dlg(`<h3>Pratinjau import · sheet "${esc(sheet)}"</h3><p class="muted">${rows.length} baris terbaca. Kandidat dengan NIM/Kode yang sudah ada akan diperbarui.</p><div style="overflow:auto;max-height:260px"><table class="tb"><thead><tr><th>Kode</th><th>Nama</th><th>IPK</th><th>Teknis</th><th>Micro</th><th>SKS</th></tr></thead><tbody>${rows.slice(0,8).map(r=>`<tr><td>${esc(r.nim)}</td><td>${esc(r.name)}</td><td>${r.ipk}</td><td>${r.tech}</td><td>${r.micro}</td><td>${r.sks}</td></tr>`).join('')}</tbody></table></div>${rows.length>8?`<small class="muted">…dan ${rows.length-8} baris lainnya</small>`:''}<div id="ier" class="err"></div><div class="row"><button class="btn" id="go" style="padding:10px 20px">Import ${rows.length} kandidat</button><button class="ghost" id="cx">Batal</button></div>`,'wide');
   $('#cx').onclick=()=>d.close();
   $('#go').onclick=async()=>{try{const o=await post('candidates_import',{rows});if(o.errors.length){$('#ier').innerHTML=`Berhasil: ${o.inserted} baru, ${o.updated} diperbarui. ${o.errors.length} baris dilewati:<br>`+o.errors.slice(0,8).map(x=>`Baris ${x.row} (${esc(x.nim)}): ${esc(x.errors.join(', '))}`).join('<br>');$('#go').remove()}else{d.close();toast(`Import sukses: ${o.inserted} baru, ${o.updated} diperbarui`);pages.pool()}}catch(x){$('#ier').textContent=x.message}};
  }catch(x){toast(x.message)}};
 function form(c){
  const F=[['nim','NIM / Kode','text'],['name','Nama','text'],['program','Program studi','text'],['email','Email','email'],['ipk','IPK (0–4)','number','0.01'],['tech_score','Tes teknis (0–100)','number','0.01'],['micro_score','Microteaching (0–100)','number','0.01'],['sks','Beban SKS (0–24)','number','1']];
  const d=dlg(`<form method="dialog" id="cf"><h3>${c?'Edit':'Tambah'} Kandidat</h3>${F.map(f=>`<label>${f[1]}<input name="${f[0]}" type="${f[2]}" ${f[3]?`step="${f[3]}" min="0"`:''} value="${esc(c?c[f[0]]:'')}" ${['nim','name','ipk','tech_score','micro_score','sks'].includes(f[0])?'required':''}><small class="err" data-err="${f[0]}"></small></label>`).join('')}<div class="row"><button class="btn" style="padding:10px 20px">Simpan</button><button type="button" class="ghost" id="cx">Batal</button></div></form>`);
  $('#cx').onclick=()=>d.close();
  $('#cf').onsubmit=async e=>{e.preventDefault();const o=Object.fromEntries(new FormData(e.target));if(c)o.id=c.id;d.querySelectorAll('[data-err]').forEach(x=>x.textContent='');
   try{await post('candidate_save',o);d.close();toast('Kandidat disimpan');pages.pool()}catch(x){Object.entries(x.fields||{}).forEach(([k,m])=>{const el=d.querySelector(`[data-err="${k}"]`);if(el)el.textContent=m});toast(x.message)}};
 }
};

/* ===== FUZZY PLAYGROUND ===== */
pages.play=async()=>{
 const [cv,cl]=await Promise.all([api('curves'),api('candidates')]);
 const cfg={IPK:['IPK',0,4,.01],TEKNIS:['Tes Teknis',0,100,1],MICRO:['Microteaching',0,100,1],SKS:['Beban SKS',0,24,1]};
 const cur={IPK:3.5,TEKNIS:75,MICRO:70,SKS:18};let crit='IPK',last=null;
 view.innerHTML=`<div class="hd"><h1>Fuzzy Playground</h1><p>Geser slider: PHP menghitung ulang seluruh proses Mamdani secara real-time</p></div>
 <div class="grid g3p"><div class="panel"><h3><i data-lucide="sliders-horizontal"></i>Input</h3><select id="pc" style="width:100%;margin-bottom:12px"><option value="">Simulasi input baru</option>${cl.candidates.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>
 ${Object.entries(cfg).map(([k,v])=>`<label>${v[0]} <b class="num" id="v${k}"></b><input type="range" id="s${k}" min="${v[1]}" max="${v[2]}" step="${v[3]}"></label>`).join('')}
 <div class="panel res"><small class="muted">Output crisp (centroid)</small><div class="big num" id="pcr">–</div><span id="plb"></span><div class="bar"><i id="pcf"></i></div><small class="muted">derajat kesesuaian</small></div></div>
 <div class="panel"><h3><i data-lucide="activity"></i>Fungsi Keanggotaan</h3><div class="row"><select id="pk">${Object.entries(cv.curves).map(([k,v])=>`<option value="${k}">${v.name}</option>`).join('')}</select></div><div class="cv" style="height:220px"><canvas id="pm"></canvas></div><div id="mus" class="num muted" style="margin-top:8px"></div></div>
 <div class="panel"><h3><i data-lucide="list-checks"></i>Rule aktif</h3><div id="prl" style="max-height:330px;overflow:auto"></div></div></div>
 <div class="panel"><h3><i data-lucide="area-chart"></i>Agregasi &amp; Centroid</h3><div class="cv" style="height:240px"><canvas id="pa"></canvas></div></div>`;
 const paint=()=>{const r=last;if(!r)return;
  $('#pcr').textContent=r.crisp.toFixed(2);$('#plb').innerHTML=badge(r.label);$('#pcf').style.width=r.confidence*100+'%';
  $('#mus').innerHTML=Object.entries(r.fuzzification[crit]).map(([l,v])=>`μ ${l} = ${v.toFixed(2)}`).join('<br>');
  const c=cv.curves[crit];
  mk('pm',{type:'line',data:{datasets:[...c.sets.map(s=>({label:s.label,data:s.points,borderColor:COL[s.label],pointRadius:0,borderWidth:2})),{label:'Input = '+cur[crit],data:[{x:cur[crit],y:0},{x:cur[crit],y:1}],borderColor:'#C6F36B',borderDash:[4,3],pointRadius:[0,5]}]},options:{animation:false,parsing:false,scales:{x:{type:'linear',min:c.min,max:c.max},y:{min:0,max:1}},plugins:{legend:{position:'bottom'}}}});
  const act=r.rules.filter(x=>x.strength>0).sort((a,b)=>b.strength-a.strength);
  $('#prl').innerHTML=(act.map(x=>`<div class="rl"><b>${x.code}</b> <small class="muted">IF ${x.conds.map(k=>k.crit+'='+k.set).join(' '+x.operator+' ')} <b style="color:var(--lime)">THEN ${x.output}</b></small><div class="bar"><i style="width:${x.strength*100}%"></i></div><small class="num">α = ${x.strength.toFixed(2)}</small></div>`).join('')||'<p class="muted">Tidak ada rule aktif.</p>')+`<small class="muted">${r.rules.length-act.length} rule tidak aktif</small>`;
  aggChart('pa',r,cv.output_curves)};
 const run=debounce(async()=>{try{last=await post('simulate',cur);paint()}catch(e){toast(e.message)}},80);
 const show=()=>Object.keys(cfg).forEach(k=>{$('#s'+k).value=cur[k];$('#v'+k).textContent=k==='IPK'?(+cur[k]).toFixed(2):cur[k]});
 Object.keys(cfg).forEach(k=>$('#s'+k).oninput=e=>{cur[k]=+e.target.value;$('#pc').value='';show();run()});
 $('#pk').onchange=e=>{crit=e.target.value;paint()};
 $('#pc').onchange=e=>{const c=cl.candidates.find(x=>x.id==e.target.value);if(c){Object.assign(cur,{IPK:+c.ipk,TEKNIS:+c.tech_score,MICRO:+c.micro_score,SKS:+c.sks});show();run()}};
 show();run();icons();
};

/* ===== RULE STUDIO ===== */
pages.rules=async()=>{
 const {rules,criteria}=await api('rules');let q='',fo='';
 const outs=criteria.find(c=>c.output).sets,ins=criteria.filter(c=>!c.output);
 const cards=()=>rules.filter(r=>(r.code+r.output+r.conds.map(c=>c.label+c.crit).join(' ')).toLowerCase().includes(q)&&(!fo||r.output===fo)).map(r=>`<div class="panel rc"><div class="row"><b>RULE ${String(r.id).padStart(3,'0')}</b><span style="margin-left:auto">${badge(r.output)}</span></div>${r.conds.map((c,i)=>`<div class="rr"><em>${i?r.operator:'IF'}</em> ${c.crit} = <b>${c.label}</b></div>`).join('')}<div class="rr"><em>THEN</em> KELAYAKAN = <b>${r.output}</b></div><div class="row" style="margin:12px 0 0"><button class="ghost" data-e="${r.id}">Edit</button><button class="ghost" data-c="${r.id}">Duplikat</button><button class="ghost" data-d="${r.id}">Hapus</button></div></div>`).join('')||'<p class="muted">Tidak ada rule.</p>';
 view.innerHTML=`<div class="hd"><h1>Rule Studio</h1><p>${rules.length} rule aktif · seluruhnya dibaca dari database dan dipakai mesin inferensi</p></div>
 <div class="row" style="flex-wrap:wrap"><input id="rq" class="in" placeholder="Cari rule…"><select id="rf"><option value="">Semua output</option>${outs.map(o=>`<option>${o.label}</option>`).join('')}</select><button class="btn" id="ra" style="padding:9px 18px">+ Tambah Rule</button></div><div class="rgrid" id="rg">${cards()}</div>`;
 $('#rq').oninput=e=>{q=e.target.value.toLowerCase();$('#rg').innerHTML=cards()};$('#rf').onchange=e=>{fo=e.target.value;$('#rg').innerHTML=cards()};
 $('#ra').onclick=()=>builder(null);
 $('#rg').onclick=async e=>{const b=e.target.closest('button');if(!b)return;
  try{if(b.dataset.e)builder(rules.find(r=>r.id==b.dataset.e));
   if(b.dataset.c){await post('rule_duplicate',{id:+b.dataset.c});toast('Rule diduplikasi');pages.rules()}
   if(b.dataset.d&&confirm('Hapus rule ini? Hasil ranking akan berubah.')){await post('rule_delete',{id:+b.dataset.d});toast('Rule dihapus');pages.rules()}}catch(x){toast(x.message)}};
 function builder(r){
  const have=c=>r?.conds.find(k=>k.crit===c.code)?.set_id;
  const d=dlg(`<form id="rf2"><h3>${r?'Edit':'Tambah'} Rule</h3><label>Operator antar kondisi<select name="operator"><option ${r?.operator!=='OR'?'selected':''}>AND</option><option ${r?.operator==='OR'?'selected':''}>OR</option></select></label>
   ${ins.map(c=>`<label>IF ${c.name} =<select name="c_${c.code}"><option value="">— tidak dipakai —</option>${c.sets.map(s=>`<option value="${s.id}" ${have(c)==s.id?'selected':''}>${s.label}</option>`).join('')}</select></label>`).join('')}
   <label>THEN Kelayakan =<select name="out">${outs.map(o=>`<option value="${o.id}" ${r?.output_set_id==o.id?'selected':''}>${o.label}</option>`).join('')}</select></label>
   <div class="panel" id="prev" style="padding:10px"></div><div id="rp" class="muted" style="font-size:12px"></div><small class="err" id="rerr"></small><div class="row"><button class="btn" style="padding:10px 20px">Simpan</button><button type="button" class="ghost" id="cx">Batal</button></div></form>`);
  const f=$('#rf2'),pv=()=>{const o=Object.fromEntries(new FormData(f));const t=ins.filter(c=>o['c_'+c.code]).map((c,i)=>`${i?o.operator:'IF'} ${c.code} = ${c.sets.find(s=>s.id==o['c_'+c.code]).label}`);$('#prev').innerHTML=(t.join('<br>')||'<span class="muted">Pilih minimal satu kondisi</span>')+`<br>THEN KELAYAKAN = <b>${outs.find(s=>s.id==o.out).label}</b>`};
  const rpv=debounce(async()=>{const o=Object.fromEntries(new FormData(f)),conds=ins.map(c=>+o['c_'+c.code]).filter(Boolean);if(!conds.length){$('#rp').textContent='';return}try{const p=await post('rule_preview',{operator:o.operator,conds});$('#rp').innerHTML=`Pratinjau aktivasi: <b>${p.activated}/${p.total}</b> kandidat mengaktifkan rule ini. `+p.top.filter(x=>x.strength>0).map(x=>`${esc(x.name)} (α ${x.strength.toFixed(2)})`).join(', ')}catch(x){}},250);f.onchange=()=>{pv();rpv()};pv();rpv();$('#cx').onclick=()=>d.close();
  f.onsubmit=async e=>{e.preventDefault();const o=Object.fromEntries(new FormData(f));const conds=ins.map(c=>+o['c_'+c.code]).filter(Boolean);
   if(!conds.length){$('#rerr').textContent='Pilih minimal satu kondisi IF';return}
   try{await post('rule_save',{id:r?.id,operator:o.operator,output_set_id:+o.out,conds});d.close();toast('Rule disimpan');pages.rules()}catch(x){$('#rerr').textContent=(x.fields?Object.values(x.fields).join('; '):x.message)}};
 }
};

/* ===== RANKING ARENA ===== */
pages.rank=async()=>{
 const {ranking}=await api('ranking');let q='',st='',pick=[];const top=[ranking[1],ranking[0],ranking[2]].filter(Boolean),CL=['#20D69A','#E9C56B','#16D9C4'];
 view.innerHTML=`<div class="hd"><h1>Ranking Arena</h1><p>Peringkat otomatis dari nilai crisp centroid · klik kandidat untuk membandingkan (maks. 3)</p></div>
 <div class="panel"><div class="pod">${top.map(c=>`<div class="pc r${c.rank}"><span class="rk">#${c.rank}</span><div class="av">${ini(c.name)}</div><b>${esc(c.name)}</b><small>${esc(c.nim)}</small><div class="sc num">${c.crisp.toFixed(2)}</div>${badge(c.label)}</div>`).join('')}</div></div>
 <div class="grid" style="grid-template-columns:1.3fr 1fr;margin-top:16px"><div class="panel"><div class="row"><input id="kq" class="in" placeholder="Cari…"><select id="ks"><option value="">Semua status</option><option>Sangat Layak</option><option>Layak</option><option>Dipertimbangkan</option><option>Tidak Layak</option></select></div><div id="rl"></div></div>
 <div class="panel"><h3><i data-lucide="radar"></i>Perbandingan</h3><div class="cv" style="height:260px"><canvas id="cr"></canvas></div><div id="df" class="muted"></div></div></div>`;
 const list=()=>{$('#rl').innerHTML=ranking.filter(c=>(c.name+c.nim).toLowerCase().includes(q)&&(!st||c.label===st)).map((c,i)=>`<div style="animation-delay:${i*25}ms" class="rkrow ${pick.includes(c.id)?'pick':''}" data-id="${c.id}"><b class="num">#${c.rank}</b><div><b>${esc(c.name)}</b> <small class="muted">${esc(c.nim)}</small><div class="bar"><i style="width:${c.crisp}%"></i></div></div><b class="num">${c.crisp.toFixed(2)}</b>${badge(c.label)}<button class="ghost" data-dt="${c.id}">Detail</button></div>`).join('')||'<p class="muted">Tidak ada data.</p>';
  setTimeout(()=>document.querySelectorAll('#rl .bar i').forEach(i=>i.style.width=i.style.width),0)};
 const cmp=()=>{const P=pick.map(id=>ranking.find(c=>c.id===id));
  mk('cr',{type:'radar',data:{labels:['IPK','Tes Teknis','Microteaching','Beban SKS (kelonggaran)'],datasets:P.map((c,i)=>({label:c.name,data:radarOf(c),borderColor:CL[i],backgroundColor:CL[i]+'33'}))},options:{scales:{r:{min:0,max:100,ticks:{display:false}}},plugins:{legend:{position:'bottom'}}}});
  $('#df').innerHTML=P.length<2?'Pilih 2–3 kandidat dari daftar.':P.slice(1).map(c=>`${esc(P[0].name)} vs ${esc(c.name)}: selisih skor <b class="num">${Math.abs(P[0].crisp-c.crisp).toFixed(2)}</b> (${P[0].crisp>=c.crisp?esc(P[0].name):esc(c.name)} unggul)`).join('<br>')};
 $('#kq').oninput=e=>{q=e.target.value.toLowerCase();list()};$('#ks').onchange=e=>{st=e.target.value;list()};
 $('#rl').onclick=e=>{const dt=e.target.closest('[data-dt]');if(dt){detailDlg(ranking.find(c=>c.id==dt.dataset.dt));return}const r=e.target.closest('.rkrow');if(!r)return;const id=+r.dataset.id;pick=pick.includes(id)?pick.filter(x=>x!==id):[...pick,id].slice(-3);list();cmp()};
 pick=ranking.slice(0,2).map(c=>c.id);list();cmp();icons();
};

/* ===== DECISION REPORT ===== */
pages.report=async()=>{
 const R=await api('report'),S=R.settings,rk=R.ranking,tgl=new Date(R.date).toLocaleDateString('id-ID',{dateStyle:'long'}),rec=rk.filter(c=>['Layak','Sangat Layak'].includes(c.label));
 const fm=n=>String(n).replace('.',',');
 view.innerHTML=`<div class="row noprint"><div class="hd" style="margin:0"><h1>Decision Report</h1></div><span style="margin-left:auto;display:flex;gap:8px"><button class="ghost" id="pr">Cetak</button><button class="ghost" id="pd">Export PDF</button><button class="ghost" id="ec">Export CSV</button><button class="ghost" id="ex">Export Excel</button></span></div>
 <div class="panel paper"><h2 style="margin-top:0;font-size:22px">LAPORAN ${esc((S.title||'SELEKSI ASISTEN LABORATORIUM KOMPUTER').toUpperCase())}</h2><p class="muted">${esc(S.institution||'')} ${S.period?'· '+esc(S.period):''}</p>
 <h2>1. Identitas Evaluasi</h2><table class="tb"><tr><td>Tanggal evaluasi</td><td>${tgl}</td></tr><tr><td>Total kandidat</td><td>${rk.length}</td></tr><tr><td>Metode</td><td>Fuzzy Mamdani (implikasi MIN, agregasi MAX, defuzzifikasi centroid)</td></tr><tr><td>Jumlah rule</td><td>${R.rules.length}</td></tr></table>
 <h2>2. Kriteria &amp; Himpunan Fuzzy</h2><div style="overflow:auto"><table class="tb"><thead><tr><th>Kriteria</th><th>Domain</th><th>Himpunan (tipe; parameter)</th></tr></thead><tbody>${R.criteria.map(c=>`<tr><td>${c.name}${c.output?' (output)':''}</td><td>${c.min}–${c.max}</td><td>${c.sets.map(s=>`${s.label} [${s.type}; ${s.type==='left'||s.type==='right'?[s.a,s.b]:s.type==='tri'?[s.a,s.b,s.c]:[s.a,s.b,s.c,s.d]}]`).join('<br>')}</td></tr>`).join('')}</tbody></table></div>
 <h2>3. Rule Base</h2>${R.rules.map(r=>`<div><b>${r.code}</b>: IF ${r.conds.map(c=>c.crit+' = '+c.label).join(' '+r.operator+' ')} THEN KELAYAKAN = ${r.output}</div>`).join('')}
 <h2>4. Hasil Perhitungan &amp; Ranking</h2><div style="overflow:auto"><table class="tb"><thead><tr><th>#</th><th>Nama</th><th>NIM/Kode</th><th>IPK</th><th>Teknis</th><th>Micro</th><th>SKS</th><th>Skor</th><th>Status</th></tr></thead><tbody>${rk.map(c=>`<tr><td>${c.rank}</td><td>${esc(c.name)}</td><td>${esc(c.nim)}</td><td>${fm(c.ipk)}</td><td>${fm(c.tech_score)}</td><td>${fm(c.micro_score)}</td><td>${c.sks}</td><td><b>${fm(c.crisp.toFixed(2))}</b></td><td>${c.label}</td></tr>`).join('')}</tbody></table></div>
 <h2>5. Detail per Kandidat</h2>${rk.map(c=>`<details><summary>#${c.rank} ${esc(c.name)} — ${fm(c.crisp.toFixed(2))} (${c.label})</summary><p class="muted">Fuzzifikasi: ${Object.entries(c.eval.fuzzification).map(([k,o])=>k+' ['+Object.entries(o).map(([l,v])=>l+' '+fm(v.toFixed(2))).join(', ')+']').join(' · ')}</p><p class="muted">Rule aktif: ${c.eval.rules.filter(x=>x.strength>0).map(x=>x.code+' (α='+fm(x.strength.toFixed(2))+' → '+x.output+')').join(', ')||'—'}</p></details>`).join('')}
 <h2>6. Penjelasan Proses</h2><p>Setiap kandidat difuzzifikasi menjadi derajat keanggotaan (μ) tiap himpunan kriteria. Setiap rule dievaluasi: AND memakai MIN dan OR memakai MAX, menghasilkan kekuatan aktivasi α. Implikasi memotong himpunan output setinggi α (MIN), seluruh hasil digabung dengan MAX (agregasi), lalu defuzzifikasi centroid pada domain 0–100 menghasilkan nilai crisp. Ranking diurutkan dari nilai crisp terbesar.</p>
 <h2>7. Rekomendasi</h2><p>${rec.length?`Kandidat yang direkomendasikan (status Layak/Sangat Layak): <b>${rec.map(c=>esc(c.name)+' ('+fm(c.crisp.toFixed(2))+')').join(', ')}</b>.`:'Belum ada kandidat berstatus Layak.'} Dari ${rk.length} kandidat, ${rk.filter(c=>c.label==='Dipertimbangkan').length} berstatus Dipertimbangkan dan ${rk.filter(c=>c.label==='Tidak Layak').length} Tidak Layak.</p></div>`;
 const tbl=[['Rank','Nama','NIM','IPK','Teknis','Micro','SKS','Skor','Status'],...rk.map(c=>[c.rank,c.name,c.nim,c.ipk,c.tech_score,c.micro_score,c.sks,c.crisp,c.label])];
 $('#pr').onclick=()=>window.print();$('#pd').onclick=()=>pdfOut('Laporan '+(S.title||'Seleksi Asisten Laboratorium')+' - '+tgl,tbl,'laporan_seleksi.pdf',R.rules.map(r=>[r.code,'IF '+r.conds.map(c=>c.crit+' = '+c.label).join(' '+r.operator+' ')+' THEN '+r.output]));$('#ec').onclick=()=>csvOut(tbl,'hasil_seleksi.csv');$('#ex').onclick=()=>xlsxOut(tbl,'hasil_seleksi.xlsx');
};

/* ===== SETTINGS ===== */
pages.settings=async()=>{
 const R=await api('settings'),S=R.settings;
 view.innerHTML=`<div class="hd"><h1>Settings</h1><p>Masuk sebagai ${esc(R.user)}</p></div>
 <div class="grid" style="grid-template-columns:1fr 1fr"><div class="panel"><h3>Identitas Seleksi</h3><form id="f1" style="display:grid;gap:10px"><label>Judul seleksi<input class="in" name="title" style="max-width:none" value="${esc(S.title||'')}"></label><label>Institusi<input class="in" name="institution" style="max-width:none" value="${esc(S.institution||'')}"></label><label>Periode<input class="in" name="period" style="max-width:none" value="${esc(S.period||'')}"></label><button class="btn" style="padding:10px">Simpan</button></form></div>
 <div class="panel"><h3>Ganti Password</h3><form id="f2" style="display:grid;gap:10px"><label>Password lama<input class="in" type="password" name="old" style="max-width:none" required></label><label>Password baru (min. 8)<input class="in" type="password" name="new" style="max-width:none" required minlength="8"></label><button class="btn" style="padding:10px">Ubah password</button></form></div></div>
 <div class="panel" style="margin-top:16px"><h3>Tampilan</h3><div class="row"><label style="display:flex;gap:8px;align-items:center">Tema <select id="th"><option value="dark">Gelap</option><option value="light">Terang</option></select></label><label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="mn"> Sidebar ringkas</label></div><small class="muted">Pintasan: Ctrl+K cari · Alt+1…7 pindah menu</small></div><div class="panel" style="margin-top:16px"><h3>Parameter Himpunan Fuzzy</h3><p class="muted">Perubahan langsung memengaruhi seluruh perhitungan &amp; ranking. Syarat: left/right a&lt;b · tri a&lt;b&lt;c · trap a&lt;b≤c&lt;d.</p><div style="overflow:auto"><table class="tb"><thead><tr><th>Kriteria</th><th>Himpunan</th><th>Tipe</th><th>a</th><th>b</th><th>c</th><th>d</th><th></th></tr></thead><tbody>${R.criteria.flatMap(c=>c.sets.map(s=>`<tr data-id="${s.id}"><td>${c.name}</td><td>${s.label}</td><td>${s.type}</td>${['a','b','c','d'].map(k=>`<td><input class="in" style="width:70px" type="number" step="any" data-k="${k}" value="${s[k]}" ${(['left','right'].includes(s.type)&&['c','d'].includes(k))||(s.type==='tri'&&k==='d')?'disabled':''}></td>`).join('')}<td><button class="ghost">Simpan</button></td></tr>`).join('')).join('')}</tbody></table></div></div>`;
 $('#f1').onsubmit=async e=>{e.preventDefault();try{await post('settings_save',Object.fromEntries(new FormData(e.target)));toast('Pengaturan disimpan')}catch(x){toast(x.message)}};
 $('#th').value=pref('fz_theme','dark');$('#th').onchange=e=>{setPref('fz_theme',e.target.value);document.documentElement.dataset.theme=e.target.value;toast('Tema diubah')};$('#mn').checked=pref('fz_mini','0')==='1';$('#mn').onchange=e=>{setPref('fz_mini',e.target.checked?'1':'0');$('#side').classList.toggle('mini',e.target.checked)};
 $('#f2').onsubmit=async e=>{e.preventDefault();try{await post('password',Object.fromEntries(new FormData(e.target)));toast('Password diubah');e.target.reset()}catch(x){toast(x.message)}};
 view.querySelectorAll('tr[data-id] button').forEach(b=>b.onclick=async()=>{const tr=b.closest('tr'),o={id:+tr.dataset.id};tr.querySelectorAll('input').forEach(i=>o[i.dataset.k]=+i.value);try{await post('set_save',o);toast('Himpunan fuzzy diperbarui')}catch(x){toast(x.message)}});
};

/* ===== util tambahan: PDF, detail, notifikasi, pencarian global, shortcut, health ===== */
const pdfOut=(title,rows,name,extra)=>{const J=window.jspdf;if(!J||!J.jsPDF){toast('Library PDF belum termuat, memakai dialog cetak');return window.print()}
 const d=new J.jsPDF();d.setFontSize(13);d.text(title,14,16);d.autoTable({head:[rows[0]],body:rows.slice(1),startY:22,styles:{fontSize:8}});
 if(extra&&extra.length)d.autoTable({head:[['Rule','Aturan']],body:extra,startY:d.lastAutoTable.finalY+10,styles:{fontSize:8}});d.save(name)};
const detailDlg=async c=>{if(!c)return;try{const r=await post('simulate',{IPK:c.ipk,TEKNIS:c.tech_score,MICRO:c.micro_score,SKS:c.sks});
 const d=dlg(`<h3>${esc(c.name)} <small class="muted">${esc(c.nim)}</small></h3><div class="num" style="font-size:34px;color:var(--em)">${r.crisp.toFixed(2)}</div>${badge(r.label)}<h4 style="margin:12px 0 4px">Fuzzifikasi</h4>${Object.entries(r.fuzzification).map(([k,o])=>`<div><b>${k}</b>: ${Object.entries(o).map(([l,v])=>`μ ${l} = ${v.toFixed(2)}`).join(' · ')}</div>`).join('')}<h4 style="margin:12px 0 4px">Rule aktif</h4>${r.rules.filter(x=>x.strength>0).map(x=>`<div>${x.code} → ${x.output} (α = ${x.strength.toFixed(2)})</div>`).join('')||'—'}<div class="row" style="margin-top:14px"><button class="ghost" id="cx">Tutup</button></div>`,'wide');$('#cx').onclick=()=>d.close()}catch(e){toast(e.message)}};
$('#bell').onclick=()=>{const n=$('#np');n.hidden=!n.hidden;if(!n.hidden){n.innerHTML=NOTES.length?NOTES.map(x=>`<div>${esc(x.m)}<br><small>${x.t.toLocaleTimeString('id-ID')}</small></div>`).join(''):'<small>Belum ada notifikasi.</small>';$('#bc').hidden=true;$('#bc').textContent='0'}};
$('#q').addEventListener('input',debounce(async e=>{const v=e.target.value.trim().toLowerCase(),box=$('#sr');if(!v){box.hidden=true;return}
 try{const {ranking}=await api('ranking');const r=ranking.filter(c=>(c.name+c.nim).toLowerCase().includes(v)).slice(0,6);box.innerHTML=r.map(c=>`<div class="sri" data-id="${c.id}"><b>${esc(c.name)}</b> <small class="muted">${esc(c.nim)} · #${c.rank} · ${c.crisp.toFixed(2)}</small></div>`).join('')||'<small class="muted">Tidak ditemukan</small>';box.hidden=false}catch(x){}},250));
$('#sr').onclick=e=>{const r=e.target.closest('.sri');if(!r)return;$('#sr').hidden=true;$('#q').value='';sel=+r.dataset.id;if((location.hash||'#dashboard')==='#dashboard')pages.dashboard();else location.hash='#dashboard'};
document.addEventListener('click',e=>{if(!e.target.closest('.search'))$('#sr').hidden=true;if(!e.target.closest('.bellw'))$('#np').hidden=true});
addEventListener('keydown',e=>{if(e.altKey&&/^[1-7]$/.test(e.key)){e.preventDefault();location.hash='#'+['dashboard','pool','play','rules','rank','report','settings'][e.key-1]}if(e.key==='Escape'){$('#sr').hidden=true;$('#np').hidden=true}});
api('health').then(h=>{$('#st-db').textContent=h.db?'connected':'error';$('#st-en').textContent=h.engine?`ready · ${h.rules} rule`:'tidak ada rule'}).catch(()=>{$('#st-db').textContent='error';$('#st-db').style.color='#ff7b7b'});

route();
