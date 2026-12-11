// מסך חדר הכושר: מקבל את האימון מהטלפונים בזמן אמת ומציג אותו בגדול, לצד סרטון יוטיוב.
// עד שני טלפונים (או יותר) יכולים להתחבר לאותו מסך, כל אחד בעמודה משלו.
const PEER_LIB = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
const PEER_PREFIX = 'pump-gym-';
const QR_LIB = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js';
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
let peer, code = localStorage.getItem(CODE_KEY) || localStorage.getItem('voltx.display.code'), idTries = 0;

function newCode() {
  code = String(Math.floor(100000 + Math.random() * 900000));
  localStorage.setItem(CODE_KEY, code);
}
if (!/^\d{6}$/.test(code || '')) newCode();

function setStatus(text, ok) {
  $('#dstatus').textContent = text;
  $('#dstatus').className = 'dstatus ' + (ok ? 'ok' : 'bad');
}

function loadScript(src, name) {
  return new Promise((resolve, reject) => {
    if (window[name]) return resolve(window[name]);
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => resolve(window[name]);
    s.onerror = reject;
    document.head.appendChild(s);
  });
}
const loadPeer = () => loadScript(PEER_LIB, 'Peer');

// קוד QR שפותח את האפליקציה בטלפון עם קוד המסך מוכן – בלי להקליד
let qr = { code: '', svg: '' };
const pairUrl = () => new URL('./', location.href).href + '?screen=' + code;
async function makeQr() {
  try {
    const qrcode = await loadScript(QR_LIB, 'qrcode');
    const q = qrcode(0, 'M');
    q.addData(pairUrl());
    q.make();
    qr = { code, svg: q.createSvgTag({ cellSize: 4, margin: 2, scalable: true, alt: 'קוד QR לחיבור הטלפון' }) };
    $('#dqr').innerHTML = qr.svg;
    render();
  } catch (_) { setTimeout(makeQr, 10000); }
}

async function startPeer() {
  $('#dcode').textContent = code;
  if (qr.code !== code) makeQr();
  setStatus('מתחבר…', false);
  let Peer;
  try { Peer = await loadPeer(); } catch (_) {
    setStatus('אין אינטרנט – מנסה שוב', false);
    return setTimeout(startPeer, 5000);
  }
  peer?.destroy();
  peer = new Peer(PEER_PREFIX + code);
  peer.on('open', () => { idTries = 0; setStatus('מוכן', true); render(); });
  peer.on('connection', conn => {
    conn.on('data', msg => receive(msg, conn));
    conn.on('close', () => { for (const a of athletes.values()) if (a.conn === conn) a.conn = null; });
  });
  peer.on('disconnected', () => { setStatus('מתחבר מחדש…', false); try { peer.reconnect(); } catch (_) {} });
  peer.on('error', e => {
    if (e.type === 'unavailable-id') {
      // אחרי רענון השרת זוכר את הקוד הישן לכמה שניות; מנסים שוב לפני שמחליפים קוד
      if (++idTries > 6) { newCode(); idTries = 0; }
      return setTimeout(startPeer, 5000);
    }
    if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) {
      setStatus('אין חיבור – מנסה שוב', false);
      setTimeout(startPeer, 5000);
    }
  });
}

