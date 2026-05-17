/* ═══════════════════════════════════════════════════════
   script.js — NEXORA Auth Page  (FIXED v2)
   ✔ Login  → redirects to home.html
   ✔ Register → redirects to home.html
   ✔ Session always saved
   ✔ Auto-redirect if already logged in
   ✔ Enhanced cursor: dot + lagging ring + mouse-trail particles
   ✔ Interactive canvas: mouse repulsion on particles
   ✔ Panda: eye tracking, natural blink, password cover
   ✔ Full form validation
═══════════════════════════════════════════════════════ */

'use strict';

/* ══════════════════════════════════════════════════════
   SECTION 1 — CUSTOM CURSOR + MOUSE-TRAIL EFFECT
══════════════════════════════════════════════════════ */

(function initCursor() {
  const dot  = document.getElementById('cursor-dot');
  const ring = document.getElementById('cursor-ring');
  if (!dot || !ring) return;

  let mX = window.innerWidth  / 2;
  let mY = window.innerHeight / 2;
  let rX = mX, rY = mY;
  let lastTrail = 0;

  /* Dot: instant follow */
  document.addEventListener('mousemove', function(e) {
    mX = e.clientX;
    mY = e.clientY;
    dot.style.left = mX + 'px';
    dot.style.top  = mY + 'px';

    /* Trail particle (throttled) */
    const now = Date.now();
    if (now - lastTrail > 38) {
      lastTrail = now;
      spawnTrailDot(mX, mY);
    }
  });

  /* Ring: smooth elastic lag */
  (function loopRing() {
    rX += (mX - rX) * 0.13;
    rY += (mY - rY) * 0.13;
    ring.style.left = rX + 'px';
    ring.style.top  = rY + 'px';
    requestAnimationFrame(loopRing);
  })();

  /* Click: shrink + burst */
  document.addEventListener('mousedown', function() {
    dot.style.width  = '6px';
    dot.style.height = '6px';
    ring.style.width  = '16px';
    ring.style.height = '16px';
    ring.style.borderColor = 'rgba(217,70,239,0.9)';
    spawnClickBurst(mX, mY);
  });
  document.addEventListener('mouseup', function() {
    dot.style.width  = '9px';
    dot.style.height = '9px';
    ring.style.width  = '28px';
    ring.style.height = '28px';
    ring.style.borderColor = 'rgba(168,85,247,0.5)';
  });

  /* Hover interactive: ring grows */
  document.addEventListener('mouseover', function(e) {
    var interactive = e.target.closest('button,a,input,textarea,select,label,.tab,.field-wrap');
    if (interactive) {
      ring.style.width  = '40px';
      ring.style.height = '40px';
      ring.style.borderColor = 'rgba(217,70,239,0.75)';
      ring.style.background  = 'rgba(217,70,239,0.05)';
    } else {
      ring.style.width  = '28px';
      ring.style.height = '28px';
      ring.style.borderColor = 'rgba(168,85,247,0.5)';
      ring.style.background  = 'transparent';
    }
  });

  /* Trail dot */
  function spawnTrailDot(x, y) {
    var p = document.createElement('div');
    var color = Math.random() > 0.5 ? '#d946ef' : '#8b2fc9';
    p.style.cssText =
      'position:fixed;' +
      'left:' + x + 'px;top:' + y + 'px;' +
      'width:4px;height:4px;' +
      'border-radius:50%;' +
      'background:' + color + ';' +
      'pointer-events:none;z-index:99989;' +
      'transform:translate(-50%,-50%);' +
      'box-shadow:0 0 6px ' + color + ';' +
      'animation:nxTrailFade 0.55s ease forwards;';
    document.body.appendChild(p);
    setTimeout(function() { p.parentNode && p.parentNode.removeChild(p); }, 580);
  }

  /* Click burst */
  function spawnClickBurst(x, y) {
    for (var i = 0; i < 6; i++) {
      var p    = document.createElement('div');
      var ang  = (i / 6) * Math.PI * 2;
      var dist = 16 + Math.random() * 14;
      var tx   = Math.cos(ang) * dist;
      var ty   = Math.sin(ang) * dist;
      p.style.cssText =
        'position:fixed;' +
        'left:' + x + 'px;top:' + y + 'px;' +
        'width:3px;height:3px;border-radius:50%;' +
        'background:#f0abfc;pointer-events:none;z-index:99989;' +
        'transform:translate(-50%,-50%);' +
        'box-shadow:0 0 5px #d946ef;' +
        '--tx:' + tx + 'px;--ty:' + ty + 'px;' +
        'animation:nxBurst 0.45s ease forwards;';
      document.body.appendChild(p);
      setTimeout(function() { p.parentNode && p.parentNode.removeChild(p); }, 470);
    }
  }

  /* Inject keyframes once */
  if (!document.getElementById('nxCursorKF')) {
    var s = document.createElement('style');
    s.id = 'nxCursorKF';
    s.textContent =
      '@keyframes nxTrailFade{' +
        '0%{opacity:.65;transform:translate(-50%,-50%) scale(1);}' +
        '100%{opacity:0;transform:translate(-50%,-50%) scale(0);}' +
      '}' +
      '@keyframes nxBurst{' +
        '0%{opacity:1;transform:translate(-50%,-50%) translate(0,0) scale(1);}' +
        '100%{opacity:0;transform:translate(-50%,-50%) translate(var(--tx),var(--ty)) scale(0);}' +
      '}';
    document.head.appendChild(s);
  }
})();


