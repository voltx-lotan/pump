// מסך חדר הכושר: מקבל את האימון מהטלפונים בזמן אמת ומציג אותו בגדול, לצד סרטון יוטיוב.
// עד שני טלפונים (או יותר) יכולים להתחבר לאותו מסך, כל אחד בעמודה משלו.
const CODE_KEY = 'pump.display.code', VIDEO_KEY = 'pump.display.video', VIDEO_HIDDEN_KEY = 'pump.display.videoHidden';

const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : 0; };
const fmtNum = n => (Math.round(n * 10) / 10).toLocaleString('en-US');
function fmtClock(sec) {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  return (h ? `${h}:${String(m).padStart(2, '0')}` : m) + ':' + String(s).padStart(2, '0');
}

// מתאמנים מחוברים, לפי מזהה הטלפון: { state, skew, seen, go }
const athletes = new Map();
let code = localStorage.getItem(CODE_KEY) || localStorage.getItem('voltx.display.code'), relay;
const lastSent = new Map();

// אחרי טעינה מחדש בגלל עדכון: מחזירים את המתאמנים שהיו על המסך, עד שהטלפון ישלח שוב (כל 5 שניות)
const SNAP_KEY = 'pump.display.snap';
try {
  const snap = JSON.parse(sessionStorage.getItem(SNAP_KEY) || 'null');
  sessionStorage.removeItem(SNAP_KEY);
  if (snap && Date.now() - snap.at < 20000) {
    for (const [id, a] of snap.list) athletes.set(id, { ...a, seen: Date.now() });
    for (const [id, t] of snap.sent) lastSent.set(id, t);
  }
} catch (_) {}

function newCode() {
  code = String(Math.floor(100000 + Math.random() * 900000));
  localStorage.setItem(CODE_KEY, code);
}
if (!/^\d{6}$/.test(code || '')) newCode();

function setStatus(text, ok) {
  $('#dstatus').textContent = text;
  $('#dstatus').className = 'dstatus ' + (ok ? 'ok' : 'bad');
}

function receive(msg) {
  if (!msg || typeof msg !== 'object' || !msg.id) return;
  if (msg.type === 'video') return showVideo(msg.url);
  // הודעה ישנה שהגיעה באיחור מהשרת השני
  if (msg.now <= lastSent.get(msg.id)) return;
  lastSent.set(msg.id, msg.now);
  if (msg.type === 'bye') { athletes.delete(msg.id); return render(); }
  if (msg.type !== 'state') return;
  const prev = athletes.get(msg.id);
  athletes.set(msg.id, { ...prev, state: msg, seen: Date.now(), skew: (msg.now || Date.now()) - Date.now() });
  // טלפון חדש: עונים מיד, כדי שיראה "מחובר"
  if (!prev) relay.send({ type: 'screen' });
  render();
}

function startLink() {
  $('#dcode').textContent = code;
  setStatus('מתחבר…', false);
  relay = openRelay({
    code, listen: 'up', send: 'down', onMessage: receive,
    onState: open => setStatus(open ? 'מוכן' : 'אין אינטרנט – מנסה שוב', open)
  });
  setInterval(() => relay.send({ type: 'screen' }), 4000);
  // טלפון שנעלם בלי להיפרד: אולי השרת הפסיק להעביר הודעות. בונים את החיבור מחדש, לכל היותר פעם ב-20 שניות.
  let healed = Date.now();
  setInterval(() => {
    const now = Date.now();
    const quiet = [...athletes.values()].some(a => now - a.seen > 20000);
    if (quiet && now - healed > 20000) { healed = now; relay.wake(); }
  }, 5000);
}

// ---------- תצוגה ----------
const typeLabel = { W: 'חימום', D: 'דרופ', F: 'עד כשל' };

function setText(s, type) {
  if (type === 'time') return s.t ? fmtClock(num(s.t)) : '';
  if (type === 'bw') return s.r ? `× ${num(s.r)}` : '';
  if (!s.w && !s.r) return '';
  return `${s.w ? fmtNum(num(s.w)) + ' ⁨ק"ג⁩' : '—'} × ${s.r ? num(s.r) : '—'}`;
}

