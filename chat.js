/* ═══════════════════════════════════════════════════
   chat.js — NEXORA Chat
   Fixed: send button, enter key, image upload,
          username display, auto scroll
   No redirects. No routing. Chat only.
═══════════════════════════════════════════════════ */

/* ─── Get current user from NX session ─── */
var CHAT_USER = (function() {
  if (window.NX && NX.DB) {
    var s = NX.DB.getSession();
    if (s && s.username) return s;
  }
  try {
    var raw = localStorage.getItem('nx_session');
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && parsed.username) return parsed;
    }
  } catch(e) {}
  return { username: 'guest', avatar: '👤' };
})();

/* ─── Update topbar with current user ─── */
(function() {
  var tbN = document.getElementById('tbName');
  var tbA = document.getElementById('tbAv');
  if (tbN) tbN.textContent = CHAT_USER.username;
  if (tbA) tbA.textContent = CHAT_USER.username.charAt(0).toUpperCase();
})();

/* ─── Canvas + cursor ─── */
if (window.NX) {
  if (NX.initCanvas) NX.initCanvas();
}

/* ─── State ─── */
var currentRoom  = 'general';
var pendingImage = null;
var autoTO       = null;

/* ─── Room info ─── */
var ROOMS = {
  general: { name:'# general',    desc:'talk about anything · 97 online' },
  anime:   { name:'# anime-talk', desc:'anime & manga · 45 online' },
  gaming:  { name:'# gaming',     desc:'gaming · 62 online' },
  music:   { name:'# music-recs', desc:'music recs · 28 online' },
  '3am':   { name:'# 3am-talks',  desc:'late night · 89 online' },
};

/* ─── Auto replies ─── */
var REPLIES = [
  { u:'yuki',       e:'⭐', t:'omg same 😭' },
  { u:'cloudie',    e:'☁️', t:'this place is everything 💜' },
  { u:'sleepyluna', e:'💤', t:"can't sleep either 🌙" },
  { u:'kiro',       e:'🔮', t:'welcome ~ ✦', mod:true },
  { u:'luna',       e:'🌸', t:"glad you're here 🌸", mod:true },
  { u:'voidz',      e:'🌀', t:'the void welcomes you' },
  { u:'beats',      e:'🎵', t:'🎵🎵🎵' },
];

/* ─── Seed messages ─── */
var SEED = {
  general: [
    { id:'s1', u:'yuki',       e:'⭐', t:'hii everyone <3',            ts: Date.now()-3600000 },
    { id:'s2', u:'cloudie',    e:'☁️', t:'heyy!! 💜',                  ts: Date.now()-3500000 },
    { id:'s3', u:'sleepyluna', e:'💤', t:"can't sleep again lol 🌙",   ts: Date.now()-3400000 },
    { id:'s4', u:'kiro',       e:'🔮', t:'welcome to nexora everyone~', ts: Date.now()-3300000, mod:true },
  ],
  anime:  [{ id:'a1', u:'yuki',       e:'⭐', t:'jjk s2 is everything 🌸', ts:Date.now()-7200000 }],
  gaming: [{ id:'g1', u:'pixelghost', e:'👾', t:'anyone playing hades 2?',  ts:Date.now()-5400000 }],
  music:  [{ id:'m1', u:'beats',      e:'🎵', t:'deftones new tour!!',       ts:Date.now()-14400000 }],
  '3am':  [{ id:'t1', u:'sleepyluna', e:'💤', t:'its 4am again :)',          ts:Date.now()-1800000 }],
};

/* ─── Online users ─── */
var USERS = [
  {n:'yuki',       e:'⭐', r:'stargazer',   mod:false},
  {n:'pixelghost', e:'👾', r:'gamer',       mod:false},
  {n:'sleepyluna', e:'💤', r:'insomniac',   mod:false},
  {n:'cloudie',    e:'☁️', r:'artist',      mod:false},
  {n:'kiro',       e:'🔮', r:'moderator',   mod:true },
  {n:'luna',       e:'🌸', r:'moderator',   mod:true },
  {n:'voidz',      e:'🌀', r:'void walker', mod:false},
  {n:'beats',      e:'🎵', r:'music lover', mod:false},
];

/* ─── Emojis ─── */
var EMOJIS = ['😊','💜','🌙','⭐','🦋','😭','👾','🎵','🎨','🌸','💀','✦','🔮','☁️','🌀','🖤','😅','🥹','💤','👀','✨','🎮','💻','🔥','💯'];

/* ═══════════════════════════════════
   STORAGE
═══════════════════════════════════ */
var STORE_KEY = 'nx_chatroom_msgs';

