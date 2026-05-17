/* ═══════════════════════════════════════════════════════
   friends.js — NEXORA Friends & Private Messages
   
   ✔ Search real registered users
   ✔ Send / accept / decline friend requests
   ✔ Friends list with online status
   ✔ Private conversation window
   ✔ Send text messages + images
   ✔ Unread message indicators
   ✔ Last message preview
   ✔ All saved to localStorage
═══════════════════════════════════════════════════════ */

/* ── Get session ── */
var ME = (function() {
  try {
    var s = localStorage.getItem('nx_session');
    if (s) return JSON.parse(s);
    if (window.NX && NX.DB) return NX.DB.getSession();
  } catch(e) {}
  return null;
})();

if (!ME) { window.location.href = 'hesaa.html'; }

/* ── Init cursor + canvas ── */
if (window.NX) {
  if (NX.initCursor) NX.initCursor();
  if (NX.initCanvas) NX.initCanvas();
}

/* ── Topbar ── */
(function() {
  var n = document.getElementById('tbName');
  var a = document.getElementById('tbAv');
  if (n && ME) n.textContent = ME.username;
  if (a && ME) a.textContent = ME.username.charAt(0).toUpperCase();
})();

/* ═══════════════════════════════════════════
   STORAGE KEYS
═══════════════════════════════════════════ */
var K = {
  friends: 'nx_fr_friends_' + (ME ? ME.username : 'guest'),
  pending: 'nx_fr_pending_' + (ME ? ME.username : 'guest'),  /* incoming */
  sent:    'nx_fr_sent_'    + (ME ? ME.username : 'guest'),   /* outgoing */
  dms:     'nx_dms_',  /* + conversation key */
};

/* ═══════════════════════════════════════════
   STORAGE HELPERS
═══════════════════════════════════════════ */
function lsGet(k, def) {
  try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : def; }
  catch(e) { return def; }
}
function lsSet(k, v) {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch(e) {}
}

function getFriends()  { return lsGet(K.friends, []); }
function getPending()  { return lsGet(K.pending, []); }
function getSent()     { return lsGet(K.sent,    []); }
function setFriends(a) { lsSet(K.friends, a); }
function setPending(a) { lsSet(K.pending, a); }
function setSent(a)    { lsSet(K.sent,    a); }

/* DM storage key: sorted usernames to make it consistent */
function dmKey(userA, userB) {
  return K.dms + [userA, userB].sort().join('__');
}

function getDMs(withUser) { return lsGet(dmKey(ME.username, withUser), []); }
function saveDMs(withUser, msgs) { lsSet(dmKey(ME.username, withUser), msgs); }

function makeId() { return 'id_' + Date.now() + '_' + Math.random().toString(36).slice(2,5); }

function fmtTime(ts) {
  var d = Date.now() - ts;
  if (d < 60000)    return 'just now';
  if (d < 3600000)  return Math.floor(d/60000) + 'm';
  if (d < 86400000) return Math.floor(d/3600000) + 'h';
  return new Date(ts).toLocaleDateString('en',{month:'short',day:'numeric'});
}