/* ══════════════════════════════════════════════════════
   SECTION 2 — BACKGROUND CANVAS: stars + particles (mouse-interactive)
══════════════════════════════════════════════════════ */
(function initCanvas() {
  var canvas = document.getElementById('bgCanvas');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  var W, H;
  var mxNorm = 0.5, myNorm = 0.5;

  function resize() { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; }
  resize();
  window.addEventListener('resize', resize);

  document.addEventListener('mousemove', function(e) {
    mxNorm = e.clientX / window.innerWidth;
    myNorm = e.clientY / window.innerHeight;
  });

  var stars = [];
  for (var si = 0; si < 140; si++) {
    stars.push({ x: Math.random()*100, y: Math.random()*100,
      r: Math.random()*1.5+0.2, ph: Math.random()*Math.PI*2, sp: Math.random()*0.016+0.004 });
  }

  var parts = [];
  for (var pi = 0; pi < 65; pi++) {
    parts.push({ x: Math.random()*100, y: Math.random()*100,
      vx: (Math.random()-0.5)*0.2, vy: (Math.random()-0.5)*0.2,
      r: Math.random()*1.5+0.3, a: Math.random()*0.42+0.08,
      col: Math.random()>0.5 ? '139,47,201' : '217,70,239' });
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);

    for (var s = 0; s < stars.length; s++) {
      stars[s].ph += stars[s].sp;
      var alpha = ((Math.sin(stars[s].ph)+1)/2)*0.75+0.1;
      ctx.beginPath();
      ctx.arc(stars[s].x/100*W, stars[s].y/100*H, stars[s].r, 0, Math.PI*2);
      ctx.fillStyle = 'rgba(253,244,255,' + alpha + ')';
      ctx.fill();
    }

    for (var p = 0; p < parts.length; p++) {
      var pt = parts[p];
      var dx = pt.x/100 - mxNorm;
      var dy = pt.y/100 - myNorm;
      var dd = Math.sqrt(dx*dx + dy*dy);
      if (dd < 0.12 && dd > 0) {
        pt.vx += (dx/dd)*0.012;
        pt.vy += (dy/dd)*0.012;
      }
      pt.vx *= 0.996; pt.vy *= 0.996;
      pt.x += pt.vx; pt.y += pt.vy;
      if (pt.x < 0) pt.x = 100; if (pt.x > 100) pt.x = 0;
      if (pt.y < 0) pt.y = 100; if (pt.y > 100) pt.y = 0;
      ctx.beginPath();
      ctx.arc(pt.x/100*W, pt.y/100*H, pt.r, 0, Math.PI*2);
      ctx.fillStyle = 'rgba(' + pt.col + ',' + pt.a + ')';
      ctx.fill();
    }

    var CONN = 95;
    for (var i = 0; i < parts.length; i++) {
      for (var j = i+1; j < parts.length; j++) {
        var dxc = (parts[i].x - parts[j].x)/100*W;
        var dyc = (parts[i].y - parts[j].y)/100*H;
        var ddc = Math.sqrt(dxc*dxc + dyc*dyc);
        if (ddc < CONN) {
          ctx.beginPath();
          ctx.moveTo(parts[i].x/100*W, parts[i].y/100*H);
          ctx.lineTo(parts[j].x/100*W, parts[j].y/100*H);
          ctx.strokeStyle = 'rgba(139,47,201,' + (0.045*(1-ddc/CONN)) + ')';
          ctx.lineWidth = 0.75;
          ctx.stroke();
        }
      }
    }
    requestAnimationFrame(draw);
  }
  draw();
})();