function loadMsgs(room) {
  try {
    var all = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
    return all[room] || SEED[room] || [];
  } catch(e) { return SEED[room] || []; }
}

function saveMsgs(room, msgs) {
  try {
    var all = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
    all[room] = msgs;
    localStorage.setItem(STORE_KEY, JSON.stringify(all));
  } catch(e) {}
}

function makeId() {
  return 'c' + Date.now() + Math.random().toString(36).slice(2, 6);
}

/* ═══════════════════════════════════
   BUILD MESSAGE HTML
═══════════════════════════════════ */
function buildMsg(m) {
  var name  = m.u  || 'unknown';
  var emoji = m.e  || '👤';
  var text  = m.t  || m.text || '';
  var ts    = m.ts || m.time || Date.now();
  var isOwn = (name === CHAT_USER.username);
  var isMod = !!m.mod;

  var nameColor = isMod ? '#d946ef' : isOwn ? '#c084fc' : '#a855f7';

  /* Time */
  function fmtT(t) {
    var d = Date.now() - t;
    if (d < 60000)   return 'just now';
    if (d < 3600000) return Math.floor(d/60000)  + 'm ago';
    return               Math.floor(d/3600000) + 'h ago';
  }

  /* Image part */
  var imgPart = '';
  if (m.img) {
    window['__img_' + m.id] = m.img;
    imgPart =
      '<div style="margin-top:5px;display:inline-block;border-radius:4px;' +
      'overflow:hidden;border:1.5px solid #8b2fc9;' +
      'box-shadow:0 0 12px rgba(139,47,201,.5);">' +
      '<img src="' + m.img + '" ' +
      'style="display:block;max-width:260px;max-height:200px;object-fit:cover;cursor:none;" ' +
      'onclick="chatImgFull(\'' + m.id + '\')">' +
      '</div>';
  }

  /* Text part */
  var txtPart = text
    ? '<div style="font-size:.78rem;color:#d8b4fe;line-height:1.55;' +
      'background:rgba(22,8,48,.55);border:1px solid rgba(139,47,201,.2);' +
      'border-radius:2px;padding:7px 11px;word-break:break-word;">' +
      esc(text) + '</div>'
    : '';

  return (
    '<div style="display:flex;gap:10px;padding:6px 8px;border-radius:3px;' +
    'animation:cMsgIn .25s ease both;' + (isOwn ? 'flex-direction:row-reverse;' : '') + '">' +

      /* Avatar */
      '<div style="width:34px;height:34px;border-radius:2px;flex-shrink:0;' +
      'background:linear-gradient(135deg,#2d1154,#8b2fc9);' +
      'display:flex;align-items:center;justify-content:center;font-size:.9rem;' +
      'border:1px solid rgba(139,47,201,.4);align-self:flex-start;">' +
      emoji + '</div>' +

      /* Content */
      '<div style="display:flex;flex-direction:column;gap:3px;max-width:72%;' +
      (isOwn ? 'align-items:flex-end;' : '') + '">' +

        /* Username */
        '<span style="font-size:.65rem;font-family:Orbitron,sans-serif;' +
        'color:' + nameColor + ';margin-bottom:1px;">' +
        esc(name) + (isMod ? ' ✦' : '') + '</span>' +

        imgPart +
        txtPart +

        /* Time */
        '<span style="font-size:.55rem;color:rgba(124,58,237,.55);margin-top:2px;">' +
        fmtT(ts) + '</span>' +

      '</div>' +
    '</div>'
  );
}

