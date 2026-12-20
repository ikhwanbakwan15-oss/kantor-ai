// Kantor AI — aplikasi kantor bersama + AI Agent (template cerdas lokal).
// Node murni tanpa dependensi. Data: satu file JSON di DATA_DIR.
const http = require('http'), fs = require('fs'), path = require('path');
const crypto = require('crypto');
const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const PUBLIC = path.join(__dirname, 'public');

const AGENTS = [
  { id:'strategi', name:'Agen Strategi', role:'Rencana & ide bisnis', emoji:'🧭', color:'#2563eb' },
  { id:'konten', name:'Agen Konten', role:'Caption, naskah, hook video', emoji:'🎬', color:'#db2777' },
  { id:'admin', name:'Agen Admin', role:'Surat, pengumuman, notulen', emoji:'🗂️', color:'#059669' },
  { id:'jualan', name:'Agen Jualan', role:'Promo & balas pelanggan', emoji:'🛒', color:'#d97706' },
  { id:'riset', name:'Agen Riset', role:'Ringkasan & perbandingan', emoji:'🔎', color:'#7c3aed' },
];

let db;
function load(){ try{ db = JSON.parse(fs.readFileSync(DB_FILE,'utf8')); }
  catch{ db = { office:null, users:[], invites:[], tasks:[], activity:[], sessions:{} }; save(); } }
function save(){ fs.mkdirSync(DATA_DIR,{recursive:true}); fs.writeFileSync(DB_FILE, JSON.stringify(db,null,2)); }
load();
const id = () => crypto.randomBytes(8).toString('hex');
const hash = (pw,salt) => crypto.scryptSync(pw, salt, 64).toString('hex');
function setPw(u,pw){ u.salt = crypto.randomBytes(16).toString('hex'); u.pw = hash(pw,u.salt); }
function checkPw(u,pw){ return u.pw === hash(pw,u.salt); }
function log(user, text){ db.activity.unshift({ id:id(), at:Date.now(), user:user?user.name:'Sistem', text });
  db.activity = db.activity.slice(0,200); }
function sessionUser(req){ const m = /(?:^|;\s*)sid=([a-f0-9]+)/.exec(req.headers.cookie||'');
  if(!m) return null; const uid = db.sessions[m[1]]; if(!uid) return null;
  const u = db.users.find(x=>x.id===uid); if(u){ u.lastActive = Date.now(); } return u||null; }
function send(res, code, obj, headers={}){ const b = JSON.stringify(obj);
  res.writeHead(code, {'Content-Type':'application/json; charset=utf-8', ...headers}); res.end(b); }
function body(req){ return new Promise(r=>{ let d=''; req.on('data',c=>d+=c); req.on('end',()=>{
  try{ r(JSON.parse(d||'{}')); }catch{ r({}); } }); }); }
function publicUser(u){ return { id:u.id, name:u.name, role:u.role, lastActive:u.lastActive||null,
  contributions: db.tasks.filter(t=>t.createdBy===u.name).length +
    db.activity.filter(a=>a.user===u.name).length }; }

// --- AI Agent lokal berbasis template cerdas (bukan API AI eksternal) ---
function agentWork(agent, instruction){
  const t = instruction.trim(); const low = t.toLowerCase();
  const head = `${agent.emoji} ${agent.name} selesai mengerjakan arahan:\n"${t}"\n`;
  if(/caption|hashtag|posting|tiktok|instagram|reels|shorts/.test(low))
    return head + `\nCaption siap salin:\n${t.replace(/^(buatkan|buat|tolong)\s*/i,'')} — hasilnya nyata, prosesnya jujur. Yang mau coba, tulis MAU di komentar!\n\n#KantorAI #KontenHarian #FYP #BelajarBareng\n\nHook 3 detik pertama: tampilkan hasil akhirnya dulu, baru prosesnya.`;
  if(/naskah|skrip|video|drama|cerita/.test(low))
    return head + `\nKerangka naskah 60 detik:\n0–3 dtk: Hook konflik paling kuat dari "${t}".\n3–20 dtk: Kenalkan tokoh & masalahnya.\n20–45 dtk: Masalah membesar, satu kejutan.\n45–55 dtk: Pilihan sulit tokoh.\n55–60 dtk: Cliffhanger + ajakan komentar "LANJUT".`;
  if(/surat|pengumuman|email|notulen|proposal|undangan/.test(low))
    return head + `\nDraf dokumen:\n\nAssalamualaikum warahmatullahi wabarakatuh,\n\nDengan hormat, kami sampaikan perihal: ${t}. Mohon perhatian dan tindak lanjut dari pihak terkait pada kesempatan pertama.\n\nAtas perhatian Bapak/Ibu, kami ucapkan terima kasih.\n\nHormat kami,\n${db.office?db.office.name:'Kantor AI'}`;
  if(/jual|promo|harga|pelanggan|produk|diskon/.test(low))
    return head + `\nTeks promo siap pakai:\n🔥 ${t} 🔥\nStok terbatas, yang cepat yang dapat. Tulis MAU di komentar atau chat sekarang, kami balas satu-satu.\n\nBalasan pelanggan: "Halo Kak, terima kasih sudah bertanya. Barangnya ready, bisa kirim hari ini. Mau saya bantu proses sekarang?"`;
  if(/riset|banding|ringkas|analisis|data/.test(low))
    return head + `\nRingkasan riset awal:\n• Topik: ${t}\n• Yang perlu dicek: harga/biaya, syarat, risiko, dan bukti pembayaran/pengguna asli.\n• Langkah berikut: kumpulkan 3 sumber resmi, bandingkan, lalu putuskan yang paling aman dan cepat hasilnya.\nCatatan: ini kerangka awal dari template lokal, verifikasi angka ke sumber resmi sebelum keputusan besar.`;
  return head + `\nRencana kerja:\n1. Tujuan: ${t}\n2. Langkah pertama hari ini: siapkan bahan & tentukan hasil akhir yang terlihat.\n3. Kerjakan bagian terkecil dulu (maks. 30 menit), lalu periksa hasilnya.\n4. Catat kendala, minta bantuan anggota lain bila macet.\n5. Tandai selesai di papan tugas + tulis hasil akhirnya agar terlihat semua.`;
}