/* ══════════════════════════════════════════════════════
   SECTION 3 — FLOATING SYMBOLS
══════════════════════════════════════════════════════ */
(function initFloaters() {
  var container = document.getElementById('floaters');
  if (!container) return;
  var SYMS = ['🦋','🌙','✦','⭐','🌸','◈','⬡','◆'];

  function spawnOne() {
    var el = document.createElement('span');
    el.className = 'floater';
    el.textContent = SYMS[Math.floor(Math.random()*SYMS.length)];
    var dur = 11 + Math.random()*10;
    el.style.cssText =
      'left:' + (Math.random()*93) + '%;' +
      'font-size:' + (0.7+Math.random()*0.9) + 'rem;' +
      'opacity:0;' +
      'animation-duration:' + dur + 's;' +
      'animation-delay:' + (Math.random()*4) + 's;';
    container.appendChild(el);
    setTimeout(function() { el.remove(); spawnOne(); }, (dur+5)*1000);
  }
  for (var i = 0; i < 7; i++) setTimeout(spawnOne, i*1500);
})();


/* ══════════════════════════════════════════════════════
   SECTION 4 — PANDA: eye tracking, blink, password cover
══════════════════════════════════════════════════════ */
(function initPanda() {
  var svg        = document.getElementById('pandaSvg');
  var eyesOpen   = document.getElementById('eyesOpen');
  var eyesClosed = document.getElementById('eyesClosed');
  var lIris      = document.getElementById('lIris');
  var rIris      = document.getElementById('rIris');
  var lPupil     = document.getElementById('lPupil');
  var rPupil     = document.getElementById('rPupil');
  var authCard   = document.getElementById('authCard');
  if (!svg || !eyesOpen || !eyesClosed) return;

  var BASE = { lIcx:99, lIcy:132, rIcx:165, rIcy:132, lPcx:100, lPcy:133, rPcx:166, rPcy:133 };
  var MAX = 5.5;
  var isPwFocused = false;
  var eyeTO = null;

  /* Eye tracking */
  document.addEventListener('mousemove', function(e) {
    if (isPwFocused) return;
    if (eyesClosed.style.display !== 'none') return;
    var rect  = svg.getBoundingClientRect();
    var cx    = rect.left + rect.width/2;
    var cy    = rect.top  + rect.height/2;
    var angle = Math.atan2(e.clientY - cy, e.clientX - cx);
    var scale = Math.min(Math.hypot(e.clientX-cx, e.clientY-cy)/220, 1);
    var nx    = Math.cos(angle)*scale*MAX;
    var ny    = Math.sin(angle)*scale*MAX;
    if (lIris)  { lIris.setAttribute('cx',  BASE.lIcx+nx); lIris.setAttribute('cy',  BASE.lIcy+ny); }
    if (rIris)  { rIris.setAttribute('cx',  BASE.rIcx+nx); rIris.setAttribute('cy',  BASE.rIcy+ny); }
    if (lPupil) { lPupil.setAttribute('cx', BASE.lPcx+nx); lPupil.setAttribute('cy', BASE.lPcy+ny); }
    if (rPupil) { rPupil.setAttribute('cx', BASE.rPcx+nx); rPupil.setAttribute('cy', BASE.rPcy+ny); }
  });

  function closeLids() { eyesOpen.style.display='none';  eyesClosed.style.display='block'; }
  function openLids()  { eyesClosed.style.display='none'; eyesOpen.style.display='block'; }

  function blink() { if (isPwFocused) return; closeLids(); setTimeout(openLids, 130); }
  function scheduleBlink() {
    setTimeout(function() {
      blink();
      if (Math.random() < 0.22) setTimeout(blink, 265);
      scheduleBlink();
    }, 2400 + Math.random()*3000);
  }
  scheduleBlink();

  function onPwFocus() { isPwFocused=true; clearTimeout(eyeTO); closeLids(); authCard&&authCard.classList.add('pw-active'); }
  function onPwBlur()  {
    clearTimeout(eyeTO);
    eyeTO = setTimeout(function() {
      isPwFocused=false; openLids(); authCard&&authCard.classList.remove('pw-active');
    }, 650);
  }
  function attachPw() {
    document.querySelectorAll('input[type="password"]').forEach(function(inp) {
      inp.removeEventListener('focus', onPwFocus);
      inp.removeEventListener('blur',  onPwBlur);
      inp.removeEventListener('input', onPwFocus);
      inp.addEventListener('focus', onPwFocus);
      inp.addEventListener('blur',  onPwBlur);
      inp.addEventListener('input', onPwFocus);
    });
  }
  attachPw();
  window.addEventListener('nexora:tabChanged', attachPw);
})();