function ring(left, total) {
  const r = 120, c = 2 * Math.PI * r, f = total ? Math.min(1, left / total) : 0;
  return `<svg class="ring" viewBox="0 0 256 256" aria-hidden="true"><circle class="track" cx="128" cy="128" r="${r}"/>
    <circle class="fill" cx="128" cy="128" r="${r}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - f)}"/></svg>`;
}

// הדגמה לתרגיל הנוכחי. תרגיל מותאם אישית: אין איור
function nowFigure(item) {
  const known = BUILTIN_EXERCISES.find(e => e.id === item.ex);
  const svg = known && exerciseFigure(known, { animate: true });
  return svg ? `<div class="demo">${svg}</div>` : '';
}

// תמונה קטנה ברשימת התרגילים. תרגיל מותאם אישית: האות הראשונה
function thumb(item) {
  const known = BUILTIN_EXERCISES.find(e => e.id === item.ex);
  const fig = known && exerciseFigure(known);
  return fig ? `<span class="thumb">${fig}</span>` : `<span class="thumb blank">${esc(String(item.name || '?').trim().charAt(0).toUpperCase())}</span>`;
}

// משקל וחזרות כמספרים גדולים, כל אחד עם הכותרת שלו
function bigNums(set, type) {
  const block = (label, value, unit = '') =>
    `<div class="num"><small>${label}</small><b class="ltr">${esc(value)}</b>${unit ? `<i>${unit}</i>` : ''}</div>`;
  if (type === 'time') return block('זמן', set.t ? fmtClock(num(set.t)) : '—');
  if (type === 'bw') return block('חזרות', set.r ? String(num(set.r)) : '—');
  return block('משקל', set.w ? fmtNum(num(set.w)) : '—', 'ק"ג') + '<div class="x" aria-hidden="true">×</div>' + block('חזרות', set.r ? String(num(set.r)) : '—');
}

function setBars(item, j) {
  return `<div class="segs">${item.sets.map((x, k) => `<i class="${x.done ? 'done' : ''} ${k === j ? 'cur' : ''}"></i>`).join('')}</div>`;
}

function progRing(done, total) {
  const r = 62, c = 2 * Math.PI * r, f = total ? Math.min(1, done / total) : 0;
  return `<div class="pring"><svg viewBox="0 0 150 150" aria-hidden="true"><circle class="track" cx="75" cy="75" r="${r}"/>
    <circle class="fill" cx="75" cy="75" r="${r}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - f)}"/></svg><b class="ltr">${Math.round(f * 100)}%</b></div>`;
}

