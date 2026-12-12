export function adminHtml(): string {
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>WiFiDrop Admin</title>
<style>
:root{color-scheme:dark}
*{box-sizing:border-box}
html,body{margin:0;min-height:100%}
body{background:#0e1218;color:#e6ebf2;font:14px/1.5 Inter,system-ui,"Segoe UI",Roboto,sans-serif;
 background-image:radial-gradient(900px 700px at 15% -10%,rgba(124,140,248,.12),transparent 60%),
 radial-gradient(700px 600px at 100% 0%,rgba(94,234,212,.07),transparent 55%);background-attachment:fixed}
a{color:#a5b4fc}
.muted{color:#8b95a6}
.mono{font-family:ui-monospace,Consolas,monospace}
.hide{display:none!important}

.shell{display:flex;min-height:100vh}
.side{position:fixed;inset:0 auto 0 0;width:238px;display:flex;flex-direction:column;gap:18px;
 padding:22px 16px;background:linear-gradient(160deg,#151b23,#0f141a);border-right:1px solid rgba(255,255,255,.05);
 box-shadow:12px 0 30px rgba(0,0,0,.35)}
.brand{display:flex;align-items:center;gap:11px;padding:2px 6px 12px}
.brand .mark{width:40px;height:40px;flex:none;filter:drop-shadow(4px 4px 9px rgba(0,0,0,.6))}
.brand b{display:block;font-size:16px;letter-spacing:-.02em}
.brand span{display:block;font-size:10px;letter-spacing:.2em;text-transform:uppercase;color:#6d7889}
nav{display:flex;flex-direction:column;gap:3px;flex:1}
.nav{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:none;border:0;cursor:pointer;
 color:#93a0b3;padding:9px 11px;border-radius:11px;font:inherit;font-size:13px;transition:.15s}
.nav svg{width:17px;height:17px;flex:none;opacity:.8}
.nav:hover{background:rgba(255,255,255,.035);color:#e6ebf2}
.nav.on{color:#fff;background:linear-gradient(145deg,#1c2330,#141a22);
 box-shadow:inset 4px 4px 9px rgba(0,0,0,.55),inset -3px -3px 8px rgba(255,255,255,.035)}
.nav.on svg{color:#7dd3fc;opacity:1}
.nav .count{margin-left:auto;font-size:10px;background:#233042;color:#a5b4fc;border-radius:99px;padding:1px 7px}
.side-foot{border-top:1px solid rgba(255,255,255,.06);padding-top:14px}
.who{display:flex;align-items:center;gap:10px;margin-bottom:11px}
.avatar{width:32px;height:32px;border-radius:10px;display:grid;place-items:center;font-weight:700;font-size:13px;
 background:linear-gradient(145deg,#6d7cf6,#4f5bd0);box-shadow:3px 3px 8px rgba(0,0,0,.5),-2px -2px 6px rgba(255,255,255,.05)}
.who b{display:block;font-size:12.5px}
.who span{display:block;font-size:10.5px;color:#7f8b9d;text-transform:capitalize}

.main{margin-left:238px;width:calc(100% - 238px);padding:26px 30px 70px;max-width:1180px}
.topbar{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin-bottom:20px;flex-wrap:wrap}
.topbar h1{margin:0;font-size:21px;letter-spacing:-.02em}
.topbar p{margin:3px 0 0;font-size:12.5px;color:#7f8b9d}
.top-actions{display:flex;align-items:center;gap:12px}
.paused-banner{margin:0 0 18px;padding:12px 16px;border-radius:12px;font-size:12.5px;
 border:1px solid rgba(251,191,36,.35);background:rgba(251,191,36,.1);color:#fcd34d}
.live{display:inline-flex;align-items:center;gap:7px;font-size:11px;color:#6ee7b7;
 border:1px solid rgba(52,211,153,.25);background:rgba(52,211,153,.08);border-radius:99px;padding:5px 11px}
.live i{width:6px;height:6px;border-radius:50%;background:#34d399;box-shadow:0 0 0 4px rgba(52,211,153,.14);animation:pulse 2s infinite}
@keyframes pulse{50%{opacity:.45}}
.switch{display:inline-flex;align-items:center;gap:8px;font-size:11.5px;color:#93a0b3;cursor:pointer;user-select:none}
.switch input{display:none}
.switch span{width:34px;height:19px;border-radius:99px;background:#161d26;position:relative;transition:.15s;
 box-shadow:inset 2px 2px 5px rgba(0,0,0,.6),inset -1px -1px 3px rgba(255,255,255,.03)}
.switch span:after{content:"";position:absolute;left:2px;top:2px;width:15px;height:15px;border-radius:50%;
 background:#39465a;transition:.15s}
.switch input:checked+span{background:#1f3b36}
.switch input:checked+span:after{left:17px;background:#34d399;box-shadow:0 0 8px rgba(52,211,153,.5)}

.card{background:linear-gradient(145deg,#1a212b,#12171e);border:1px solid rgba(255,255,255,.045);border-radius:18px;
 box-shadow:9px 9px 22px rgba(0,0,0,.5),-6px -6px 16px rgba(255,255,255,.028);padding:18px}
.card h3{margin:0 0 3px;font-size:13.5px}
.card .sub{font-size:11.5px;color:#7f8b9d;margin:0 0 14px}
.grid{display:grid;gap:12px}
.g4{grid-template-columns:repeat(4,1fr)}
.g2{grid-template-columns:repeat(2,1fr)}
@media(max-width:980px){.g4{grid-template-columns:repeat(2,1fr)}.g2{grid-template-columns:1fr}}
@media(max-width:560px){.g4{grid-template-columns:1fr}}

.stat{border-radius:16px;padding:15px 16px;background:linear-gradient(145deg,#12171e,#181e27);
 box-shadow:inset 5px 5px 12px rgba(0,0,0,.55),inset -4px -4px 10px rgba(255,255,255,.03);position:relative;overflow:hidden}
.stat:after{content:"";position:absolute;right:-22px;top:-22px;width:70px;height:70px;border-radius:50%;
 background:radial-gradient(circle,rgba(124,140,248,.16),transparent 70%)}
.stat .v{font-size:26px;font-weight:650;letter-spacing:-.03em;line-height:1.1}
.stat .l{font-size:10px;text-transform:uppercase;letter-spacing:.12em;color:#7f8b9d;margin-top:4px}
.stat .h{font-size:11px;color:#5f6b7d;margin-top:6px}
.stat.cyan .v{color:#67e8f9}.stat.green .v{color:#6ee7b7}.stat.amber .v{color:#fcd34d}.stat.violet .v{color:#c4b5fd}

.pill{display:inline-block;font-size:10px;letter-spacing:.06em;text-transform:uppercase;padding:2px 8px;border-radius:99px;
 border:1px solid rgba(255,255,255,.08);color:#9aa7ba;background:rgba(255,255,255,.03)}
.pill.ok{color:#6ee7b7;border-color:rgba(52,211,153,.25);background:rgba(52,211,153,.08)}
.pill.warn{color:#fcd34d;border-color:rgba(251,191,36,.25);background:rgba(251,191,36,.08)}
.pill.bad{color:#fda4af;border-color:rgba(251,113,133,.28);background:rgba(251,113,133,.08)}
.pill.role{color:#a5b4fc;border-color:rgba(124,140,248,.28);background:rgba(124,140,248,.08)}

.toolbar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:12px}
.toolbar .grow{flex:1;min-width:160px}
input,select{width:100%;border:1px solid rgba(255,255,255,.05);border-radius:11px;background:linear-gradient(145deg,#10151b,#161c24);
 color:#e6ebf2;padding:10px 12px;outline:none;font:inherit;font-size:12.5px;
 box-shadow:inset 5px 5px 11px rgba(0,0,0,.5),inset -3px -3px 8px rgba(255,255,255,.025)}
input:focus,select:focus{border-color:rgba(124,140,248,.55)}
input::placeholder{color:#5f6b7d}
label.f{display:block;font-size:11px;color:#9aa7ba;margin:10px 0 5px}
button{font:inherit}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:1px solid rgba(255,255,255,.07);
 border-radius:11px;padding:9px 14px;font-weight:600;font-size:12.5px;cursor:pointer;color:#fff;
 background:linear-gradient(145deg,#6d7cf6,#5563dd);box-shadow:5px 5px 12px rgba(0,0,0,.45),-3px -3px 9px rgba(255,255,255,.04)}
.btn:hover{filter:brightness(1.08)}
.btn:disabled{opacity:.45;cursor:not-allowed;filter:none}
.btn.ghost{background:linear-gradient(145deg,#1b222c,#141a21);color:#cfd8e5;
 box-shadow:5px 5px 12px rgba(0,0,0,.45),-3px -3px 9px rgba(255,255,255,.028)}
.btn.danger{background:linear-gradient(145deg,#e4586f,#c23f55)}
.btn.small{padding:6px 10px;font-size:11.5px;border-radius:9px}
.btn.link{background:none;box-shadow:none;border:0;color:#93c5fd;padding:4px 6px;font-weight:500}
.btn.link:hover{text-decoration:underline}

.table-wrap{overflow:auto;border-radius:13px;border:1px solid rgba(255,255,255,.04)}
table{width:100%;border-collapse:collapse;font-size:12px;white-space:nowrap}
th{text-align:left;font-size:10px;letter-spacing:.1em;text-transform:uppercase;color:#6f7b8d;font-weight:600;
 padding:9px 11px;border-bottom:1px solid rgba(255,255,255,.06);background:rgba(255,255,255,.015);position:sticky;top:0}
td{padding:9px 11px;border-bottom:1px solid rgba(255,255,255,.035);vertical-align:middle;color:#c6cfdb}
tr:last-child td{border-bottom:0}
tbody tr:hover{background:rgba(255,255,255,.018)}
td.ip{font-family:ui-monospace,Consolas,monospace;color:#dbe4f0}
td .sub{display:block;font-size:10.5px;color:#6f7b8d;max-width:240px;overflow:hidden;text-overflow:ellipsis}
.dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#3d4a5e;margin-right:6px;vertical-align:1px}
.dot.on{background:#34d399;box-shadow:0 0 0 3px rgba(52,211,153,.14)}
.empty{padding:30px 14px;text-align:center;color:#6f7b8d;font-size:12.5px}

.chart{width:100%;height:180px;display:block}
.legend{display:flex;gap:16px;font-size:11px;color:#8b95a6;margin-top:2px}
.legend i{display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:5px;vertical-align:0}
.hr{height:1px;background:rgba(255,255,255,.06);margin:16px 0}
.kv{display:flex;justify-content:space-between;gap:14px;padding:8px 0;font-size:12.5px;border-bottom:1px solid rgba(255,255,255,.04)}
.kv:last-child{border-bottom:0}
.kv span{color:#8b95a6}
.code{font-family:ui-monospace,Consolas,monospace;background:#0c1016;border:1px solid rgba(255,255,255,.07);
 border-radius:10px;padding:11px 13px;word-break:break-all;font-size:12.5px;letter-spacing:.09em;margin-top:8px}
.toast{position:fixed;right:20px;bottom:20px;z-index:99;max-width:340px;padding:12px 15px;border-radius:12px;
 background:#18202a;border:1px solid rgba(255,255,255,.08);box-shadow:0 12px 34px rgba(0,0,0,.55);
 font-size:12.5px;opacity:0;transform:translateY(10px);transition:.2s;pointer-events:none}
.toast.show{opacity:1;transform:none}
.toast.ok{border-color:rgba(52,211,153,.35)}
.toast.err{border-color:rgba(251,113,133,.4)}

.auth{min-height:100vh;display:grid;place-items:center;padding:24px}
.auth-card{width:100%;max-width:440px;background:linear-gradient(150deg,#1a212b,#11161d);
 border:1px solid rgba(255,255,255,.05);border-radius:22px;padding:26px;
 box-shadow:16px 16px 40px rgba(0,0,0,.6),-8px -8px 24px rgba(255,255,255,.025)}
.auth-brand{display:flex;align-items:center;gap:12px;margin-bottom:6px}
.auth-brand .mark{width:46px;height:46px}
.auth-brand b{font-size:18px;letter-spacing:-.02em}
.auth h2{margin:16px 0 4px;font-size:17px}
.auth p{font-size:12.5px;color:#8b95a6;margin:0}
.err{color:#fda4af;font-size:12.5px;margin-top:10px;min-height:17px}
.hint{font-size:11.5px;color:#7f8b9d;margin-top:10px;line-height:1.55}
.row{display:flex;gap:9px;flex-wrap:wrap}
.row>*{flex:1}
.mt{margin-top:14px}

@media(max-width:860px){
 .side{position:static;width:100%;height:auto;flex-direction:column;padding:14px 14px 8px;border-right:0;border-bottom:1px solid rgba(255,255,255,.06)}
 .brand{padding-bottom:4px}
 nav{flex-direction:row;overflow-x:auto;gap:5px;padding-bottom:6px}
 .nav{width:auto;white-space:nowrap;padding:7px 10px}
 .nav .count{display:none}
 .side-foot{display:none}
 .main{margin-left:0;width:100%;padding:18px 14px 60px}
 .shell{display:block}
 .g4{grid-template-columns:repeat(2,1fr)}
}
</style></head>
<body>
<div id="app"></div>
<div id="toast" class="toast"></div>
<script>
(function(){
  var app = document.getElementById('app');
  var toastEl = document.getElementById('toast');
  var me = null;
  var data = null;
  var tab = 'overview';
  var auto = true;
  var timer = null;
  var pollTimer = null;
  var current = null;
  var search = '';
  var onlineOnly = false;

  var ICONS = {
    overview:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>',
    connections:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M5 12a7 7 0 0 1 14 0"/><path d="M8.5 12a3.5 3.5 0 0 1 7 0"/><circle cx="12" cy="17" r="1.4"/></svg>',
    rooms:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 20V7l8-4 8 4v13"/><path d="M9 20v-6h6v6"/></svg>',
    access:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
    admins:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="9" cy="8" r="3"/><path d="M3.5 20a5.5 5.5 0 0 1 11 0"/><path d="M16 5.5a3 3 0 0 1 0 5.5"/><path d="M18 14.5a5 5 0 0 1 3 4.5"/></svg>',
    audit:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M5 4h14v16H5z"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
    account:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>'
  };

  var NAV = [
    {id:'overview', label:'Overview', icon:'overview'},
    {id:'connections', label:'Connections', icon:'connections'},
    {id:'rooms', label:'Rooms', icon:'rooms'},
    {id:'access', label:'Access control', icon:'access'},
    {id:'admins', label:'Admins & roles', icon:'admins', owner:true},
    {id:'audit', label:'Audit log', icon:'audit', viewer:true},
    {id:'account', label:'My account', icon:'account'}
  ];

  function mark(size){
    return '<svg class="mark" width="'+size+'" height="'+size+'" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">'+
      '<defs><linearGradient id="g'+size+'" x1="10" y1="6" x2="54" y2="60" gradientUnits="userSpaceOnUse">'+
      '<stop stop-color="#7c8cf8"/><stop offset=".55" stop-color="#8b7cf8"/><stop offset="1" stop-color="#5eead4"/></linearGradient></defs>'+
      '<rect x="2" y="2" width="60" height="60" rx="18" fill="#141a22"/>'+
      '<rect x="2.5" y="2.5" width="59" height="59" rx="17.5" stroke="url(#g'+size+')" stroke-opacity=".45"/>'+
      '<path d="M17 30a21 21 0 0 1 30 0" stroke="url(#g'+size+')" stroke-width="4.2" stroke-linecap="round"/>'+
      '<path d="M23 37a13 13 0 0 1 18 0" stroke="url(#g'+size+')" stroke-width="4.2" stroke-linecap="round" opacity=".8"/>'+
      '<circle cx="32" cy="45" r="3.1" fill="#5eead4"/>'+
      '<path d="M44 14l4 4-4 4" stroke="#5eead4" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'+
      '<path d="M20 50l-4-4 4-4" stroke="#7c8cf8" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }

  function api(path, opts){
    opts = opts || {};
    opts.headers = Object.assign({'content-type':'application/json'}, opts.headers || {});
    return fetch(path, opts).then(function(r){
      return r.json().catch(function(){return {};}).then(function(b){
        return {ok:r.ok, status:r.status, body:b};
      });
    });
  }

  function el(tag, cls, text){
    var e = document.createElement(tag);
    if(cls) e.className = cls;
    if(text !== undefined && text !== null) e.textContent = text;
    return e;
  }

  function toast(msg, kind){
    toastEl.textContent = msg;
    toastEl.className = 'toast show ' + (kind || '');
    window.clearTimeout(timer);
    timer = window.setTimeout(function(){ toastEl.className = 'toast ' + (kind || ''); }, 3200);
  }

  function fmtTime(ts){
    try { return new Date(ts).toLocaleString(); } catch(e){ return String(ts); }
  }
  function fmtAgo(ts){
    var s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if(s < 60) return s + 's ago';
    if(s < 3600) return Math.floor(s/60) + 'm ago';
    if(s < 86400) return Math.floor(s/3600) + 'h ago';
    return Math.floor(s/86400) + 'd ago';
  }
  function fmtBytes(n){
    n = Number(n) || 0;
    if(n < 1024) return n + ' B';
    var u = ['KB','MB','GB','TB']; var i = -1;
    do { n /= 1024; i++; } while(n >= 1024 && i < u.length - 1);
    return n.toFixed(n < 10 ? 1 : 0) + ' ' + u[i];
  }
  function roleBadge(role){
    var cls = role === 'owner' ? 'pill role' : (role === 'operator' ? 'pill' : 'pill');
    var s = el('span', cls, role);
    return s;
  }
  function canModerate(){ return me && (me.role === 'owner' || me.role === 'operator'); }
  function isOwner(){ return me && me.role === 'owner'; }

  // ---------------------------------------------------------------- auth views

  function authShell(){
    app.textContent = '';
    var wrap = el('div', 'auth');
    var card = el('div', 'auth-card');
    var brand = el('div', 'auth-brand');
    brand.innerHTML = mark(46) + '<div><b>WiFiDrop</b><span class="muted" style="font-size:10.5px;letter-spacing:.18em;text-transform:uppercase">Admin control room</span></div>';
    card.appendChild(brand);
    wrap.appendChild(card);
    app.appendChild(wrap);
    return card;
  }

  function loginView(){
    var card = authShell();
    card.appendChild(el('h2', null, 'Sign in'));
    card.appendChild(el('p', null, 'Username, password and Google Authenticator code are all required.'));
    var u = el('input'); u.placeholder = 'Username'; u.autocomplete = 'username';
    var p = el('input'); p.type = 'password'; p.placeholder = 'Password'; p.autocomplete = 'current-password';
    var c = el('input'); c.placeholder = '6-digit authenticator code'; c.inputMode = 'numeric'; c.maxLength = 6;
    var err = el('div', 'err');
    card.appendChild(el('label','f','Username')); card.appendChild(u);
    card.appendChild(el('label','f','Password')); card.appendChild(p);
    card.appendChild(el('label','f','Authenticator code')); card.appendChild(c);
    card.appendChild(err);
    var btn = el('button','btn mt','Sign in'); btn.style.width = '100%';
    card.appendChild(btn);
    var go = function(){
      err.textContent = '';
      btn.disabled = true;
      api('/admin/login',{method:'POST',body:JSON.stringify({username:u.value,password:p.value,code:c.value})})
        .then(function(r){
          btn.disabled = false;
          if(!r.ok){ err.textContent = r.body.error || 'Login failed'; return; }
          boot();
        });
    };
    btn.addEventListener('click', go);
    c.addEventListener('keydown', function(e){ if(e.key === 'Enter') go(); });
    var recover = el('button','btn link mt','Locked out? Use the setup key to recover');
    recover.style.width = '100%';
    recover.addEventListener('click', recoverView);
    card.appendChild(recover);
    u.focus();
  }

  function recoverView(){
    var card = authShell();
    card.appendChild(el('h2', null, 'Emergency recovery'));
    card.appendChild(el('p', null, 'Enter the operator setup key. This wipes all admin accounts, blocks and observed data, then restarts setup.'));
    var t = el('input'); t.type = 'password'; t.placeholder = 'Owner setup key'; t.autocomplete = 'off';
    card.appendChild(el('label','f','Setup key')); card.appendChild(t);
    var err = el('div','err'); card.appendChild(err);
    var go = el('button','btn danger mt','Wipe and restart setup'); go.style.width = '100%';
    card.appendChild(go);
    var back = el('button','btn link mt','Back to sign in'); back.style.width = '100%';
    back.addEventListener('click', loginView); card.appendChild(back);
    go.addEventListener('click', function(){
      if(!window.confirm('This deletes every admin account and all statistics. Continue?')) return;
      go.disabled = true;
      api('/admin/recover',{method:'POST',body:JSON.stringify({setupToken:t.value})}).then(function(r){
        go.disabled = false;
        if(!r.ok){ err.textContent = r.body.error || 'Recovery failed'; return; }
        toast('Recovery complete — set up again', 'ok');
        setupView(false);
      });
    });
    t.focus();
  }

  function setupView(pending){
    var card = authShell();
    card.appendChild(el('h2', null, pending ? 'Restart setup' : 'First-run setup'));
    card.appendChild(el('p', null, pending
      ? 'A setup is waiting for authenticator verification. Re-enter your details to generate a fresh key.'
      : 'Create the owner account. Credentials are hashed inside the Worker — never stored in this page.'));
    var t = null;
    if(setupMeta.setupTokenRequired){
      t = el('input'); t.type = 'password'; t.placeholder = 'Owner setup key'; t.autocomplete = 'off';
      card.appendChild(el('label','f','Setup key (from the operator)')); card.appendChild(t);
    }
    var u = el('input'); u.placeholder = 'Username'; u.autocomplete = 'username';
    var p = el('input'); p.type = 'password'; p.placeholder = 'Password (min 10 chars)'; p.autocomplete = 'new-password';
    var p2 = el('input'); p2.type = 'password'; p2.placeholder = 'Confirm password'; p2.autocomplete = 'new-password';
    card.appendChild(el('label','f','Username')); card.appendChild(u);
    card.appendChild(el('label','f','Password')); card.appendChild(p);
    card.appendChild(el('label','f','Confirm password')); card.appendChild(p2);
    var err = el('div','err'); card.appendChild(err);
    var btn = el('button','btn mt','Create owner account'); btn.style.width = '100%'; card.appendChild(btn);
    btn.addEventListener('click', function(){
      err.textContent = '';
      if(p.value !== p2.value){ err.textContent = 'Passwords do not match'; return; }
      if(p.value.length < 10){ err.textContent = 'Use at least 10 characters'; return; }
      btn.disabled = true;
      api('/admin/setup',{method:'POST',body:JSON.stringify({
        username:u.value, password:p.value, setupToken:t ? t.value : ''
      })}).then(function(r){
        btn.disabled = false;
        if(!r.ok){ err.textContent = r.body.error || 'Setup failed'; return; }
        totpView(r.body.secret, r.body.otpauth);
      });
    });
    u.focus();
  }

  function totpView(secret, otpauth){
    var card = authShell();
    card.appendChild(el('h2', null, 'Link Google Authenticator'));
    card.appendChild(el('p', null, 'In the app choose "Add account → Enter a setup key", name it WiFiDrop, paste the key and keep Time-based.'));
    card.appendChild(el('label','f','Setup key'));
    var code = el('div','code', secret); card.appendChild(code);
    var copy = el('button','btn ghost small mt','Copy setup key'); card.appendChild(copy);
    copy.addEventListener('click', function(){
      navigator.clipboard.writeText(secret).then(function(){ toast('Setup key copied', 'ok'); });
    });
    card.appendChild(el('label','f','otpauth URI'));
    var uri = el('div','code', otpauth); uri.style.fontSize = '11px'; card.appendChild(uri);
    var c = el('input'); c.placeholder = '6-digit code from the app'; c.inputMode = 'numeric'; c.maxLength = 6;
    card.appendChild(el('label','f','Enter the current code to finish')); card.appendChild(c);
    var err = el('div','err'); card.appendChild(err);
    var btn = el('button','btn mt','Verify & open dashboard'); btn.style.width = '100%'; card.appendChild(btn);
    var go = function(){
      err.textContent = ''; btn.disabled = true;
      api('/admin/verify',{method:'POST',body:JSON.stringify({code:c.value})}).then(function(r){
        btn.disabled = false;
        if(!r.ok){ err.textContent = r.body.error || 'Invalid code'; return; }
        boot();
      });
    };
    btn.addEventListener('click', go);
    c.addEventListener('keydown', function(e){ if(e.key === 'Enter') go(); });
    c.focus();
  }

  // ---------------------------------------------------------------- shell

  var setupMeta = { setupTokenRequired: false };

  function shell(){
    app.textContent = '';
    document.title = 'WiFiDrop Admin';
    var root = el('div','shell');
    var side = el('aside','side');

    var brand = el('div','brand');
    brand.innerHTML = mark(40) + '<div><b>WiFiDrop</b><span>Admin</span></div>';
    brand.addEventListener('click', function(){ setTab('overview'); });
    side.appendChild(brand);

    var nav = el('nav');
    NAV.forEach(function(item){
      if(item.owner && !isOwner()) return;
      if(item.viewer && me.role === 'viewer') return;
      if(item.id === 'access' && me.role === 'viewer') return;
      var b = el('button','nav');
      b.innerHTML = ICONS[item.icon];
      b.appendChild(el('span', null, item.label));
      b.dataset.tab = item.id;
      b.addEventListener('click', function(){ setTab(item.id); });
      nav.appendChild(b);
    });
    side.appendChild(nav);

    var foot = el('div','side-foot');
    var who = el('div','who');
    var av = el('div','avatar', me.username.slice(0,1).toUpperCase());
    var meta = el('div');
    meta.appendChild(el('b', null, me.username));
    meta.appendChild(el('span', null, me.role));
    who.appendChild(av); who.appendChild(meta);
    foot.appendChild(who);
    var out = el('button','btn ghost small','Sign out'); out.style.width = '100%';
    out.addEventListener('click', function(){
      api('/admin/logout',{method:'POST'}).then(function(){ stop(); boot(); });
    });
    foot.appendChild(out);
    side.appendChild(foot);
    root.appendChild(side);

    var main = el('main','main');
    var top = el('div','topbar');
    var titles = el('div');
    var h1 = el('h1', null, 'Overview'); h1.id = 'pageTitle';
    var sub = el('p', null, 'Live activity across the signalling hub.'); sub.id = 'pageSub';
    titles.appendChild(h1); titles.appendChild(sub);
    top.appendChild(titles);

    var actions = el('div','top-actions');
    var sw = el('label','switch');
    var cb = el('input'); cb.type = 'checkbox'; cb.checked = auto;
    var span = el('span');
    sw.appendChild(cb); sw.appendChild(span); sw.appendChild(document.createTextNode('Auto'));
    cb.addEventListener('change', function(){ auto = cb.checked; if(auto) poll(); });
    actions.appendChild(sw);
    var live = el('span','live');
    live.innerHTML = '<i></i><span id="clock">live</span>';
    actions.appendChild(live);
    top.appendChild(actions);
    main.appendChild(top);

    var pausedBanner = el('div','paused-banner');
    pausedBanner.style.display = 'none';
    main.appendChild(pausedBanner);

    var view = el('div'); view.id = 'view';
    main.appendChild(view);
    root.appendChild(main);
    app.appendChild(root);

    data = null;
    setTab('overview');

    if(pollTimer) window.clearInterval(pollTimer);
    pollTimer = window.setInterval(function(){ if(auto) poll(); }, 6000);
  }

  function stop(){
    if(pollTimer){ window.clearInterval(pollTimer); pollTimer = null; }
  }

  function updateNav(){
    var els = document.querySelectorAll('.nav');
    for(var i=0;i<els.length;i++){
      var on = els[i].dataset.tab === tab;
      els[i].classList.toggle('on', on);
    }
  }

  function setTab(id){
    tab = id;
    updateNav();
    var navItem = NAV.filter(function(n){ return n.id === id; })[0];
    var titles = {overview:'Overview', connections:'Connections', rooms:'Rooms', access:'Access control', admins:'Admins & roles', audit:'Audit log', account:'My account'};
    var subs = {
      overview:'Live activity across the signalling hub.',
      connections:'Every connection keeps its IP, country and client for 24 hours.',
      rooms:'Durable Object rooms with peers currently online.',
      access:'Block abusive addresses or pause new signalling connections.',
      admins:'Owner, operators and viewers with server-enforced privileges.',
      audit:'Privileged actions taken from this panel.',
      account:'Your credentials and authenticator.'
    };
    var t = document.getElementById('pageTitle'); var s = document.getElementById('pageSub');
    if(t) t.textContent = titles[id] || id;
    if(s) s.textContent = subs[id] || '';
    var view = document.getElementById('view');
    view.textContent = '';
    current = null;
    var builders = {
      overview: overviewView,
      connections: connectionsView,
      rooms: roomsView,
      access: accessView,
      admins: adminsView,
      audit: auditView,
      account: accountView
    };
    var build = builders[id];
    if(!build){ return; }
    current = build(view);
    if(data && current) current(data);
  }

  function poll(){
    if(!me) return;
    api('/admin/stats').then(function(r){
      if(r.status === 401){ stop(); boot(); return; }
      if(!r.ok) return;
      data = r.body;
      if(current) current(data);
      var banner = document.querySelector('.paused-banner');
      if(banner){
        if(data.site && data.site.paused){
          banner.style.display = 'block';
          banner.textContent = 'Service is paused — signalling is OFF to save quota. ' + (data.site.message || '');
        } else {
          banner.style.display = 'none';
        }
      }
      var clock = document.getElementById('clock');
      if(clock) clock.textContent = 'live · ' + new Date().toLocaleTimeString();
      updateNavCounts();
    });
  }

  function updateNavCounts(){
    if(!data) return;
    var el2 = document.querySelector('.nav[data-tab="connections"]');
    if(el2 && data.onlineNow !== undefined){
      var c = el2.querySelector('.count');
      if(!c){ c = el('span','count'); el2.appendChild(c); }
      c.textContent = data.onlineNow;
    }
  }

  // ---------------------------------------------------------------- overview

  function overviewView(view){
    var g = el('div','grid g4');
    var cards = {};
    [['online','Online now','cyan','connections'],['sessions','Sessions today','violet','since midnight'],['rooms','Active rooms','green','live rooms'],['msgs','Messages today','amber','signalling']].forEach(function(c){
      var card = el('div','stat ' + c[2]);
      var v = el('div','v','–'); var l = el('div','l',c[1]); var h = el('div','h',c[3]);
      card.appendChild(v); card.appendChild(l); card.appendChild(h);
      g.appendChild(card);
      cards[c[0]] = v;
    });
    view.appendChild(g);

    var chartCard = el('div','card mt');
    chartCard.appendChild(el('h3', null, 'Last 30 minutes'));
    chartCard.appendChild(el('p','sub','New connections and signalling messages per minute.'));
    var chart = el('div','chart'); chartCard.appendChild(chart);
    var legend = el('div','legend');
    legend.innerHTML = '<span><i style="background:#7c8cf8"></i>Connections</span><span><i style="background:#5eead4"></i>Messages</span>';
    chartCard.appendChild(legend);
    view.appendChild(chartCard);

    var g2 = el('div','grid g2 mt');
    var sys = el('div','card');
    sys.appendChild(el('h3', null, 'System status'));
    sys.appendChild(el('p','sub','Controls and current restrictions.'));
    var sysBody = el('div'); sys.appendChild(sysBody);
    g2.appendChild(sys);

    var top = el('div','card');
    top.appendChild(el('h3', null, 'Busiest rooms'));
    top.appendChild(el('p','sub','Rooms with peers online right now.'));
    var topBody = el('div'); top.appendChild(topBody);
    g2.appendChild(top);
    view.appendChild(g2);

    return function(d){
      cards.online.textContent = d.onlineNow;
      cards.sessions.textContent = d.sessionsToday;
      cards.rooms.textContent = d.roomsActive;
      cards.msgs.textContent = d.messagesToday;
      drawChart(chart, d.timeline || []);

      sysBody.textContent = '';
      sysBody.appendChild(kv('Relay mode', isRemoteText()));
      sysBody.appendChild(kv('Service', d.site && d.site.paused ? 'paused (quota saver)' : 'live', d.site && d.site.paused ? 'warn' : 'ok'));
    sysBody.appendChild(kv('Maintenance', d.maintenance && d.maintenance.on ? 'paused' : 'accepting connections', d.maintenance && d.maintenance.on ? 'warn' : 'ok'));
      sysBody.appendChild(kv('Blocked addresses', String((d.blocks || []).length), (d.blocks||[]).length ? 'bad' : 'ok'));
      sysBody.appendChild(kv('Relayed bytes', fmtBytes(d.bytesRelayed)));
      sysBody.appendChild(kv('Updated', new Date(d.generatedAt).toLocaleTimeString()));

      topBody.textContent = '';
      if(!d.rooms || !d.rooms.length){ topBody.appendChild(el('div','empty','No rooms online right now.')); return; }
      d.rooms.slice(0,5).forEach(function(r){
        var row = el('div','kv');
        var left = el('div');
        left.appendChild(el('b', null, r.room));
        left.appendChild(el('span','muted',' · ' + r.online + ' peer' + (r.online === 1 ? '' : 's')));
        row.appendChild(left);
        row.appendChild(el('span', null, r.countries.join(', ') || '—'));
        topBody.appendChild(row);
      });
    };
  }

  function isRemoteText(){ return 'Cloud signalling (Worker)'; }

  function kv(label, value, tone){
    var row = el('div','kv');
    row.appendChild(el('span', null, label));
    var right = el('b', null, value);
    if(tone === 'ok') right.style.color = '#6ee7b7';
    if(tone === 'warn') right.style.color = '#fcd34d';
    if(tone === 'bad') right.style.color = '#fda4af';
    row.appendChild(right);
    return row;
  }

  function drawChart(box, pts){
    var W = 640, H = 168, padX = 26, padY = 16;
    var max = 1;
    pts.forEach(function(p){ max = Math.max(max, p.sessions, p.msgs); });
    function line(key, color){
      var d = '';
      pts.forEach(function(p, i){
        var x = padX + (i * (W - padX * 2)) / Math.max(1, pts.length - 1);
        var y = H - padY - (p[key] / max) * (H - padY * 2);
        d += (i===0 ? 'M' : 'L') + x.toFixed(1) + ' ' + y.toFixed(1) + ' ';
      });
      return '<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>';
    }
    function area(key, color){
      if(!pts.length) return '';
      var d = 'M' + padX + ' ' + (H - padY) + ' ';
      pts.forEach(function(p, i){
        var x = padX + (i * (W - padX * 2)) / Math.max(1, pts.length - 1);
        var y = H - padY - (p[key] / max) * (H - padY * 2);
        d += 'L' + x.toFixed(1) + ' ' + y.toFixed(1) + ' ';
      });
      d += 'L' + (W - padX) + ' ' + (H - padY) + ' Z';
      return '<path d="'+d+'" fill="'+color+'" opacity=".08"/>';
    }
    var grid = '';
    for(var i=0;i<=3;i++){
      var y = padY + (i * (H - padY * 2)) / 3;
      grid += '<line x1="'+padX+'" y1="'+y+'" x2="'+(W-padX)+'" y2="'+y+'" stroke="rgba(255,255,255,.05)"/>';
    }
    box.innerHTML = '<svg class="chart" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none">'+
      grid + area('msgs','#5eead4') + area('sessions','#7c8cf8') +
      line('msgs','#5eead4') + line('sessions','#7c8cf8') + '</svg>';
  }

  // ---------------------------------------------------------------- connections

  function connectionsView(view){
    var card = el('div','card');
    var bar = el('div','toolbar');
    var searchWrap = el('div','grow');
    var inp = el('input'); inp.placeholder = 'Search IP, country, room, peer…'; inp.value = search;
    inp.addEventListener('input', function(){ search = inp.value.toLowerCase(); render(); });
    searchWrap.appendChild(inp);
    bar.appendChild(searchWrap);
    var onlineWrap = el('label','switch');
    var oc = el('input'); oc.type = 'checkbox'; oc.checked = onlineOnly;
    onlineWrap.appendChild(oc); onlineWrap.appendChild(el('span')); onlineWrap.appendChild(document.createTextNode('Online only'));
    oc.addEventListener('change', function(){ onlineOnly = oc.checked; render(); });
    bar.appendChild(onlineWrap);
    var count = el('span','pill', '0');
    bar.appendChild(count);
    var exp = el('button','btn ghost small','Export CSV');
    exp.addEventListener('click', function(){ exportCsv(); });
    bar.appendChild(exp);
    card.appendChild(bar);

    var wrap = el('div','table-wrap');
    var table = el('table');
    var thead = el('thead');
    var headRow = el('tr');
    ['Status','Time','IP','Country','City','Room','Peer','Client'].forEach(function(h){ headRow.appendChild(el('th', null, h)); });
    if(canModerate()) headRow.appendChild(el('th', null, 'Controls'));
    thead.appendChild(headRow); table.appendChild(thead);
    var tbody = el('tbody'); table.appendChild(tbody);
    wrap.appendChild(table); card.appendChild(wrap);
    view.appendChild(card);

    function render(){
      if(!data) return;
      var rows = (data.connections || []).filter(function(c){
        if(onlineOnly && !c.online) return false;
        if(!search) return true;
        return [c.ip,c.country,c.city,c.room,c.peerId,c.ua].join(' ').toLowerCase().indexOf(search) !== -1;
      });
      count.textContent = rows.length + ' row' + (rows.length === 1 ? '' : 's');
      tbody.textContent = '';
      if(!rows.length){
        var tr = el('tr'); var td = el('td'); td.colSpan = canModerate() ? 9 : 8; td.className = 'empty';
        td.textContent = 'No connections match.';
        tr.appendChild(td); tbody.appendChild(tr); return;
      }
      rows.forEach(function(c){
        var tr = el('tr');
        var st = el('td');
        var dot = el('span','dot' + (c.online ? ' on' : ''));
        st.appendChild(dot); st.appendChild(document.createTextNode(c.online ? 'online' : 'closed'));
        tr.appendChild(st);
        var time = el('td', null, fmtAgo(c.connectedAt));
        time.title = fmtTime(c.connectedAt);
        tr.appendChild(time);
        tr.appendChild(el('td','ip', c.ip || '—'));
        tr.appendChild(el('td', null, c.country || '—'));
        tr.appendChild(el('td', null, c.city || '—'));
        tr.appendChild(el('td', null, c.room || '—'));
        tr.appendChild(el('td','mono', c.peerId || '—'));
        var client = el('td');
        var sub = el('span','sub', c.ua || '—'); sub.style.display='block';
        client.appendChild(sub);
        tr.appendChild(client);
        if(canModerate()){
          var td = el('td');
          if(c.online){
            var kick = el('button','btn ghost small','Kick');
            kick.addEventListener('click', function(){
              if(!window.confirm('Disconnect ' + c.peerId + ' from room ' + c.room + '?')) return;
              act({action:'kick', room:c.room, peerId:c.peerId}, 'Connection closed');
            });
            td.appendChild(kick);
          }
          if(c.ip){
            var block = el('button','btn ghost small','Block');
            block.style.marginLeft = '6px';
            block.addEventListener('click', function(){ blockIp(c.ip); });
            td.appendChild(block);
          }
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
      });
    }
    return render;
  }

  function exportCsv(){
    if(!data) return;
    var rows = [['connectedAt','status','ip','country','city','room','peerId','userAgent']];
    (data.connections || []).forEach(function(c){
      rows.push([new Date(c.connectedAt).toISOString(), c.online ? 'online' : 'closed', c.ip, c.country, c.city, c.room, c.peerId, (c.ua || '').replace(/"/g,'""')]);
    });
    var csv = rows.map(function(r){ return r.map(function(x){ return '"' + String(x == null ? '' : x) + '"'; }).join(','); }).join('\\r\\n');
    var blob = new Blob([csv], {type:'text/csv'});
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'wifidrop-connections-' + new Date().toISOString().slice(0,10) + '.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // ---------------------------------------------------------------- rooms

  function roomsView(view){
    var card = el('div','card');
    card.appendChild(el('h3', null, 'Online rooms'));
    card.appendChild(el('p','sub','Kicking a peer closes its signalling socket; it may reconnect unless its IP is blocked.'));
    var wrap = el('div','table-wrap');
    var table = el('table');
    var thead = el('thead'); var hr = el('tr');
    ['Room','Online','Countries','Peers',''].forEach(function(h){ hr.appendChild(el('th',null,h)); });
    thead.appendChild(hr); table.appendChild(thead);
    var tbody = el('tbody'); table.appendChild(tbody);
    wrap.appendChild(table); card.appendChild(wrap);
    view.appendChild(card);

    return function(d){
      tbody.textContent = '';
      if(!d.rooms || !d.rooms.length){
        var tr = el('tr'); var td = el('td'); td.colSpan = 5; td.className = 'empty'; td.textContent = 'No rooms online.';
        tr.appendChild(td); tbody.appendChild(tr); return;
      }
      d.rooms.forEach(function(r){
        var tr = el('tr');
        tr.appendChild(el('td','mono', r.room));
        tr.appendChild(el('td', null, String(r.online)));
        tr.appendChild(el('td', null, r.countries.join(', ') || '—'));
        var peers = el('td');
        r.peers.slice(0,4).forEach(function(p){
          var tag = el('span','pill', p.peerId.slice(0,10));
          tag.style.marginRight = '4px';
          tag.title = p.ip + ' · ' + p.country;
          peers.appendChild(tag);
        });
        if(r.peers.length > 4) peers.appendChild(el('span','muted',' +' + (r.peers.length - 4)));
        tr.appendChild(peers);
        var td = el('td');
        if(canModerate()){
          var b = el('button','btn danger small','Kick all');
          b.addEventListener('click', function(){
            if(!window.confirm('Close all ' + r.online + ' connection(s) in room ' + r.room + '?')) return;
            act({action:'kick', room:r.room}, 'Room cleared');
          });
          td.appendChild(b);
        }
        tr.appendChild(td);
        tbody.appendChild(tr);
      });
    };
  }

  // ---------------------------------------------------------------- access

  function accessView(view){
    var g = el('div','grid g2');

    var svc = el('div','card');
    svc.appendChild(el('h3', null, 'Service switch'));
    svc.appendChild(el('p','sub','Turns the relay off completely to save free-tier quota. The admin panel stays available; direct device-to-device transfers can still work.'));
    var svcStatus = el('div'); svc.appendChild(svcStatus);
    var svcForm = el('div','mt');
    var svcMsg = el('input'); svcMsg.placeholder = 'Message shown in the app while paused';
    var svcBtn = el('button','btn mt', 'Pause service');
    if(!isOwner()){
      svcMsg.disabled = true; svcBtn.disabled = true;
      svcForm.appendChild(el('p','hint','Only the owner can pause the service.'));
    } else {
      svcForm.appendChild(el('label','f','Custom message'));
      svcForm.appendChild(svcMsg);
      svcForm.appendChild(svcBtn);
      svcBtn.addEventListener('click', function(){
        var paused = !(data && data.site && data.site.paused);
        act({action:'site', paused:paused, message:svcMsg.value}, paused ? 'Service paused' : 'Service resumed');
      });
    }
    svc.appendChild(svcForm);
    g.appendChild(svc);

    var maint = el('div','card');
    maint.appendChild(el('h3', null, 'Maintenance mode'));
    maint.appendChild(el('p','sub','Pauses new signalling connections. Existing transfers keep running.'));
    var status = el('div'); maint.appendChild(status);
    var form = el('div','mt');
    var msg = el('input'); msg.placeholder = 'Message shown to blocked clients';
    var btn = el('button','btn mt', 'Pause signalling');
    if(!isOwner()){
      msg.disabled = true; btn.disabled = true;
      form.appendChild(el('p','hint','Only the owner can change maintenance mode.'));
    } else {
      form.appendChild(el('label','f','Custom message'));
      form.appendChild(msg);
      form.appendChild(btn);
      btn.addEventListener('click', function(){
        var on = !(data && data.maintenance && data.maintenance.on);
        act({action:'maintenance', on:on, message:msg.value}, on ? 'Signalling paused' : 'Signalling resumed');
      });
    }
    maint.appendChild(form);
    g.appendChild(maint);

    var blockCard = el('div','card');
    blockCard.appendChild(el('h3', null, 'Blocked addresses'));
    blockCard.appendChild(el('p','sub','Blocks apply to new WebSocket connections. Expired entries clear automatically.'));
    var addForm = el('div','toolbar');
    var ip = el('input'); ip.placeholder = 'IP address (IPv4 or IPv6)'; ip.className = 'grow';
    var reason = el('input'); reason.placeholder = 'Reason (optional)';
    var hours = el('select');
    [[1,'1 hour'],[24,'24 hours'],[168,'7 days'],[0,'Permanent']].forEach(function(o){
      var opt = el('option', null, o[1]); opt.value = String(o[0]); hours.appendChild(opt);
    });
    hours.value = '24';
    if(canModerate()){
      reason.style.maxWidth = '150px';
      addForm.appendChild(ip); addForm.appendChild(reason); addForm.appendChild(hours);
      var add = el('button','btn small','Block'); addForm.appendChild(add);
      add.addEventListener('click', function(){
        if(!ip.value.trim()){ toast('Enter an IP address', 'err'); return; }
        act({action:'block', ip:ip.value.trim(), reason:reason.value, hours:Number(hours.value)}, 'Address blocked');
      });
    }
    blockCard.appendChild(addForm);
    var list = el('div','mt'); blockCard.appendChild(list);
    g.appendChild(blockCard);
    view.appendChild(g);

    return function(d){
      var sitePaused = d.site && d.site.paused;
      svcStatus.textContent = '';
      svcStatus.appendChild(kv('Service', sitePaused ? 'paused' : 'live', sitePaused ? 'warn' : 'ok'));
      if(d.site && d.site.by) svcStatus.appendChild(kv('Changed by', d.site.by));
      if(d.site && d.site.message) svcStatus.appendChild(kv('Message', d.site.message));
      if(isOwner()){
        svcMsg.value = d.site ? d.site.message : '';
        svcBtn.textContent = sitePaused ? 'Resume service' : 'Pause service';
        svcBtn.className = 'btn mt' + (sitePaused ? ' danger' : '');
      }

      status.textContent = '';
      var on = d.maintenance && d.maintenance.on;
      status.appendChild(kv('State', on ? 'paused' : 'accepting', on ? 'warn' : 'ok'));
      if(d.maintenance && d.maintenance.by) status.appendChild(kv('Changed by', d.maintenance.by));
      if(d.maintenance && d.maintenance.message) status.appendChild(kv('Message', d.maintenance.message));
      if(isOwner()){
        msg.value = d.maintenance ? d.maintenance.message : '';
        btn.textContent = on ? 'Resume signalling' : 'Pause signalling';
        btn.className = 'btn mt' + (on ? ' danger' : '');
      }
      list.textContent = '';
      var blocks = d.blocks || [];
      if(!blocks.length){ list.appendChild(el('div','empty','No addresses blocked.')); return; }
      blocks.forEach(function(b){
        var row = el('div','kv');
        var left = el('div');
        left.appendChild(el('b','mono', b.ip));
        left.appendChild(el('span','muted',' · ' + (b.expiresAt ? 'expires ' + new Date(b.expiresAt).toLocaleString() : 'permanent')));
        row.appendChild(left);
        if(canModerate()){
          var un = el('button','btn link','Unblock');
          un.addEventListener('click', function(){ act({action:'unblock', ip:b.ip}, 'Address unblocked'); });
          row.appendChild(un);
        } else {
          row.appendChild(el('span','muted', b.reason || ''));
        }
        list.appendChild(row);
      });
    };
  }

  // ---------------------------------------------------------------- admins

  function adminsView(view){
    var card = el('div','card');
    card.appendChild(el('h3', null, 'Team access'));
    card.appendChild(el('p','sub','Owner: full control. Operator: moderation. Viewer: read-only.'));
    var wrap = el('div','table-wrap');
    var table = el('table');
    var thead = el('thead'); var hr = el('tr');
    ['Username','Role','Last sign-in','Created',''].forEach(function(h){ hr.appendChild(el('th',null,h)); });
    thead.appendChild(hr); table.appendChild(thead);
    var tbody = el('tbody'); table.appendChild(tbody);
    wrap.appendChild(table); card.appendChild(wrap);
    view.appendChild(card);

    var create = el('div','card mt');
    create.appendChild(el('h3', null, 'Add an admin'));
    create.appendChild(el('p','sub','The new admin scans the generated key with their own authenticator. Share the key privately, once.'));
    var g = el('div','grid g2');
    var u = el('input'); u.placeholder = 'Username';
    var p = el('input'); p.type = 'password'; p.placeholder = 'Temporary password (min 10)';
    var role = el('select');
    [['viewer','Viewer — read only'],['operator','Operator — moderation'],['owner','Owner — full control']].forEach(function(o){
      var opt = el('option', null, o[1]); opt.value = o[0]; role.appendChild(opt);
    });
    g.appendChild(u); g.appendChild(p); g.appendChild(role);
    var add = el('button','btn','Create admin');
    g.appendChild(add);
    create.appendChild(g);
    var secretBox = el('div','mt'); create.appendChild(secretBox);
    view.appendChild(create);

    add.addEventListener('click', function(){
      if(!u.value.trim() || p.value.length < 10){ toast('Username and a 10+ character password are required', 'err'); return; }
      add.disabled = true;
      api('/admin/users',{method:'POST',body:JSON.stringify({action:'create',username:u.value,password:p.value,role:role.value})})
        .then(function(r){
          add.disabled = false;
          if(!r.ok){ toast(r.body.error || 'Could not create admin', 'err'); return; }
          secretBox.textContent = '';
          secretBox.appendChild(el('p','hint','Authenticator setup key for ' + u.value + ' — shown once:'));
          var code = el('div','code', r.body.secret); secretBox.appendChild(code);
          var copy = el('button','btn ghost small mt','Copy setup key');
          copy.addEventListener('click', function(){ navigator.clipboard.writeText(r.body.secret).then(function(){ toast('Copied','ok'); }); });
          secretBox.appendChild(copy);
          u.value = ''; p.value = '';
          toast('Admin created', 'ok');
          poll();
        });
    });

    return renderAdmins;
  }

  function renderAdmins(d){
    var tbody = document.querySelector('#view tbody');
    if(!tbody || !d.admins) return;
    tbody.textContent = '';
    d.admins.forEach(function(a){
      var tr = el('tr');
      tr.appendChild(el('td', null, a.username));
      var roleTd = el('td');
      if(isOwner() && a.username !== me.username){
        var sel = el('select');
        [['owner','owner'],['operator','operator'],['viewer','viewer']].forEach(function(o){
          var opt = el('option', null, o[1]); opt.value = o[0]; sel.appendChild(opt);
        });
        sel.value = a.role;
        sel.style.width = '120px';
        sel.addEventListener('change', function(){
          api('/admin/users',{method:'POST',body:JSON.stringify({action:'role',username:a.username,role:sel.value})})
            .then(function(r){
              if(!r.ok){ toast(r.body.error || 'Role change failed','err'); poll(); return; }
              toast('Role updated','ok'); poll();
            });
        });
        roleTd.appendChild(sel);
      } else {
        roleTd.appendChild(roleBadge(a.role));
      }
      tr.appendChild(roleTd);
      tr.appendChild(el('td', null, a.lastLoginAt ? fmtAgo(a.lastLoginAt) : 'never'));
      tr.appendChild(el('td', null, new Date(a.createdAt).toLocaleDateString()));
      var td = el('td');
      if(isOwner() && a.username !== me.username){
        var del = el('button','btn link','Remove');
        del.addEventListener('click', function(){
          if(!window.confirm('Remove admin ' + a.username + '?')) return;
          api('/admin/users',{method:'POST',body:JSON.stringify({action:'delete',username:a.username})})
            .then(function(r){
              if(!r.ok){ toast(r.body.error || 'Delete failed','err'); return; }
              toast('Admin removed','ok'); poll();
            });
        });
        td.appendChild(del);
      }
      tr.appendChild(td);
      tbody.appendChild(tr);
    });
  }

  // ---------------------------------------------------------------- audit

  function auditView(view){
    var card = el('div','card');
    card.appendChild(el('h3', null, 'Audit log'));
    card.appendChild(el('p','sub','Last 300 privileged actions, newest first.'));
    var wrap = el('div','table-wrap');
    var table = el('table');
    var thead = el('thead'); var hr = el('tr');
    ['When','Actor','Action','Target','Detail'].forEach(function(h){ hr.appendChild(el('th',null,h)); });
    thead.appendChild(hr); table.appendChild(thead);
    var tbody = el('tbody'); table.appendChild(tbody);
    wrap.appendChild(table); card.appendChild(wrap);
    view.appendChild(card);
    return renderAudit;
  }

  function renderAudit(d){
    var tbody = document.querySelector('#view tbody');
    if(!tbody || !d.audit) return;
    tbody.textContent = '';
    if(!d.audit.length){
      var tr = el('tr'); var td = el('td'); td.colSpan = 5; td.className = 'empty'; td.textContent = 'No actions recorded yet.';
      tr.appendChild(td); tbody.appendChild(tr); return;
    }
    d.audit.forEach(function(a){
      var tr = el('tr');
      tr.appendChild(el('td', null, fmtAgo(a.at)));
      tr.appendChild(el('td', null, a.actor));
      tr.appendChild(el('td', null, a.action));
      tr.appendChild(el('td','mono', a.target || '—'));
      tr.appendChild(el('td', null, a.detail || ''));
      tbody.appendChild(tr);
    });
  }

  // ---------------------------------------------------------------- account

  function accountView(view){
    var g = el('div','grid g2');

    var pw = el('div','card');
    pw.appendChild(el('h3', null, 'Change password'));
    pw.appendChild(el('p','sub','Requires your current password and authenticator code. All sessions are revoked.'));
    var cp = el('input'); cp.type = 'password'; cp.placeholder = 'Current password';
    var cc = el('input'); cc.placeholder = 'Current 6-digit code'; cc.inputMode = 'numeric'; cc.maxLength = 6;
    var np = el('input'); np.type = 'password'; np.placeholder = 'New password (min 10)';
    var np2 = el('input'); np2.type = 'password'; np2.placeholder = 'Confirm new password';
    pw.appendChild(el('label','f','Current password')); pw.appendChild(cp);
    pw.appendChild(el('label','f','Authenticator code')); pw.appendChild(cc);
    pw.appendChild(el('label','f','New password')); pw.appendChild(np);
    pw.appendChild(el('label','f','Confirm new password')); pw.appendChild(np2);
    var pb = el('button','btn mt','Update password'); pw.appendChild(pb);
    pb.addEventListener('click', function(){
      if(np.value !== np2.value){ toast('New passwords do not match','err'); return; }
      if(np.value.length < 10){ toast('New password must be 10+ characters','err'); return; }
      pb.disabled = true;
      api('/admin/account',{method:'POST',body:JSON.stringify({action:'password',currentPassword:cp.value,code:cc.value,newPassword:np.value})})
        .then(function(r){
          pb.disabled = false;
          if(!r.ok){ toast(r.body.error || 'Password change failed','err'); return; }
          toast('Password updated','ok'); cp.value = cc.value = np.value = np2.value = '';
        });
    });
    g.appendChild(pw);

    var totp = el('div','card');
    totp.appendChild(el('h3', null, 'Authenticator'));
    totp.appendChild(el('p','sub','Rotate the TOTP key if you changed phones. The old key stops working immediately.'));
    var tc = el('input'); tc.placeholder = 'Current 6-digit code'; tc.inputMode = 'numeric'; tc.maxLength = 6;
    var tp = el('input'); tp.type = 'password'; tp.placeholder = 'Current password';
    totp.appendChild(el('label','f','Current password')); totp.appendChild(tp);
    totp.appendChild(el('label','f','Authenticator code')); totp.appendChild(tc);
    var tb = el('button','btn mt','Rotate authenticator'); totp.appendChild(tb);
    var newBox = el('div','mt'); totp.appendChild(newBox);
    tb.addEventListener('click', function(){
      tb.disabled = true;
      api('/admin/account',{method:'POST',body:JSON.stringify({action:'totp',currentPassword:tp.value,code:tc.value})})
        .then(function(r){
          tb.disabled = false;
          if(!r.ok){ toast(r.body.error || 'Rotation failed','err'); return; }
          newBox.textContent = '';
          newBox.appendChild(el('p','hint','Scan this new key now. It is shown once:'));
          newBox.appendChild(el('div','code', r.body.secret));
          toast('Authenticator rotated','ok'); tp.value = tc.value = '';
        });
    });
    g.appendChild(totp);
    view.appendChild(g);

    var sess = el('div','card mt');
    sess.appendChild(el('h3', null, 'Session'));
    sess.appendChild(kv('Signed in as', me.username));
    sess.appendChild(kv('Role', me.role));
    sess.appendChild(kv('Session lifetime', '12 hours, HttpOnly signed cookie'));
    var row = el('div','row mt');
    var so = el('button','btn ghost','Sign out');
    so.addEventListener('click', function(){ api('/admin/logout',{method:'POST'}).then(function(){ stop(); boot(); }); });
    row.appendChild(so);
    if(isOwner()){
      var clr = el('button','btn ghost','Clear observed data');
      clr.addEventListener('click', function(){
        if(!window.confirm('Delete connection history, counters and chart data? Admin accounts and blocks are kept.')) return;
        api('/admin/action',{method:'POST',body:JSON.stringify({action:'clear'})}).then(function(r){
          if(!r.ok){ toast(r.body.error || 'Clear failed','err'); return; }
          toast('Observed data cleared','ok'); poll();
        });
      });
      row.appendChild(clr);
      var rs = el('button','btn danger','Factory reset…');
      rs.addEventListener('click', function(){
        var pass = window.prompt('Factory reset deletes all admins, blocks and observed data.\\n\\nEnter your password to continue:');
        if(!pass) return;
        var code = window.prompt('Enter your current authenticator code:');
        if(!code) return;
        api('/admin/reset',{method:'POST',body:JSON.stringify({password:pass,code:code})}).then(function(r){
          if(!r.ok){ toast(r.body.error || 'Reset failed','err'); return; }
          toast('Everything reset','ok');
          window.setTimeout(function(){ window.location.reload(); }, 700);
        });
      });
      row.appendChild(rs);
    }
    sess.appendChild(row);
    view.appendChild(sess);

    return function(){};
  }

  // ---------------------------------------------------------------- actions

  function act(payload, okMsg){
    api('/admin/action',{method:'POST',body:JSON.stringify(payload)}).then(function(r){
      if(!r.ok){ toast(r.body.error || 'Action failed','err'); return; }
      toast(okMsg || 'Done','ok');
      poll();
    });
  }

  function blockIp(ip){
    var reason = window.prompt('Block ' + ip + '\\n\\nReason (optional):') || 'Blocked from connections';
    act({action:'block', ip:ip, reason:reason, hours:24}, 'Blocked ' + ip + ' for 24h');
  }

  // ---------------------------------------------------------------- boot

  function boot(){
    me = null; data = null;
    api('/admin/me').then(function(r){
      if(!r.ok){ loginView(); return; }
      setupMeta = r.body;
      if(!r.body.configured && !r.body.pending){ setupView(false); return; }
      if(r.body.pending){ setupView(true); return; }
      if(!r.body.authed){ loginView(); return; }
      me = {username:r.body.username, role:r.body.role};
      shell();
      poll();
      // refresh immediately after first paint for crisp numbers
      window.setTimeout(poll, 400);
    });
  }

  boot();
})();
</script>
</body></html>`
}