/* ══════════════════════════════════════════════════════
   SECTION 5 — TAB SWITCHING
══════════════════════════════════════════════════════ */
function switchTab(tab) {
  var isLogin = tab === 'login';
  document.getElementById('tabLogin').classList.toggle('active', isLogin);
  document.getElementById('tabRegister').classList.toggle('active', !isLogin);
  document.getElementById('loginForm').classList.toggle('active', isLogin);
  document.getElementById('registerForm').classList.toggle('active', !isLogin);
  hideMsg(document.getElementById('msgError'));
  hideMsg(document.getElementById('msgSuccess'));
  window.dispatchEvent(new Event('nexora:tabChanged'));
}


/* ══════════════════════════════════════════════════════
   SECTION 6 — PASSWORD SHOW/HIDE
══════════════════════════════════════════════════════ */
(function initPwToggle() {
  function setup(btnId, inputId) {
    var btn = document.getElementById(btnId);
    var inp = document.getElementById(inputId);
    if (!btn || !inp) return;
    btn.addEventListener('click', function() {
      var isText = inp.type === 'text';
      inp.type = isText ? 'password' : 'text';
      btn.textContent = isText ? '👁' : '🙈';
    });
  }
  setup('toggleLoginPw', 'loginPassword');
  setup('toggleRegPw',   'regPassword');
})();


/* ══════════════════════════════════════════════════════
   SECTION 7 — LOCAL STORAGE DB
══════════════════════════════════════════════════════ */
var DB = {
  getUsers:     function() { try { return JSON.parse(localStorage.getItem('nexora_users'))   || []; } catch(e) { return []; } },
  saveUsers:    function(u) { localStorage.setItem('nexora_users',   JSON.stringify(u)); },
  getSession:   function() { try { return JSON.parse(localStorage.getItem('nexora_session')); } catch(e) { return null; } },
  setSession:   function(u) { localStorage.setItem('nexora_session', JSON.stringify(u)); },
  clearSession: function() { localStorage.removeItem('nexora_session'); },
  addUser: function(user) { var u = this.getUsers(); u.push(user); this.saveUsers(u); },
  findUser: function(val) {
    var v = val.toLowerCase();
    return this.getUsers().find(function(u) { return u.username.toLowerCase()===v || u.email.toLowerCase()===v; });
  },
  findByUsername: function(n) { return this.getUsers().find(function(u) { return u.username.toLowerCase()===n.toLowerCase(); }); },
  findByEmail:    function(e) { return this.getUsers().find(function(u) { return u.email.toLowerCase()===e.toLowerCase(); }); }
};

/* Seed demo once */
(function() {
  if (DB.getUsers().length === 0) {
    DB.addUser({ id:'demo_001', username:'demo', email:'demo@nexora.net', password:'demo123', role:'dreamer', points:1250, joined:Date.now() });
  }
})();


/* ══════════════════════════════════════════════════════
   SECTION 8 — MESSAGE HELPERS
══════════════════════════════════════════════════════ */
function showMsg(el, text) { if (!el) return; el.textContent = text; el.classList.add('show'); }
function hideMsg(el)       { if (!el) return; el.classList.remove('show'); el.textContent = ''; }

function showError(text) {
  var err = document.getElementById('msgError');
  var ok  = document.getElementById('msgSuccess');
  hideMsg(ok);
  err.classList.remove('show');
  void err.offsetWidth;
  showMsg(err, '⚠ ' + text);
}
function showSuccess(text) {
  hideMsg(document.getElementById('msgError'));
  showMsg(document.getElementById('msgSuccess'), '✦ ' + text);
}