function athleteHtml(a) {
  const s = a.state, now = Date.now() + a.skew;
  const stale = Date.now() - a.seen > 30000;
  const status = stale ? '<span class="lost">הטלפון התנתק</span>' : '<span class="live" title="מחובר"></span>';
  if (!s.active) return `<section class="ath idle"><header class="athead"><div class="who"><b>${esc(s.user)}</b></div>${status}</header>
    <div class="wait">מחובר, מחכה לתחילת אימון</div></section>`;

  const restLeft = s.rest.paused ? s.rest.paused / 1000 : s.rest.end ? (s.rest.end - now) / 1000 : 0;
  const resting = restLeft > 0;
  // רגע אחרי שהמנוחה נגמרת מבליטים את הסט הבא
  if (a.wasResting && !resting) a.go = Date.now();
  a.wasResting = resting;
  const go = a.go && Date.now() - a.go < 5000;

  const n = s.next, item = n ? s.items[n.i] : null, set = item?.sets[n.j];
  const nextLine = item ? `<b><bdi>${esc(item.name)}</bdi></b><span>סט ${n.j + 1} מתוך ${item.sets.length}${setText(set, item.type) ? ` · <span class="ltr">${esc(setText(set, item.type))}</span>` : ''}</span>` : '<b>כל הסטים הושלמו</b>';

  const head = `<header class="athead">
      <div class="who"><b>${esc(s.user)}</b><small>אימון <bdi>${esc(s.name)}</bdi></small></div>
      <div class="stats">
        <div class="st"><small>זמן אימון</small><b class="ltr">${fmtClock((now - s.start) / 1000)}</b></div>
        <div class="st"><small>סטים</small><b class="ltr">${s.setsDone}/${s.setsTotal}</b></div>
        <div class="st"><small>נפח</small><b><span class="ltr">${fmtNum(s.volume)}</span><i>ק"ג</i></b></div>
      </div>
      ${status}
    </header>`;

  const main = resting
    ? `<article class="hero rest">
        <div class="label">${s.rest.paused ? 'מנוחה מושהית' : 'מנוחה'}</div>
        <div class="restbig">${ring(restLeft, s.rest.total)}<div><small>${s.rest.paused ? 'מושהה' : 'נשאר'}</small><strong class="ltr">${fmtClock(Math.ceil(restLeft))}</strong></div></div>
        <div class="nextline"><small>הבא בתור</small>${nextLine}</div>
      </article>`
    : item
      ? `<article class="hero ${go ? 'go' : ''}">
          <div class="label"><span class="beat"></span>${go ? 'לסט הבא!' : 'עכשיו'}${item.ss ? ` · סופרסט ${esc(item.ss)}` : ''}</div>
          <h2><bdi>${esc(item.name)}</bdi></h2>
          ${nowFigure(item)}
          <div class="sets">${setBars(item, n.j)}<span>סט <b>${n.j + 1}</b> מתוך <b>${item.sets.length}</b></span>${typeLabel[set.type] ? `<em class="tl">${typeLabel[set.type]}</em>` : ''}</div>
          <div class="nums">${bigNums(set, item.type)}</div>
          <div class="chips">
            ${set.prev ? `<span class="chip">פעם קודמת · <b class="ltr">${esc(set.prev)}</b></span>` : ''}
            ${item.note ? `<span class="chip note">הערה: ${esc(item.note)}</span>` : ''}
          </div>
        </article>`
      : `<article class="hero done"><div class="label">סיום</div><h2>כל הסטים הושלמו 💪</h2><p class="sub">אפשר לסיים את האימון בטלפון</p></article>`;

  const list = s.items.map((it, i) => {
    const fin = it.sets.length && it.sets.every(x => x.done), cur = n?.i === i;
    const tag = cur ? 'עכשיו' : fin ? 'הושלם' : n && i === n.i + 1 ? 'הבא' : '';
    return `<li class="${cur ? 'cur' : ''} ${fin ? 'fin' : ''}">
      ${thumb(it)}
      <div class="exi">
        <span class="exn">${it.ss ? `<i class="ssb">${esc(it.ss)}</i>` : ''}${esc(it.name)}</span>
        <span class="exm"><span>${tag}</span><span class="pills">${it.sets.map((x, j) => `<i class="pill ${x.done ? 'done' : ''} ${cur && n?.j === j ? 'cur' : ''}" title="${esc(setText(x, it.type))}"></i>`).join('')}</span></span>
      </div>
    </li>`;
  }).join('');

  return `<section class="ath ${stale ? 'stale' : ''}">${head}
    <div class="abody">
      ${main}
      <aside class="aside">
        <div class="prog">${progRing(s.setsDone, s.setsTotal)}<div><b>${s.items.length} תרגילים</b><small>${s.setsTotal} סטים באימון<br>${s.setsDone} הושלמו</small></div></div>
        <div class="plan"><h3>סדר האימון</h3><ol class="exs">${list}</ol></div>
      </aside>
    </div>
  </section>`;
}

function pairHtml() {
  return `<section class="pair">
    <small>חיבור טלפון למסך</small>
    <h2>הקלד את הקוד ב-Pump</h2>
    <div class="bigcode ltr">${esc(code)}</div>
    <p class="muted">בטלפון: סמל המסך בראש מסך האימון ← שם וקוד ← "התחבר".</p>
    <p class="muted">הקוד קבוע, מקלידים אותו פעם אחת. אפשר לחבר כמה טלפונים – לכל מתאמן עמודה משלו.</p>
  </section>`;
}