function esc(s) {
  return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

/* ═══════════════════════════════════
   RENDER MESSAGES
═══════════════════════════════════ */
function renderMessages(room) {
  var feed = document.getElementById('chatMessages');
  if (!feed) return;
  var msgs = loadMsgs(room);
  feed.innerHTML =
    '<div style="text-align:center;font-size:.57rem;color:rgba(124,58,237,.4);' +
    'padding:8px 0 4px;">— today —</div>';
  for (var i = 0; i < msgs.length; i++) {
    feed.insertAdjacentHTML('beforeend', buildMsg(msgs[i]));
  }
  scrollBottom();
}

/* ═══════════════════════════════════
   SEND MESSAGE
═══════════════════════════════════ */
function sendMessage() {
  var inp = document.getElementById('chatInput');
  if (!inp) return;

  var text = inp.value.trim();
  if (!text && !pendingImage) { inp.focus(); return; }

  /* Build */
  var msg = {
    id:  makeId(),
    u:   CHAT_USER.username,
    e:   CHAT_USER.avatar || '🌙',
    t:   text,
    img: pendingImage || null,
    ts:  Date.now()
  };

  /* Save */
  var msgs = loadMsgs(currentRoom);
  msgs.push(msg);
  saveMsgs(currentRoom, msgs);

  /* Store image ref */
  if (msg.img) window['__img_' + msg.id] = msg.img;

  /* Append to chat */
  var feed = document.getElementById('chatMessages');
  if (feed) {
    feed.insertAdjacentHTML('beforeend', buildMsg(msg));
    scrollBottom();
  }

  /* Clear */
  inp.value = '';
  clearImg();
  inp.focus();

  /* Auto reply */
  clearTimeout(autoTO);
  autoTO = setTimeout(doAutoReply, 900 + Math.random() * 1400);
}

/* ═══════════════════════════════════
   AUTO REPLY
═══════════════════════════════════ */
function doAutoReply() {
  var r  = REPLIES[Math.floor(Math.random() * REPLIES.length)];
  var ct = document.getElementById('chatTyping');
  var tu = document.getElementById('typingUser');
  if (ct && tu) { tu.textContent = r.u; ct.style.display = 'flex'; }
  setTimeout(function() {
    if (ct) ct.style.display = 'none';
    var reply = { id:makeId(), u:r.u, e:r.e, t:r.t, ts:Date.now(), mod:r.mod||false };
    var msgs = loadMsgs(currentRoom);
    msgs.push(reply);
    saveMsgs(currentRoom, msgs);
    var feed = document.getElementById('chatMessages');
    if (feed) { feed.insertAdjacentHTML('beforeend', buildMsg(reply)); scrollBottom(); }
  }, 700 + Math.random() * 800);
}

/* ═══════════════════════════════════
   SWITCH ROOM
═══════════════════════════════════ */
function switchRoom(room, el) {
  document.querySelectorAll('.room-btn').forEach(function(b) { b.classList.remove('active'); });
  if (el) el.classList.add('active');
  currentRoom = room;
  var meta = ROOMS[room] || { name:'# '+room, desc:'chat room' };
  var tEl = document.getElementById('chatRoomTitle');
  var dEl = document.getElementById('chatRoomDesc');
  var inp = document.getElementById('chatInput');
  if (tEl) tEl.textContent = meta.name;
  if (dEl) dEl.textContent = meta.desc;
  if (inp) inp.placeholder = 'type a message to ' + meta.name + '…';
  var badge = document.getElementById('unread-' + room);
  if (badge) badge.remove();
  clearImg();
  renderMessages(room);
  if (inp) inp.focus();
}

/* ═══════════════════════════════════
   IMAGE UPLOAD
═══════════════════════════════════ */
function handleImg(file) {
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) { showToast('⚠', 'max 5MB~'); return; }
  if (!file.type.match(/image\/(png|jpeg|gif|webp)/)) { showToast('⚠', 'use png/jpg/gif~'); return; }
  var reader = new FileReader();
  reader.onload = function(ev) {
    pendingImage = ev.target.result;
    showImgBar(ev.target.result);
    var inp = document.getElementById('chatInput');
    if (inp) inp.focus();
  };
  reader.readAsDataURL(file);
}

function showImgBar(src) {
  var area = document.querySelector('.chat-input-area');
  if (!area) return;
  var bar = document.getElementById('chatImgBar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'chatImgBar';
    bar.style.cssText =
      'display:none;padding:8px 12px;align-items:center;gap:10px;' +
      'border-bottom:1px solid rgba(139,47,201,.3);background:rgba(11,4,23,.92);';
    area.insertBefore(bar, area.firstChild);
  }
  bar.innerHTML =
    '<img src="' + src + '" style="height:46px;max-width:70px;border-radius:3px;' +
    'object-fit:cover;border:1px solid #8b2fc9;"/>' +
    '<span style="font-size:.65rem;color:#d8b4fe;">image ready · press ➤ to send</span>' +
    '<button onclick="clearImg()" style="margin-left:auto;background:none;border:none;' +
    'color:rgba(124,58,237,.7);font-size:.95rem;cursor:none;padding:0;">✕</button>';
  bar.style.display = 'flex';
}

function clearImg() {
  pendingImage = null;
  var bar = document.getElementById('chatImgBar');
  if (bar) bar.style.display = 'none';
  var fi = document.getElementById('chatImgInput');
  if (fi) fi.value = '';
}