const MIME = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css',
  '.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};

const server = http.createServer(async (req,res)=>{
  const url = new URL(req.url, 'http://x'); const p = url.pathname;
  try{
    if(p.startsWith('/api/')){
      const me = sessionUser(req);
      if(p==='/api/state' && req.method==='GET'){
        if(!db.office) return send(res,200,{setup:true});
        if(!me) return send(res,200,{setup:false, office:db.office.name, user:null});
        return send(res,200,{ setup:false, office:db.office.name, user:publicUser(me),
          agents:AGENTS, members:db.users.map(publicUser),
          invites: me.role==='owner' ? db.invites.filter(i=>!i.usedBy) : [],
          tasks:db.tasks, activity:db.activity.slice(0,50) });
      }
      const b = await body(req);
      if(p==='/api/setup' && req.method==='POST'){
        if(db.office) return send(res,400,{error:'Kantor sudah dibuat. Silakan masuk.'});
        if(!b.office||!b.name||!b.password||b.password.length<4)
          return send(res,400,{error:'Isi nama kantor, nama Anda, dan kata sandi minimal 4 karakter.'});
        db.office = { name:b.office.trim() };
        const u = { id:id(), name:b.name.trim(), role:'owner', lastActive:Date.now() };
        setPw(u,b.password); db.users.push(u); log(u,'membuat kantor '+db.office.name);
        const sid = id()+id(); db.sessions[sid]=u.id; save();
        return send(res,200,{ok:true},{'Set-Cookie':`sid=${sid}; HttpOnly; Path=/; Max-Age=2592000; SameSite=Lax${process.env.NODE_ENV==='production'?'; Secure':''}`});
      }
      if(p==='/api/join' && req.method==='POST'){
        const code = String(b.code||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
        const inv = db.invites.find(i=>i.code.replace('-','')===code && !i.usedBy);
        if(!inv) return send(res,400,{error:'Kode undangan tidak ditemukan atau sudah dipakai.'});
        if(!b.name||!b.password||b.password.length<4)
          return send(res,400,{error:'Isi nama Anda dan kata sandi minimal 4 karakter.'});
        if(db.users.some(u=>u.name.toLowerCase()===b.name.trim().toLowerCase()))
          return send(res,400,{error:'Nama itu sudah dipakai anggota lain. Tambahkan nama belakang.'});
        const u = { id:id(), name:b.name.trim(), role:'member', lastActive:Date.now() };
        setPw(u,b.password); db.users.push(u); inv.usedBy=u.name; log(u,'bergabung ke kantor');
        const sid = id()+id(); db.sessions[sid]=u.id; save();
        return send(res,200,{ok:true},{'Set-Cookie':`sid=${sid}; HttpOnly; Path=/; Max-Age=2592000; SameSite=Lax${process.env.NODE_ENV==='production'?'; Secure':''}`});
      }
      if(p==='/api/login' && req.method==='POST'){
        const u = db.users.find(x=>x.name.toLowerCase()===String(b.name||'').trim().toLowerCase());
        if(!u || !checkPw(u,String(b.password||'')))
          return send(res,400,{error:'Nama atau kata sandi salah.'});
        u.lastActive=Date.now(); const sid=id()+id(); db.sessions[sid]=u.id; save();
        return send(res,200,{ok:true},{'Set-Cookie':`sid=${sid}; HttpOnly; Path=/; Max-Age=2592000; SameSite=Lax${process.env.NODE_ENV==='production'?'; Secure':''}`});
      }
      if(!me) return send(res,401,{error:'Silakan masuk dulu.'});
      if(p==='/api/logout'){ const m=/(?:^|;\s*)sid=([a-f0-9]+)/.exec(req.headers.cookie||'');
        if(m) delete db.sessions[m[1]]; save();
        return send(res,200,{ok:true},{'Set-Cookie':'sid=; HttpOnly; Path=/; Max-Age=0'}); }
      if(p==='/api/invite' && req.method==='POST'){
        if(me.role!=='owner') return send(res,403,{error:'Hanya pemilik yang bisa membuat kode undangan.'});
        const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let code='';
        for(let i=0;i<8;i++){ if(i===4) code+='-'; code+=chars[crypto.randomInt(chars.length)]; }
        db.invites.push({code, createdBy:me.name, at:Date.now(), usedBy:null});
        log(me,'membuat kode undangan'); save(); return send(res,200,{ok:true,code});
      }
      if(p==='/api/invite/revoke' && req.method==='POST'){
        if(me.role!=='owner') return send(res,403,{error:'Hanya pemilik.'});
        db.invites = db.invites.filter(i=>i.code!==b.code); save(); return send(res,200,{ok:true});
      }
      if(p==='/api/member/remove' && req.method==='POST'){
        if(me.role!=='owner') return send(res,403,{error:'Hanya pemilik.'});
        const u = db.users.find(x=>x.id===b.id);
        if(!u||u.role==='owner') return send(res,400,{error:'Anggota tidak bisa dikeluarkan.'});
        db.users = db.users.filter(x=>x.id!==b.id);
        for(const k of Object.keys(db.sessions)) if(db.sessions[k]===b.id) delete db.sessions[k];
        log(me,'mengeluarkan anggota '+u.name); save(); return send(res,200,{ok:true});
      }
      if(p==='/api/task' && req.method==='POST'){
        if(!b.title||!b.title.trim()) return send(res,400,{error:'Judul tugas kosong.'});
        const agent = AGENTS.find(a=>a.id===b.assignee);
        const t = { id:id(), title:b.title.trim(), detail:(b.detail||'').trim(),
          assignee: agent?agent.name:(b.assignee||'Semua'), status:'baru',
          createdBy:me.name, at:Date.now(), result:null };
        if(agent){ t.status='selesai'; t.result=agentWork(agent, b.detail||b.title);
          log(me,`memberi arahan ke ${agent.name}: ${t.title}`); }
        else log(me,'membuat tugas: '+t.title);
        db.tasks.unshift(t); save(); return send(res,200,{ok:true,task:t});
      }
      if(p==='/api/task/status' && req.method==='POST'){
        const t = db.tasks.find(x=>x.id===b.id); if(!t) return send(res,404,{error:'Tugas tidak ada.'});
        if(!['baru','dikerjakan','selesai'].includes(b.status)) return send(res,400,{error:'Status salah.'});
        t.status=b.status; log(me,`mengubah tugas "${t.title}" menjadi ${b.status}`); save();
        return send(res,200,{ok:true});
      }
      if(p==='/api/task/delete' && req.method==='POST'){
        const t = db.tasks.find(x=>x.id===b.id);
        if(t && me.role!=='owner' && t.createdBy!==me.name)
          return send(res,403,{error:'Hanya pembuat tugas atau pemilik yang bisa menghapus.'});
        db.tasks = db.tasks.filter(x=>x.id!==b.id); save(); return send(res,200,{ok:true});
      }
      return send(res,404,{error:'Tidak ditemukan.'});
    }
    // statis
    let file = p==='/' ? '/index.html' : p;
    const fp = path.join(PUBLIC, path.normalize(file));
    if(!fp.startsWith(PUBLIC) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()){
      res.writeHead(404); return res.end('Tidak ditemukan'); }
    res.writeHead(200, {'Content-Type':MIME[path.extname(fp)]||'application/octet-stream',
      'Cache-Control': file==='/sw.js' ? 'no-cache' : 'public, max-age=3600'});
    fs.createReadStream(fp).pipe(res);
  }catch(e){ send(res,500,{error:'Kesalahan server: '+e.message}); }
});
server.listen(PORT, ()=>console.log('Kantor AI jalan di port '+PORT));