function esc(s) {
  return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

/* ═══════════════════════════════════════════
   STATE
═══════════════════════════════════════════ */
var currentTab   = 'friends';
var activeConv   = null;  /* username of open conversation */
var pendingDmImg = null;
var autoReplyTO  = null;
var searchResults = [];

/* ═══════════════════════════════════════════
   TABS
═══════════════════════════════════════════ */
function showTab(tab, btn) {
  currentTab = tab;
  document.querySelectorAll('.fp-tab').forEach(function(b) { b.classList.remove('on'); });
  if (btn) btn.classList.add('on');
  renderList();
}

/* ═══════════════════════════════════════════
   RENDER LEFT LIST
═══════════════════════════════════════════ */
function renderList() {
  updateBadges();
  var el = document.getElementById('fpList');
  if (!el) return;

  if (currentTab === 'friends') {
    renderFriendsList(el);
  } else if (currentTab === 'pending') {
    renderPendingList(el);
  } else {
    renderSearchResults(el);
  }
}

function updateBadges() {
  var fr   = getFriends().length;
  var pend = getPending().length;
  var frB  = document.getElementById('frCountBadge');
  var pB   = document.getElementById('pendCountBadge');
  if (frB)  { frB.textContent  = fr;   frB.style.display  = fr   ? 'inline-flex' : 'none'; }
  if (pB)   { pB.textContent   = pend; pB.style.display   = pend ? 'inline-flex' : 'none'; }
}

/* ── Friends tab ── */
function renderFriendsList(el) {
  var friends = getFriends();
  if (friends.length === 0) {
    el.innerHTML =
      '<div class="fp-empty">' +
      '<span class="fp-empty-icon">🌙</span>' +
      'no friends yet~<br>' +
      '<small style="color:rgba(124,58,237,.5)">use the Find tab to search for users</small>' +
      '</div>';
    return;
  }

  el.innerHTML = friends.map(function(f) {
    var dms    = getDMs(f.username);
    var lastDm = dms.length ? dms[dms.length - 1] : null;
    var unread = lsGet('nx_unread_' + f.username + '_' + ME.username, 0);
    var isActive = activeConv === f.username;

    return '<div class="friend-item' + (isActive ? ' active' : '') + '" ' +
      'onclick="openConv(\'' + esc(f.username) + '\')">' +
      '<div class="fr-av">' +
        (f.avatarImg ? '<img src="'+f.avatarImg+'" alt=""/>' : (f.emoji || '👤')) +
        '<div class="fr-status-dot online"></div>' +
      '</div>' +
      '<div class="fr-info">' +
        '<div class="fr-name">' + esc(f.username) + '</div>' +
        '<div class="fr-last-msg">' +
          (lastDm ? (lastDm.from === ME.username ? 'you: ' : '') + esc(lastDm.text || '📷 image') : 'tap to chat~') +
        '</div>' +
      '</div>' +
      '<div class="fr-meta">' +
        (lastDm ? '<span class="fr-time">' + fmtTime(lastDm.time) + '</span>' : '') +
        (unread > 0 ? '<span class="fr-unread">' + unread + '</span>' : '') +
      '</div>' +
    '</div>';
  }).join('');
}

/* ── Pending tab ── */
function renderPendingList(el) {
  var pending = getPending();
  var sent    = getSent();

  var html = '';

  if (pending.length > 0) {
    html += '<div style="padding:8px 13px 4px;font-size:.58rem;color:var(--nv);letter-spacing:.2em;font-family:var(--fd);">INCOMING REQUESTS</div>';
    html += pending.map(function(f) {
      return '<div class="search-result">' +
        '<div class="fr-av">' + (f.emoji || '👤') + '</div>' +
        '<div class="fr-info">' +
          '<div class="fr-name">' + esc(f.username) + '</div>' +
          '<div class="fr-last-msg">wants to be friends</div>' +
        '</div>' +
        '<div class="fr-actions">' +
          '<button class="fr-btn accept"  onclick="acceptFriend(\'' + esc(f.username) + '\')">✓</button>' +
          '<button class="fr-btn decline" onclick="declineFriend(\'' + esc(f.username) + '\')">✕</button>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  if (sent.length > 0) {
    html += '<div style="padding:8px 13px 4px;font-size:.58rem;color:var(--td);letter-spacing:.2em;font-family:var(--fd);">SENT REQUESTS</div>';
    html += sent.map(function(f) {
      return '<div class="search-result">' +
        '<div class="fr-av">' + (f.emoji || '👤') + '</div>' +
        '<div class="fr-info">' +
          '<div class="fr-name">' + esc(f.username) + '</div>' +
          '<div class="fr-last-msg" style="color:rgba(124,58,237,.5)">request sent · waiting…</div>' +
        '</div>' +
        '<button class="fr-btn remove" onclick="cancelRequest(\'' + esc(f.username) + '\')">cancel</button>' +
      '</div>';
    }).join('');
  }

  if (!html) {
    html = '<div class="fp-empty"><span class="fp-empty-icon">◉</span>no pending requests~</div>';
  }

  el.innerHTML = html;
}

/* ── Search tab ── */
function renderSearchResults(el) {
  if (searchResults.length === 0) {
    el.innerHTML =
      '<div class="fp-empty">' +
      '<span class="fp-empty-icon">⌕</span>' +
      'type a username above<br>and press search~' +
      '</div>';
    return;
  }

  var friends = getFriends().map(function(f) { return f.username; });
  var sent    = getSent().map(function(f) { return f.username; });

  el.innerHTML = searchResults.map(function(u) {
    var isFriend = friends.indexOf(u.username) > -1;
    var isSent   = sent.indexOf(u.username) > -1;
    var isMe     = u.username === ME.username;
    if (isMe) return '';

    var actionHTML = isFriend
      ? '<span style="font-size:.62rem;color:var(--glow)">✓ friends</span>'
      : isSent
        ? '<span style="font-size:.62rem;color:var(--td)">sent~</span>'
        : '<button class="fr-btn add" onclick="sendRequest(\'' + esc(u.username) + '\',\'' + esc(u.avatar||'👤') + '\')">+ add</button>';

    return '<div class="search-result">' +
      '<div class="fr-av">' + (u.avatar || '👤') + '</div>' +
      '<div class="fr-info">' +
        '<div class="fr-name">' + esc(u.username) + '</div>' +
        '<div class="fr-last-msg">' + esc(u.role || 'dreamer') + '</div>' +
      '</div>' +
      actionHTML +
    '</div>';
  }).join('');
}

/* ═══════════════════════════════════════════
   SEARCH USERS
═══════════════════════════════════════════ */
function searchUsers() {
  var q = ((document.getElementById('frSearch')||{}).value||'').trim().toLowerCase();
  if (!q) { showToast('⚠', 'enter a username to search~'); return; }

  var users = [];
  /* Try NX.DB first */
  if (window.NX && NX.DB) {
    users = NX.DB.getUsers();
  } else {
    try {
      users = JSON.parse(localStorage.getItem('nx_users') || '[]');
    } catch(e) {}
  }

  searchResults = users.filter(function(u) {
    return u.username && u.username.toLowerCase().includes(q) && u.username !== ME.username;
  });

  /* Switch to search tab */
  currentTab = 'search';
  document.querySelectorAll('.fp-tab').forEach(function(b) { b.classList.remove('on'); });
  var searchTab = document.getElementById('tabSearch');
  if (searchTab) searchTab.classList.add('on');
  renderList();
}

/* ═══════════════════════════════════════════
   FRIEND ACTIONS
═══════════════════════════════════════════ */
function sendRequest(username, emoji) {
  var sent = getSent();
  if (sent.find(function(f) { return f.username === username; })) return;
  sent.push({ username: username, emoji: emoji || '👤', time: Date.now() });
  setSent(sent);
  renderList();
  showToast('♡', 'friend request sent to ' + username + '~');
}

function cancelRequest(username) {
  setSent(getSent().filter(function(f) { return f.username !== username; }));
  renderList();
  showToast('◇', 'request cancelled~');
}

function acceptFriend(username) {
  var pending = getPending();
  var req     = pending.find(function(f) { return f.username === username; });
  if (!req) return;
  /* Add to friends */
  var friends = getFriends();
  if (!friends.find(function(f) { return f.username === username; })) {
    friends.push({ username: username, emoji: req.emoji || '👤', time: Date.now() });
    setFriends(friends);
  }
  /* Remove from pending */
  setPending(pending.filter(function(f) { return f.username !== username; }));
  renderList();
  updateBadges();
  showToast('✦', username + ' is now your friend~ 💜');
}

function declineFriend(username) {
  setPending(getPending().filter(function(f) { return f.username !== username; }));
  renderList();
  showToast('◇', 'request declined~');
}

function removeFriend(username) {
  if (!confirm('Remove ' + username + ' from friends?')) return;
  setFriends(getFriends().filter(function(f) { return f.username !== username; }));
  if (activeConv === username) closeConv();
  renderList();
  showToast('◇', 'friend removed~');
}

function unfriendActive() {
  if (activeConv) removeFriend(activeConv);
}

/* ═══════════════════════════════════════════
   CONVERSATION
═══════════════════════════════════════════ */
function openConv(username) {
  activeConv = username;
  var friends = getFriends();
  var friend  = friends.find(function(f) { return f.username === username; }) || { username: username, emoji: '👤' };

  /* Mark as read */
  lsSet('nx_unread_' + username + '_' + ME.username, 0);

  /* Show conversation panel */
  var empty  = document.getElementById('convEmpty');
  var active = document.getElementById('convActive');
  if (empty)  empty.style.display  = 'none';
  if (active) { active.style.display = 'flex'; }

  /* Update header */
  var avEl   = document.getElementById('convAvatar');
  var nameEl = document.getElementById('convName');
  var statEl = document.getElementById('convStatusText');
  if (avEl)   avEl.textContent   = friend.emoji || '👤';
  if (nameEl) nameEl.textContent = username;
  if (statEl) statEl.textContent = 'online';

  /* Load messages */
  renderConvMessages(username);

  /* Update friend list highlight */
  renderList();

  /* Focus input */
  var inp = document.getElementById('dmInput');
  if (inp) inp.focus();
}

function closeConv() {
  activeConv = null;
  var empty  = document.getElementById('convEmpty');
  var active = document.getElementById('convActive');
  if (empty)  empty.style.display  = 'flex';
  if (active) active.style.display = 'none';
}

function renderConvMessages(username) {
  var el = document.getElementById('convMessages');
  if (!el) return;
  var msgs = getDMs(username);

  if (msgs.length === 0) {
    el.innerHTML =
      '<div style="text-align:center;padding:28px;color:var(--td);font-size:.7rem;line-height:2">' +
      'no messages yet~<br>' +
      '<small style="color:rgba(124,58,237,.4)">say hi! 💜</small>' +
      '</div>';
    return;
  }

  el.innerHTML = msgs.map(function(m) { return buildDmHTML(m, username); }).join('');
  el.scrollTop = el.scrollHeight;
}

function buildDmHTML(m, withUser) {
  var isOwn  = m.from === ME.username;
  var friend = getFriends().find(function(f) { return f.username === withUser; }) || {};
  var emoji  = isOwn ? (ME.avatar || '🌙') : (friend.emoji || '👤');

  var imgHTML = m.img
    ? '<div class="dm-img-wrap" onclick="openDmImg(\'' + m.id + '\')">' +
      '<img class="dm-img" src="' + m.img + '" alt="image"/>' +
      '</div>'
    : '';
  var txtHTML = m.text
    ? '<div class="dm-bubble">' + esc(m.text) + '</div>'
    : '';

  window['__dmimg_' + m.id] = m.img;

  return '<div class="dm-msg' + (isOwn ? ' own' : '') + '">' +
    '<div class="dm-av">' + emoji + '</div>' +
    '<div class="dm-content">' +
      '<div class="dm-name">' + esc(m.from) + '</div>' +
      imgHTML + txtHTML +
      '<div class="dm-time">' + fmtTime(m.time) + '</div>' +
    '</div>' +
  '</div>';
}

function openDmImg(id) {
  var src = window['__dmimg_' + id];
  if (!src) return;
  var ov = document.createElement('div');
  ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(4,1,10,.96);' +
    'display:flex;align-items:center;justify-content:center;cursor:none;backdrop-filter:blur(14px);';
  ov.innerHTML = '<div style="position:relative;max-width:90vw;">' +
    '<img src="'+src+'" style="max-width:100%;max-height:88vh;object-fit:contain;' +
    'border-radius:4px;border:1px solid var(--nv);box-shadow:0 0 40px rgba(139,47,201,.6);">' +
    '<button onclick="this.closest(\'div\').parentElement.remove()" ' +
    'style="position:absolute;top:-14px;right:-14px;width:28px;height:28px;border-radius:50%;' +
    'background:var(--nv);border:none;color:white;cursor:none;">✕</button></div>';
  ov.onclick = function(e) { if (e.target===ov) ov.remove(); };
  document.body.appendChild(ov);
}

/* ═══════════════════════════════════════════
   SEND MESSAGE
═══════════════════════════════════════════ */
function sendDm() {
  if (!activeConv) return;
  var inp  = document.getElementById('dmInput');
  var text = inp ? inp.value.trim() : '';
  if (!text && !pendingDmImg) { if (inp) inp.focus(); return; }

  var msg = {
    id:   makeId(),
    from: ME.username,
    to:   activeConv,
    text: text,
    img:  pendingDmImg || null,
    time: Date.now()
  };

  /* Save */
  var msgs = getDMs(activeConv);
  msgs.push(msg);
  saveDMs(activeConv, msgs);

  /* Clear */
  if (inp) inp.value = '';
  clearDmImg();

  /* Render */
  appendDmMessage(msg);

  /* Auto reply after delay */
  clearTimeout(autoReplyTO);
  autoReplyTO = setTimeout(function() { doAutoReply(activeConv); }, 1200 + Math.random()*1500);
}

function appendDmMessage(m) {
  var el = document.getElementById('convMessages');
  if (!el || !activeConv) return;

  /* Remove empty state if present */
  var emptyMsg = el.querySelector('[style*="text-align:center"]');
  if (emptyMsg) emptyMsg.remove();

  el.insertAdjacentHTML('beforeend', buildDmHTML(m, activeConv));
  el.scrollTop = el.scrollHeight;

  /* Update friend list preview */
  renderFriendsList(document.getElementById('fpList'));
}

/* ── Auto reply ── */
var AUTO_REPLIES = [
  'omg same 😭', 'that\'s so real 💜', 'heyy!!',
  'wait tell me more', 'lol 😭', 'no way!!',
  'i feel that 🌙', 'ugh YES', '💜💜💜',
  'ok that\'s kind of iconic', 'bestie 🦋', 'real talk 👀',
];

function doAutoReply(username) {
  if (activeConv !== username) return;

  /* Show typing */
  var typing = document.getElementById('dmTyping');
  var tName  = document.getElementById('dmTypingName');
  if (typing && tName) { tName.textContent = username; typing.classList.add('show'); }

  setTimeout(function() {
    if (typing) typing.classList.remove('show');
    if (activeConv !== username) return;

    var reply = {
      id:   makeId(),
      from: username,
      to:   ME.username,
      text: AUTO_REPLIES[Math.floor(Math.random() * AUTO_REPLIES.length)],
      img:  null,
      time: Date.now()
    };

    var msgs = getDMs(username);
    msgs.push(reply);
    saveDMs(username, msgs);
    appendDmMessage(reply);
  }, 700 + Math.random()*800);
}

/* ═══════════════════════════════════════════
   IMAGE IN DM
═══════════════════════════════════════════ */
function handleDmImg(event) {
  var file = event.target.files && event.target.files[0];
  if (!file) return;
  if (file.size > 5*1024*1024) { showToast('⚠','max 5MB~'); return; }
  if (!file.type.match(/image\/(png|jpeg|gif|webp)/)) { showToast('⚠','use png/jpg/gif~'); return; }
  var reader = new FileReader();
  reader.onload = function(e) {
    pendingDmImg = e.target.result;
    var bar   = document.getElementById('dmImgPreviewBar');
    var thumb = document.getElementById('dmImgPreviewThumb');
    if (thumb) thumb.src = e.target.result;
    if (bar)   bar.classList.add('show');
    var inp = document.getElementById('dmInput');
    if (inp) inp.focus();
  };
  reader.readAsDataURL(file);
}

function clearDmImg() {
  pendingDmImg = null;
  var bar = document.getElementById('dmImgPreviewBar');
  var fi  = document.getElementById('dmFileInput');
  if (bar) bar.classList.remove('show');
  if (fi)  fi.value = '';
}

/* ═══════════════════════════════════════════
   TOAST
═══════════════════════════════════════════ */
var _tTO = null;
function showToast(icon, msg) {
  clearTimeout(_tTO);
  var ti = document.getElementById('toastIcon');
  var tm = document.getElementById('toastMsg');
  var t  = document.getElementById('toast');
  if (ti) ti.textContent = icon;
  if (tm) tm.textContent = msg;
  if (t) {
    t.classList.add('show');
    _tTO = setTimeout(function() { t.classList.remove('show'); }, 3000);
  }
}

/* ═══════════════════════════════════════════
   WIRE ALL BUTTONS
═══════════════════════════════════════════ */

/* Send button */
var _dmSend = document.getElementById('dmSendBtn');
if (_dmSend) {
  _dmSend.onclick = function(e) { e.preventDefault(); sendDm(); };
}

/* Enter key on DM input */
var _dmInp = document.getElementById('dmInput');
if (_dmInp) {
  _dmInp.onkeydown = function(e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendDm(); }
  };
}

/* Search enter key */
var _frSearch = document.getElementById('frSearch');
if (_frSearch) {
  _frSearch.onkeydown = function(e) {
    if (e.key === 'Enter') searchUsers();
  };
}

/* ═══════════════════════════════════════════
   SIMULATE: Add a demo friend request
   so the page isn't empty on first load
═══════════════════════════════════════════ */
(function seedDemoData() {
  /* Only seed if no friends and no pending requests */
  if (getFriends().length > 0 || getPending().length > 0) return;

  /* Simulate yuki sent a friend request */
  var pending = getPending();
  if (!pending.find(function(f){ return f.username==='yuki'; })) {
    pending.push({ username:'yuki', emoji:'⭐', time: Date.now()-300000 });
    setPending(pending);
  }
})();

/* ═══════════════════════════════════════════
   START
═══════════════════════════════════════════ */
renderList();