function render() {
  // מנקים טלפונים שלא נשמעו 10 דקות
  for (const [id, a] of athletes) if (Date.now() - a.seen > 600000) athletes.delete(id);
  const list = [...athletes.values()];
  $('#athletes').innerHTML = list.length ? list.map(athleteHtml).join('') : pairHtml();
  $('#athletes').style.setProperty('--n', Math.max(1, list.length));
  const video = !$('#video').hidden;
  $('#dmain').className = video ? 'with-video n' + Math.min(list.length || 1, 3) : '';
  $('#dclock').textContent = new Date().toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
  // הרשימה נבנית מחדש בכל רינדור: שומרים את התרגיל הנוכחי באמצע החלון שלה
  for (const ol of document.querySelectorAll('.exs')) {
    const cur = ol.querySelector('li.cur');
    if (cur) ol.scrollTop = cur.offsetTop - (ol.clientHeight - cur.offsetHeight) / 2;
  }
}
setInterval(render, 500);


// ---------- יוטיוב ----------
function youtubeEmbed(url) {
  const m = String(url).match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})/);
  const list = String(url).match(/[?&]list=([\w-]+)/);
  if (!m && !list) return null;
  const params = 'autoplay=1&rel=0&playsinline=1' + (list ? `&list=${list[1]}` : '');
  return m ? `https://www.youtube-nocookie.com/embed/${m[1]}?${params}` : `https://www.youtube-nocookie.com/embed/videoseries?${params}`;
}