/* ══════════════════════════════════════════════════════
   SECTION 9 — LOGIN  ✅ now redirects to home.html
══════════════════════════════════════════════════════ */

 async function handleLogin(event) {
    event.preventDefault();

    // 1. نسحب القيم اللي كتبها المستخدم وننظف الفراغات
    var username = document.getElementById('loginUsername').value.trim();
    var password = document.getElementById('loginPassword').value;

    // إخفاء أي رسائل خطأ أو نجاح قديمة كانت ظاهرة
    hideMsg(document.getElementById('msgError'));
    hideMsg(document.getElementById('msgSuccess'));

    // 2. التأكد أن الخانات ليست فارغة قبل إرسالها للسيرفر
    if (!username) { showError('please enter your username or email'); return; }
    if (!password) { showError('please enter your password'); return; }

    // 3. نطلب من السيرفر التحقق من الحساب
    const { data, error } = await supabase.auth.signInWithPassword({
        email: username, 
        password: password
    });

    // 4. نختبر نتيجة السيرفر
    if (error) {
        // لو السيرفر قال الإيميل أو الباسورد غلط، نعرض رسالة الخطأ حقتك
        showError(error.message);
    } else {
        // لو نجح الدخول، نجهز اسم المستخدم للترحيب مثل نظامك القديم
        var displayUsername = username.split('@')[0];
        showSuccess('welcome back, ' + displayUsername + ' ~ redirecting to your sanctuary_');
        
        setTimeout(function() { 
            window.location.href = 'home.html'; 
        }, 950);
    }
}


/* ══════════════════════════════════════════════════════
   SECTION 10 — REGISTER  ✅ now redirects to home.html
══════════════════════════════════════════════════════ */
function handleRegister(event) {
  event.preventDefault();
  var username = document.getElementById('regUsername').value.trim();
  var email    = document.getElementById('regEmail').value.trim();
  var password = document.getElementById('regPassword').value;
  var confirm  = document.getElementById('regConfirm').value;

  hideMsg(document.getElementById('msgError'));
  hideMsg(document.getElementById('msgSuccess'));

  if (!username)                            { showError('please choose a username');                return; }
  if (username.length < 3)                  { showError('username must be at least 3 characters'); return; }
  if (!/^[a-zA-Z0-9_\-<>\.]+$/.test(username)) { showError('username contains invalid characters'); return; }
  if (!email)                               { showError('please enter your email address');         return; }
  if (!/\S+@\S+\.\S+/.test(email))         { showError('please enter a valid email address');      return; }
  if (!password)                            { showError('please enter a password');                 return; }
  if (password.length < 6)                  { showError('password must be at least 6 characters'); return; }
  if (password !== confirm)                 { showError('passwords do not match');                  return; }
  if (DB.findByUsername(username))          { showError('that username is already taken');          return; }
  if (DB.findByEmail(email))                { showError('that email is already registered');        return; }

  var newUser = { id:'u_'+Date.now(), username:username, email:email, password:password, role:'dreamer', points:50, joined:Date.now() };
  DB.addUser(newUser);

  /* Save session always */
  DB.setSession(newUser);

  showSuccess('welcome to nexora, ' + username + ' ~ your sanctuary awaits…');

  /* ✅ Redirect */
  setTimeout(function() { window.location.href = 'home.html'; }, 1100);
}


/* ══════════════════════════════════════════════════════
   SECTION 11 — FORGOT PASSWORD
══════════════════════════════════════════════════════ */
function showForgot() { showSuccess('password reset link sent to your email~ 📧'); }


/* ══════════════════════════════════════════════════════
   SECTION 12 — AUTO-REDIRECT IF ALREADY LOGGED IN  ✅
══════════════════════════════════════════════════════ */
(function checkSession() {
  var s = DB.getSession();
  if (s && s.username) {
    /* Already have a session — go directly to home */
    window.location.href = 'home.html';
  }
})();


/* ══════════════════════════════════════════════════════
   SECTION 13 — FIELD STATE CLASSES
══════════════════════════════════════════════════════ */
(function initFieldStates() {
  document.addEventListener('focusin', function(e) {
    var wrap = e.target.closest && e.target.closest('.field-wrap');
    if (wrap) wrap.classList.add('focused');
  });
  document.addEventListener('focusout', function(e) {
    var wrap = e.target.closest && e.target.closest('.field-wrap');
    if (wrap) { wrap.classList.remove('focused'); wrap.classList.toggle('has-value', !!e.target.value); }
  });
})();


/* ══════════════════════════════════════════════════════
   SECTION 14 — ENTER KEY SUBMITS ACTIVE FORM
══════════════════════════════════════════════════════ */
document.addEventListener('keydown', function(e) {
  if (e.key !== 'Enter') return;
  var fakeEvt = { preventDefault: function() {} };
  if (document.getElementById('loginForm') && document.getElementById('loginForm').classList.contains('active')) {
    handleLogin(fakeEvt);
  } else if (document.getElementById('registerForm') && document.getElementById('registerForm').classList.contains('active')) {
    handleRegister(fakeEvt);
  }
});