function chatImgFull(id) {
  var src = window['__img_' + id];
  if (!src) return;
  var ov = document.createElement('div');
  ov.style.cssText =
    'position:fixed;inset:0;z-index:9999;background:rgba(4,1,10,.95);' +
    'display:flex;align-items:center;justify-content:center;cursor:none;' +
    'backdrop-filter:blur(14px);';
  ov.innerHTML =
    '<div style="position:relative;max-width:90vw;">' +
    '<img src="' + src + '" style="max-width:100%;max-height:88vh;object-fit:contain;' +
    'border-radius:4px;border:1px solid #8b2fc9;box-shadow:0 0 40px rgba(139,47,201,.6);">' +
    '<button onclick="this.closest(\'div\').parentElement.remove()" ' +
    'style="position:absolute;top:-14px;right:-14px;width:28px;height:28px;' +
    'border-radius:50%;background:#8b2fc9;border:none;color:white;cursor:none;">✕</button>' +
    '</div>';
  ov.onclick = function(e) { if (e.target === ov) ov.remove(); };
  document.body.appendChild(ov);
}

/* ═══════════════════════════════════
   EMOJI PANEL
═══════════════════════════════════ */
function setupEmojis() {
  var panel = document.getElementById('emojiPanel');
  if (!panel) return;
  panel.innerHTML = EMOJIS.map(function(e) {
    return '<span class="ep-em" style="cursor:none" onclick="insertEmoji(\'' + e + '\')">' + e + '</span>';
  }).join('');
}

function toggleEmojiPanel() {
  var p = document.getElementById('emojiPanel');
  if (p) p.classList.toggle('open');
}

function insertEmoji(e) {
  var inp = document.getElementById('chatInput');
  if (inp) { inp.value += e; inp.focus(); }
  var p = document.getElementById('emojiPanel');
  if (p) p.classList.remove('open');
}

/* ═══════════════════════════════════
   USERS LIST
═══════════════════════════════════ */
function renderUsers() {
  var el = document.getElementById('usersList');
  if (!el) return;
  el.innerHTML = USERS.map(function(u) {
    return '<div class="u-item">' +
      '<div class="u-av">' + u.e + '<div class="u-dot"></div></div>' +
      '<div>' +
        '<div class="u-name' + (u.mod ? ' mod' : '') + '">' + u.n + '</div>' +
        '<div class="u-status">' + u.r + '</div>' +
      '</div></div>';
  }).join('');
}

/* ═══════════════════════════════════
   SCROLL + TOAST
═══════════════════════════════════ */
function scrollBottom() {
  var feed = document.getElementById('chatMessages');
  if (feed) feed.scrollTop = feed.scrollHeight;
}

function showToast(icon, msg) {
  var ti = document.getElementById('toastIcon');
  var tm = document.getElementById('toastMsg');
  var t  = document.getElementById('toast');
  if (ti) ti.textContent = icon;
  if (tm) tm.textContent = msg;
  if (t) {
    t.classList.add('show');
    setTimeout(function() { t.classList.remove('show'); }, 3000);
  }
}

/* ═══════════════════════════════════
   INJECT ANIMATION CSS
═══════════════════════════════════ */
(function() {
  var s = document.createElement('style');
  s.textContent =
    '@keyframes cMsgIn{' +
    'from{opacity:0;transform:translateY(6px);}' +
    'to{opacity:1;transform:translateY(0);}}';
  document.head.appendChild(s);
})();

/* ═══════════════════════════════════
   WIRE ALL BUTTONS — runs immediately
═══════════════════════════════════ */

/* Send button */
var _sb = document.getElementById('sendBtn');
if (_sb) {
  _sb.onclick = function(e) {
    if (e) e.preventDefault();
    sendMessage();
  };
}

/* Enter key on input */
var _ci = document.getElementById('chatInput');
if (_ci) {
  _ci.onkeydown = function(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };
}

/* Image attach */
var _ab = document.getElementById('chatAttachBtn');
var _ii = document.getElementById('chatImgInput');
if (_ab && _ii) {
  _ab.onclick = function(e) { e.preventDefault(); _ii.click(); };
  _ii.onchange = function() {
    handleImg(this.files && this.files[0]);
    this.value = '';
  };
}

/* Emoji button */
var _eb = document.querySelector('.chat-emoji-btn');
if (_eb) {
  _eb.onclick = function(e) {
    e.stopPropagation();
    toggleEmojiPanel();
  };
}

/* Close emoji on outside click */
document.addEventListener('click', function(e) {
  if (!e.target.closest('.chat-emoji-btn') && !e.target.closest('.emoji-panel')) {
    var p = document.getElementById('emojiPanel');
    if (p) p.classList.remove('open');
  }
});

/* ═══════════════════════════════════
   START
═══════════════════════════════════ */
renderUsers();
renderMessages(currentRoom);
setupEmojis();
if (_ci) _ci.focus();