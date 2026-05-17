/* forums.js — NEXORA Forums */
/* No 'use strict' — all functions must be global for onclick to work */

/* ── Auth ── */
var FORUM_USER = null;
try {
  /* Try all possible session keys */
  var _keys = ['nx_session', 'nexora_session', 'nx_session'];
  for (var _ki = 0; _ki < _keys.length; _ki++) {
    var _fs = localStorage.getItem(_keys[_ki]);
    if (_fs) { FORUM_USER = JSON.parse(_fs); break; }
  }
  /* Also try NX.DB if available */
  if (!FORUM_USER && window.NX && NX.DB) {
    FORUM_USER = NX.DB.getSession();
  }
} catch(e) {}

/* If still no user — use guest so page doesn't break */
if (!FORUM_USER) {
  FORUM_USER = { username: 'guest', avatar: '👤' };
}

/* ── Init NX if available ── */
if (window.NX) {
  if (NX.initCursor) NX.initCursor();
  if (NX.initCanvas) NX.initCanvas();
  if (NX.populateNav) NX.populateNav('forums');
}

/* ── Update topbar ── */
var _ftbN = document.getElementById('tbName');
var _ftbA = document.getElementById('tbAv');
var _fsaN = document.getElementById('sidebarName');
var _fsaA = document.getElementById('sidebarAvatar');
if (_ftbN && FORUM_USER) _ftbN.textContent = FORUM_USER.username;
if (_ftbA && FORUM_USER) _ftbA.textContent = FORUM_USER.username.charAt(0).toUpperCase();
if (_fsaN && FORUM_USER) _fsaN.textContent = FORUM_USER.username;
if (_fsaA && FORUM_USER) _fsaA.textContent = FORUM_USER.username.charAt(0).toUpperCase();

/* ── State ── */
var currentFilter = 'all';
var currentSort   = 'new';
var activePostId  = null;
var postImgData   = null;

/* ── Posts storage ── */
var POSTS_KEY = 'nx_posts';

function getPosts() {
  try {
    var v = localStorage.getItem(POSTS_KEY);
    return v ? JSON.parse(v) : getDefaultPosts();
  } catch(e) { return getDefaultPosts(); }
}

function savePosts(posts) {
  try { localStorage.setItem(POSTS_KEY, JSON.stringify(posts)); } catch(e) {}
}

function getDefaultPosts() {
  return [
    { id:'dp1', author:'yuki',       avatar:'⭐', category:'Anime & Manga',  title:'jujutsu kaisen s2 — ep 18 REACTION',      body:"ok i was NOT prepared 😭 gojo's past arc is everything", likes:['demo'], comments:[{author:'cloudie',avatar:'☁️',text:'same 😭💜',time:Date.now()-120000}], time:Date.now()-900000 },
    { id:'dp2', author:'cloudie',    avatar:'☁️', category:'Art & Design',   title:'my new digital art ✦ cyber angel wip',    body:"finished at 4am. cyber angel floating in the void 💜", likes:[], comments:[], time:Date.now()-10800000 },
    { id:'dp3', author:'sleepyluna', avatar:'💤', category:'Midnight Talks', title:"can't sleep again… anyone awake at 4am?", body:"nexora is the only thing keeping me sane rn 🌙", likes:['demo'], comments:[], time:Date.now()-21600000 },
    { id:'dp4', author:'pixelghost', avatar:'👾', category:'Gaming',         title:'hades 2 early access first impressions',  body:"after 6hrs straight: it's perfect. supergiant cooked.", likes:[], comments:[], time:Date.now()-32400000 },
  ];
}

function makeId() {
  return 'p_' + Date.now() + '_' + Math.random().toString(36).slice(2,6);
}

function fmtTime(ts) {
  var d = Date.now() - ts;
  if (d < 60000)    return 'just now';
  if (d < 3600000)  return Math.floor(d/60000)  + ' min ago';
  if (d < 86400000) return Math.floor(d/3600000) + ' hr ago';
  return new Date(ts).toLocaleDateString('en',{month:'short',day:'numeric'});
}