function receive(msg, conn) {
  if (!msg || typeof msg !== 'object' || !msg.id) return;
  if (msg.type === 'bye') { athletes.delete(msg.id); return render(); }
  if (msg.type === 'video') return showVideo(msg.url);
  if (msg.type !== 'state') return;
  const prev = athletes.get(msg.id);
  athletes.set(msg.id, { ...prev, state: msg, conn, seen: Date.now(), skew: (msg.now || Date.now()) - Date.now() });
  render();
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

function athleteHtml(a) {
  const s = a.state, now = Date.now() + a.skew;
  const stale = Date.now() - a.seen > 30000;
  const head = `<header class="athead"><b>${esc(s.user)}</b>${s.active ? `<span>${esc(s.name)}</span>` : ''}
    ${stale ? '<span class="lost">הטלפון התנתק</span>' : '<span class="live" title="מחובר"></span>'}</header>`;
  if (!s.active) return `<section class="ath idle">${head}<div class="wait">מחובר – מחכה לתחילת אימון</div></section>`;

  const restLeft = s.rest.paused ? s.rest.paused / 1000 : s.rest.end ? (s.rest.end - now) / 1000 : 0;
  const resting = restLeft > 0;
  // רגע אחרי שהמנוחה נגמרת מבליטים את הסט הבא
  if (a.wasResting && !resting) a.go = Date.now();
  a.wasResting = resting;
  const go = a.go && Date.now() - a.go < 5000;

  const n = s.next, item = n ? s.items[n.i] : null, set = item?.sets[n.j];
  const nextLine = item ? `<b><bdi>${esc(item.name)}</bdi></b> · סט ${n.j + 1} מתוך ${item.sets.length}${setText(set, item.type) ? ` · <span class="ltr">${esc(setText(set, item.type))}</span>` : ''}` : 'כל הסטים הושלמו 💪';

  const main = resting
    ? `<div class="restbig">${ring(restLeft, s.rest.total)}<div><small>${s.rest.paused ? 'מושהה' : 'מנוחה'}</small><strong class="ltr">${fmtClock(Math.ceil(restLeft))}</strong></div></div>
       <div class="nextline"><small>הבא בתור</small>${nextLine}</div>`
    : item
      ? `<div class="now ${go ? 'go' : ''}">
          <small>${go ? 'לסט הבא!' : 'עכשיו'}${item.ss ? ` · סופרסט ${esc(item.ss)}` : ''}</small>
          ${nowFigure(item)}
          <h2>${esc(item.name)}</h2>
          <div class="setinfo">סט ${n.j + 1} מתוך ${item.sets.length}${typeLabel[set.type] ? ` · ${typeLabel[set.type]}` : ''}</div>
          <div class="target ltr">${esc(setText(set, item.type)) || '—'}</div>
          ${set.prev ? `<div class="prevline">פעם קודמת: <span class="ltr">${esc(set.prev)}</span></div>` : ''}
          ${item.note ? `<div class="prevline">הערה: ${esc(item.note)}</div>` : ''}
        </div>`
      : '<div class="now"><h2>כל הסטים הושלמו 💪</h2><div class="setinfo">אפשר לסיים את האימון בטלפון</div></div>';

  const list = s.items.map((it, i) => `<li class="${n?.i === i ? 'cur' : ''} ${it.sets.length && it.sets.every(x => x.done) ? 'fin' : ''}">
      <span class="exn">${it.ss ? `<i class="ssb">${esc(it.ss)}</i>` : ''}${esc(it.name)}</span>
      <span class="pills">${it.sets.map((x, j) => `<i class="pill ${x.done ? 'done' : ''} ${n?.i === i && n?.j === j ? 'cur' : ''}" title="${esc(setText(x, it.type))}">${x.done ? '✓' : j + 1}</i>`).join('')}</span>
    </li>`).join('');

  return `<section class="ath ${stale ? 'stale' : ''}">${head}
    <div class="astats">
      <span>זמן <b class="ltr">${fmtClock((now - s.start) / 1000)}</b></span>
      <span>סטים <b class="ltr">${s.setsDone} / ${s.setsTotal}</b></span>
      <span>נפח <b class="ltr">${fmtNum(s.volume)}</b> ק"ג</span>
    </div>
    ${main}
    <ol class="exs">${list}</ol>
  </section>`;
}

function pairHtml() {
  return `<section class="pair">
    <div class="pairqr">${qr.code === code ? qr.svg : ''}</div>
    <div>
      <small>חיבור טלפון למסך</small>
      <h2>סרוק את ה-QR מתוך Pump</h2>
      <p class="muted">בטלפון: סמל המסך בראש מסך האימון ← "סרוק QR".</p>
      <p class="muted">אפשר לחבר כמה טלפונים – לכל מתאמן עמודה משלו.</p>
    </div>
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
}
setInterval(render, 500);

// לחיצה על ה-QR הקטן שבסרגל מגדילה אותו, כדי שגם המתאמן השני יוכל לסרוק
$('#dqr').addEventListener('click', () => $('#dqr').classList.toggle('big'));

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

if (localStorage.getItem(VIDEO_KEY)) showVideo(localStorage.getItem(VIDEO_KEY), !!localStorage.getItem(VIDEO_HIDDEN_KEY));
else setVideoHidden(true);
startPeer();
render();