function showVideo(url, hidden = false) {
  const src = youtubeEmbed(url);
  if (!src) return;
  localStorage.setItem(VIDEO_KEY, url);
  $('#video').innerHTML = `<iframe src="${esc(src)}" title="סרטון יוטיוב" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
  setVideoHidden(hidden);
}
function setVideoHidden(hidden) {
  $('#video').hidden = hidden || !$('#video').innerHTML;
  localStorage.setItem(VIDEO_HIDDEN_KEY, hidden ? '1' : '');
  $('#ytToggle').textContent = $('#video').hidden ? 'הצג סרטון' : 'הסתר סרטון';
  $('#ytToggle').disabled = !$('#video').innerHTML;
  render();
}

$('#ytForm').addEventListener('submit', e => {
  e.preventDefault();
  const url = $('#ytInput').value.trim();
  if (!youtubeEmbed(url)) { $('#ytInput').setCustomValidity('זה לא קישור יוטיוב'); return $('#ytInput').reportValidity(); }
  showVideo(url);
  $('#ytInput').value = '';
});
$('#ytInput').addEventListener('input', () => $('#ytInput').setCustomValidity(''));
$('#ytToggle').addEventListener('click', () => setVideoHidden(!$('#video').hidden));
$('#fullscreen').addEventListener('click', () => {
  if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.();
});

// המסך לא נכבה באמצע אימון
let wake;
async function keepAwake() {
  try { wake = await navigator.wakeLock?.request('screen'); } catch (_) {}
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') keepAwake(); });
keepAwake();

// עדכון לבד: כשעולה גרסה חדשה לאתר, המסך טוען את עצמו מחדש בלי לאבד את החיבור והאימון.
// במסך מלא (מהכפתור) טעינה מחדש הייתה יוצאת ממנו, ולכן שם מציגים כפתור "עדכון זמין".
let loadedVersion = null;
async function checkUpdate() {
  try {
    const res = await fetch('sw.js', { cache: 'no-store' });
    const v = res.ok && (await res.text()).match(/CACHE\s*=\s*'([^']+)'/)?.[1];
    if (!v) return;
    if (!loadedVersion) { loadedVersion = v; return; }
    if (v === loadedVersion) return;
    // טעינה מחדש באמצע אימון הייתה מכבה את הצליל עד הלחיצה הבאה, ולכן אז רק מציגים כפתור עדכון
    const midWorkout = actx?.state === 'running' && [...athletes.values()].some(a => a.state?.active);
    if (document.fullscreenElement || midWorkout) { $('#update').hidden = false; return; }
    reloadNow();
  } catch (_) {}
}
function reloadNow() {
  try {
    sessionStorage.setItem(SNAP_KEY, JSON.stringify({ at: Date.now(), list: [...athletes], sent: [...lastSent] }));
  } catch (_) {}
  location.reload();
}
$('#update').addEventListener('click', reloadNow);
checkUpdate();
setInterval(checkUpdate, 90000);
document.addEventListener('fullscreenchange', () => {
  const midWorkout = actx?.state === 'running' && [...athletes.values()].some(a => a.state?.active);
  if (!document.fullscreenElement && !$('#update').hidden && !midWorkout) reloadNow();
});

// ---------- צליל סוף מנוחה ----------
// הצליל יוצא מהמחשב של המסך (ולא מהטלפון, שלא משמיע כשיוצאים מהאפליקציה).
// הדפדפן מרשה צליל רק אחרי לחיצה אחת בדף, ולכן עד אז הכפתור "צליל" מבקש לחיצה.
const SOUND_KEY = 'pump.display.sound', STYLE_KEY = 'pump.display.soundStyle';
let actx = null;
const soundOn = () => localStorage.getItem(SOUND_KEY) !== 'off';
const soundStyle = () => (PumpSound.STYLES[localStorage.getItem(STYLE_KEY)] ? localStorage.getItem(STYLE_KEY) : 'pulse');
function audioCtx() {
  if (!actx) try { actx = new (window.AudioContext || window.webkitAudioContext)(); actx.onstatechange = showSound; } catch (_) {}
  return actx;
}
function unlockAudio() {
  const c = audioCtx();
  if (c && c.state !== 'running') c.resume().then(showSound, () => {});
}
function showSound() {
  const btn = $('#soundBtn'), locked = soundOn() && actx?.state !== 'running';
  btn.textContent = !soundOn() ? '🔇 צליל כבוי' : locked ? '🔈 לחץ להפעלת צליל' : '🔊 צליל';
  btn.classList.toggle('primary', locked);
  btn.setAttribute('aria-pressed', soundOn());
  document.body.classList.toggle('sound-locked', locked);
}
$('#soundStyle').innerHTML = Object.entries(PumpSound.STYLES).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('');
$('#soundStyle').value = soundStyle();
$('#soundStyle').addEventListener('change', e => {
  localStorage.setItem(STYLE_KEY, e.target.value);
  unlockAudio();
  if (actx) actx.resume().then(() => PumpSound.demo(actx, soundStyle())).catch(() => {});
});
$('#soundBtn').addEventListener('click', () => {
  const locked = soundOn() && actx?.state !== 'running';
  if (!locked) localStorage.setItem(SOUND_KEY, soundOn() ? 'off' : 'on');
  unlockAudio();
  showSound();
});
// כל לחיצה או מקש בדף פותחים את הצליל
for (const ev of ['pointerdown', 'keydown', 'touchstart']) document.addEventListener(ev, unlockAudio, { capture: true, passive: true });
audioCtx();
unlockAudio(); // בדפדפן שכבר אישר צליל לאתר הזה, זה עובד גם בלי לחיצה
showSound();

// טיימר צליל לכל מתאמן. בודקים כמה פעמים בשנייה, והצלילים עצמם מתוזמנים מראש בדיוק לשנייה
const cues = new Map();
function soundTick() {
  for (const [id, cue] of cues) if (!athletes.has(id)) { cue.cancel(); cues.delete(id); }
  for (const [id, a] of athletes) {
    if (!cues.has(id)) cues.set(id, new PumpSound.RestCue(() => actx, soundStyle));
    const r = a.state?.active && a.state.rest;
    const live = Date.now() - a.seen < 30000;
    // זמן הסיום לפי שעון הטלפון, מתורגם לשעון של המחשב
    const end = soundOn() && live && r && r.end && !r.paused ? r.end - (a.skew || 0) : 0;
    cues.get(id).update(end, r?.total || 0);
  }
}
setInterval(soundTick, 200);

if (localStorage.getItem(VIDEO_KEY)) showVideo(localStorage.getItem(VIDEO_KEY), !!localStorage.getItem(VIDEO_HIDDEN_KEY));
else setVideoHidden(true);
startLink();
render();