function getAv(u) {
  var m={yuki:'⭐',cloudie:'☁️',demo:'🌙',pixelghost:'👾',sleepyluna:'💤',kiro:'🔮',luna:'🌸'};
  return m[u]||'👤';
}

function getColor(u) {
  var m={kiro:'#d946ef',luna:'#d946ef',yuki:'#c084fc',cloudie:'#d946ef'};
  return m[u]||'#a855f7';
}

function escH(s) {
  return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

/* ════════════════════════════════════════
   RENDER FEED
════════════════════════════════════════ */
function renderFeed() {
  var feed = document.getElementById('forumFeed');
  if (!feed) return;
  var posts = getPosts().slice();

  if (currentFilter !== 'all') {
    posts = posts.filter(function(p){ return p.category === currentFilter; });
  }
  if (currentSort === 'mine') {
    posts = posts.filter(function(p){ return p.author === FORUM_USER.username; });
  }
  if (currentSort === 'top') {
    posts.sort(function(a,b){ return (b.likes||[]).length - (a.likes||[]).length; });
  } else {
    posts.sort(function(a,b){ return b.time - a.time; });
  }

  if (posts.length === 0) {
    feed.innerHTML =
      '<div style="text-align:center;padding:36px;color:var(--td);font-size:.78rem">' +
      'no posts yet~ be the first! ✦</div>';
    return;
  }
  feed.innerHTML = posts.map(buildCard).join('');
}

function buildCard(p) {
  var liked  = (p.likes||[]).indexOf(FORUM_USER.username) > -1;
  var isMine = p.author === FORUM_USER.username;
  var imgHTML = p.img
    ? '<img src="'+p.img+'" style="width:calc(100% - 28px);margin:0 14px 10px;border-radius:3px;max-height:240px;object-fit:cover;border:1px solid rgba(139,47,201,.4);display:block;">'
    : '';
  return (
    '<div class="post-card" id="fc-'+p.id+'">' +
      '<div class="pc-header">' +
        '<div class="pc-av">'+(p.avatar||getAv(p.author))+'</div>' +
        '<div style="flex:1">' +
          '<div class="pc-user" style="color:'+getColor(p.author)+'">'+escH(p.author)+'</div>' +
          '<div class="pc-sub">' +
            '<span class="pc-cat">'+escH(p.category)+'</span>' +
            '<span>·</span>' +
            '<span>'+fmtTime(p.time)+'</span>' +
          '</div>' +
        '</div>' +
        (isMine ? '<button class="pc-more" onclick="deletePost(\''+p.id+'\')">✕</button>' : '') +
      '</div>' +
      '<div class="pc-title">'+escH(p.title)+'</div>' +
      (p.body ? '<div class="pc-body">'+escH(p.body)+'</div>' : '') +
      imgHTML +
      '<div class="pc-footer">' +
        '<button class="pc-action'+(liked?' liked':'')+'" onclick="likePost(\''+p.id+'\')">💜 '+(p.likes||[]).length+'</button>' +
        '<button class="pc-action" onclick="openComments(\''+p.id+'\')">💬 '+(p.comments||[]).length+'</button>' +
        '<button class="pc-action" onclick="alert(\'saved~ 🔖\')">🔖 save</button>' +
      '</div>' +
    '</div>'
  );
}

/* ════════════════════════════════════════
   FILTER + SORT — GLOBAL
════════════════════════════════════════ */
window.filterCategory = function(cat) {
  currentFilter = cat;
  document.querySelectorAll('.sidebar .nav-item').forEach(function(el){
    el.classList.remove('active');
  });
  if (event && event.target) {
    var ni = event.target.closest('.nav-item');
    if (ni) ni.classList.add('active');
  }
  var titleEl = document.getElementById('feedTitle');
  if (titleEl) titleEl.textContent = cat === 'all' ? 'ALL POSTS' : cat.toUpperCase();
  if (window.CategoryTheme) CategoryTheme.apply(cat);
  renderFeed();
};

window.sortPosts = function(type, btn) {
  currentSort = type;
  document.querySelectorAll('.sh-filter').forEach(function(b){ b.classList.remove('active'); });
  if (btn) btn.classList.add('active');
  renderFeed();
};

/* ════════════════════════════════════════
   CREATE POST — GLOBAL
════════════════════════════════════════ */
window.createPost = function() {
  var titleEl = document.getElementById('postTitle');
  var bodyEl  = document.getElementById('postBody');
  var catEl   = document.getElementById('postCategory');

  var title = titleEl ? titleEl.value.trim() : '';
  var body  = bodyEl  ? bodyEl.value.trim()  : '';
  var cat   = catEl   ? catEl.value          : 'General';

  /* Validate */
  if (!title) {
    alert('Please add a title~');
    if (titleEl) titleEl.focus();
    return;
  }
  if (!body && !postImgData) {
    alert('Please write something or add an image~');
    if (bodyEl) bodyEl.focus();
    return;
  }

  /* Build */
  var newPost = {
    id:       makeId(),
    author:   FORUM_USER.username,
    avatar:   FORUM_USER.avatar || getAv(FORUM_USER.username),
    category: cat,
    title:    title,
    body:     body,
    img:      postImgData || null,
    likes:    [],
    comments: [],
    time:     Date.now()
  };

  /* Save */
  var posts = getPosts();
  posts.unshift(newPost); /* add at top */
  savePosts(posts);

  /* Clear form */
  if (titleEl) titleEl.value = '';
  if (bodyEl)  bodyEl.value  = '';
  clearPostImg();

  /* Re-render */
  renderFeed();

  /* Toast */
  var t = document.getElementById('toast');
  var tm = document.getElementById('toastMsg');
  var ti = document.getElementById('toastIcon');
  if (ti) ti.textContent = '✦';
  if (tm) tm.textContent = 'post published~ 💜';
  if (t) {
    t.classList.add('show');
    setTimeout(function(){ t.classList.remove('show'); }, 3000);
  }

  /* Scroll to feed */
  var feed = document.getElementById('forumFeed');
  if (feed) feed.scrollIntoView({ behavior:'smooth', block:'start' });
};

/* ── Image for post ── */
window.clearPostImg = function() {
  postImgData = null;
  var prev = document.getElementById('postImgPreview');
  if (prev) prev.innerHTML = '';
  var fi = document.getElementById('postImgInput');
  if (fi) fi.value = '';
};

function clearPostImg() { window.clearPostImg(); }

function handlePostImg(file) {
  if (!file) return;
  if (file.size > 8*1024*1024) { alert('Max 8MB'); return; }
  if (!file.type.match(/image\/(png|jpeg|gif|webp)/)) { alert('Use png/jpg/gif'); return; }
  var reader = new FileReader();
  reader.onload = function(e) {
    postImgData = e.target.result;
    var prev = document.getElementById('postImgPreview');
    if (prev) {
      prev.innerHTML =
        '<div style="position:relative;display:inline-block;margin-bottom:8px;">' +
        '<img src="'+e.target.result+'" style="max-height:110px;border-radius:3px;border:1px solid #8b2fc9;object-fit:cover;">' +
        '<button onclick="clearPostImg()" style="position:absolute;top:-8px;right:-8px;width:20px;height:20px;border-radius:50%;background:#dc2626;border:none;color:white;font-size:.65rem;cursor:none;">✕</button>' +
        '</div>';
    }
  };
  reader.readAsDataURL(file);
}

/* ════════════════════════════════════════
   LIKE + DELETE — GLOBAL
════════════════════════════════════════ */
window.likePost = function(id) {
  var posts = getPosts();
  var p = posts.find(function(x){ return x.id===id; });
  if (!p) return;
  p.likes = p.likes||[];
  var idx = p.likes.indexOf(FORUM_USER.username);
  if (idx > -1) p.likes.splice(idx,1);
  else p.likes.push(FORUM_USER.username);
  savePosts(posts);
  renderFeed();
};

window.deletePost = function(id) {
  if (!confirm('Delete this post?')) return;
  var posts = getPosts().filter(function(p){
    return !(p.id===id && p.author===FORUM_USER.username);
  });
  savePosts(posts);
  renderFeed();
};

/* ════════════════════════════════════════
   COMMENTS — GLOBAL
════════════════════════════════════════ */
window.openComments = function(id) {
  activePostId = id;
  var p = getPosts().find(function(x){ return x.id===id; });
  if (!p) return;
  var el = document.getElementById('modalPostTitle');
  if (el) el.textContent = p.title;
  renderModalComments(p);
  var m = document.getElementById('commentModal');
  if (m) m.classList.add('open');
  setTimeout(function(){
    var ci = document.getElementById('commentInput');
    if (ci) ci.focus();
  }, 100);
};

window.closeCommentModal = function() {
  var m = document.getElementById('commentModal');
  if (m) m.classList.remove('open');
  activePostId = null;
};

function renderModalComments(p) {
  var el = document.getElementById('modalComments');
  if (!el) return;
  var comments = p.comments||[];
  if (comments.length === 0) {
    el.innerHTML = '<div style="text-align:center;padding:16px;color:var(--td);font-size:.72rem">no comments yet~ ✦</div>';
    return;
  }
  el.innerHTML = comments.map(function(c){
    return '<div class="comment-item">' +
      '<div class="cm-av-sm">'+(c.avatar||getAv(c.author))+'</div>' +
      '<div>' +
        '<div style="font-size:.65rem;color:'+getColor(c.author)+';margin-bottom:2px">'+
        escH(c.author)+'</div>' +
        '<div style="font-size:.72rem;color:var(--td)">'+escH(c.text)+'</div>' +
      '</div></div>';
  }).join('');
}

window.submitComment = function() {
  if (!activePostId) return;
  var input = document.getElementById('commentInput');
  var text  = input ? input.value.trim() : '';
  if (!text) return;
  var posts = getPosts();
  var p = posts.find(function(x){ return x.id===activePostId; });
  if (!p) return;
  p.comments = p.comments||[];
  p.comments.push({
    author: FORUM_USER.username,
    avatar: FORUM_USER.avatar||getAv(FORUM_USER.username),
    text:   text,
    time:   Date.now()
  });
  savePosts(posts);
  if (input) input.value = '';
  renderModalComments(p);
  renderFeed();
};

/* ════════════════════════════════════════
   WIRE BUTTONS ON LOAD
════════════════════════════════════════ */
/* Image attach button */
var _fImgBtn = document.getElementById('postImgBtn');
var _fImgInp = document.getElementById('postImgInput');
if (_fImgBtn && _fImgInp) {
  _fImgBtn.onclick = function(e) { e.preventDefault(); _fImgInp.click(); };
  _fImgInp.onchange = function() {
    handlePostImg(this.files && this.files[0]);
    this.value = '';
  };
}

/* Comment modal overlay click */
document.addEventListener('click', function(e){
  if (e.target && e.target.id === 'commentModal') window.closeCommentModal();
});

/* Ctrl+Enter shortcut */
document.addEventListener('keydown', function(e){
  if (e.key==='Enter' && e.ctrlKey) {
    var a = document.activeElement;
    if (a && (a.id==='postTitle'||a.id==='postBody')) window.createPost();
    if (a && a.id==='commentInput') window.submitComment();
  }
});

/* ════════════════════════════════════════
   START
════════════════════════════════════════ */
renderFeed();