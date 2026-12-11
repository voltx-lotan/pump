// חיבור הטלפון למסך חדר הכושר (display.html).
// החיבור ישיר בין המכשירים (WebRTC דרך PeerJS). שרת PeerJS הציבורי משמש רק ליצירת הקשר הראשונה;
// נתוני האימון עוברים ישירות מהטלפון למסך.
const PEER_LIB = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
const PEER_PREFIX = 'pump-gym-';

let peerLib;
function loadPeer() {
  peerLib ??= new Promise((resolve, reject) => {
    if (window.Peer) return resolve(window.Peer);
    const s = document.createElement('script');
    s.src = PEER_LIB;
    s.onload = () => resolve(window.Peer);
    s.onerror = () => { peerLib = null; reject(new Error('no-lib')); };
    document.head.appendChild(s);
  });
  return peerLib;
}

const link = { peer: null, conn: null, status: 'off', retry: 0, timer: 0, sendTimer: 0 };
window.screenLink = link;
const STATUS_TEXT = { off: 'לא מחובר', connecting: 'מתחבר…', on: 'מחובר למסך', error: 'אין חיבור – מנסה שוב' };

function setLinkStatus(s) {
  link.status = s;
  const el = document.getElementById('screenStatus');
  if (el) { el.textContent = STATUS_TEXT[s]; el.className = 'screen-status s-' + s; }
  document.querySelectorAll('.screen-dot').forEach(d => { d.className = 'screen-dot s-' + s; d.title = STATUS_TEXT[s]; });
}

async function screenConnect() {
  const code = db.settings.screenCode;
  if (!code || link.status === 'connecting' || link.status === 'on') return;
  clearTimeout(link.timer);
  setLinkStatus('connecting');
  try {
    const Peer = await loadPeer();
    if (!link.peer || link.peer.destroyed || link.peer.disconnected) {
      link.peer?.destroy();
      link.peer = new Peer();
      await new Promise((ok, fail) => { link.peer.once('open', ok); link.peer.once('error', fail); });
    }
    const conn = link.peer.connect(PEER_PREFIX + code, { reliable: true });
    link.conn = conn;
    await new Promise((ok, fail) => {
      const t = setTimeout(() => fail(new Error('timeout')), 12000);
      conn.once('open', () => { clearTimeout(t); ok(); });
      conn.once('error', e => { clearTimeout(t); fail(e); });
      link.peer.once('error', e => { clearTimeout(t); fail(e); });
    });
    link.retry = 0;
    setLinkStatus('on');
    conn.on('close', () => { if (link.conn === conn) screenLost(); });
    conn.on('error', () => { if (link.conn === conn) screenLost(); });
    screenSend(true);
  } catch (e) {
    screenLost(e?.type === 'peer-unavailable' ? 'לא נמצא מסך עם הקוד הזה. בדוק שהמסך פתוח' : e?.message === 'no-lib' ? 'אין אינטרנט – לא ניתן להתחבר' : '');
  }
}

// ניסיון חוזר: מהר בהתחלה, ואחר כך כל 30 שניות לכל היותר
function screenLost(message) {
  link.conn = null;
  if (!db.settings.screenCode) return setLinkStatus('off');
  setLinkStatus('error');
  if (message && ui.sheet?.screen) toast(message);
  clearTimeout(link.timer);
  link.retry++;
  link.timer = setTimeout(() => { setLinkStatus('off'); screenConnect(); }, Math.min(30000, 2000 * link.retry));
}

function screenDisconnect() {
  try { link.conn?.send({ type: 'bye', id: deviceId() }); } catch (_) {}
  clearTimeout(link.timer);
  link.conn?.close();
  link.peer?.destroy();
  Object.assign(link, { peer: null, conn: null, retry: 0 });
  db.settings.screenCode = '';
  save();
  setLinkStatus('off');
}

// מזהה קבוע לטלפון, כדי שהמסך יזהה אותו גם אחרי חיבור מחדש
function deviceId() {
  db.settings.deviceId ||= uid();
  return db.settings.deviceId;
}

const short = (s, type) => {
  if (!s) return '';
  if (type === 'time') return fmtClock(num(s.t));
  if (type === 'bw') return `× ${num(s.r)}`;
  return `${fmtNum(num(s.w))} × ${num(s.r)}`;
};

function screenSnapshot() {
  const base = { type: 'state', v: 1, id: deviceId(), user: db.settings.userName || 'מתאמן', now: Date.now() };
  const a = db.active;
  if (!a) return { ...base, active: false };
  const letters = supersetLetters(a.items);
  return {
    ...base, active: true, name: a.name, start: a.start,
    volume: workoutVolume(a), setsDone: workoutSets(a),
    setsTotal: a.items.reduce((n, i) => n + i.sets.length, 0),
    rest: { end: rest.end, paused: rest.paused, total: rest.total },
    next: nextUp(),
    items: a.items.map(it => {
      const ex = getExercise(it.ex), prev = previousSets(it.ex);
      return {
        ex: ex.id, name: ex.name, muscle: MUSCLES[ex.muscle] || '', equip: EQUIPMENT[ex.equipment] || '', type: ex.type,
        ss: it.ss ? letters[it.ss] : '', note: it.note || '', rest: it.rest,
        sets: it.sets.map((s, j) => ({
          type: s.type, done: !!s.done,
          w: s.w || prev[j]?.w || s.target?.w || '', r: s.r || prev[j]?.r || s.target?.r || '', t: s.t || prev[j]?.t || s.target?.t || '',
          prev: short(prev[j], ex.type)
        }))
      };
    })
  };
}

// שולחים לכל היותר פעם ב-300ms, ובנוסף "דופק" כל 10 שניות כדי שהמסך יידע שאנחנו פה
function screenSend(now = false) {
  if (link.status !== 'on' || !link.conn?.open) return;
  clearTimeout(link.sendTimer);
  const go = () => { try { link.conn.send(screenSnapshot()); } catch (_) { screenLost(); } };
  if (now) go(); else link.sendTimer = setTimeout(go, 300);
}
saveListeners.push(() => screenSend());
setInterval(() => screenSend(true), 10000);

function sendVideo(url) {
  if (!youtubeId(url)) return toast('זה לא קישור יוטיוב');
  if (link.status !== 'on') return toast('המסך לא מחובר');
  link.conn.send({ type: 'video', url, id: deviceId() });
  toast('הסרטון נשלח למסך');
}

// מזהה סרטון מכל צורות הקישור הנפוצות (watch, youtu.be, shorts, live, embed)
function youtubeId(url) {
  const m = String(url).match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})/);
  return m ? m[1] : null;
}

// אייפון שפתח את הקישור ב-Safari ולא מהאפליקציה שבמסך הבית
const iosBrowser = () => /iPhone|iPad|iPod/.test(navigator.userAgent) && !navigator.standalone;

// ---------- סורק QR בתוך האפליקציה ----------
// מצלמת הטלפון הרגילה פותחת את הקישור בדפדפן, שבו (באייפון) אין את האימונים. לכן סורקים מכאן.
const QR_READER = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js';
let qrReader;
function loadQrReader() {
  qrReader ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = QR_READER;
    s.onload = () => resolve(window.jsQR);
    s.onerror = () => { qrReader = null; s.remove(); reject(new Error('no-lib')); };
    document.head.appendChild(s);
  });
  return qrReader;
}

// מקבלים רק את הקוד מתוך הקישור שבמסך. לא פותחים שום כתובת שנסרקה
const codeFromQr = text => String(text).match(/[?&]screen=(\d{6})(?!\d)/)?.[1] || null;

let scanning = false;
async function scanScreen() {
  if (scanning || !saveScreenName()) return;
  const video = document.getElementById('scanView');
  const sheet = ui.sheet;
  if (!navigator.mediaDevices?.getUserMedia) return toast('המצלמה לא זמינה כאן. אפשר להקליד קוד');
  scanning = true;
  let stream;
  const stop = () => {
    stream?.getTracks().forEach(t => t.stop());
    scanning = false;
    video.hidden = true;
  };
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    const jsQR = await loadQrReader();
    if (ui.sheet !== sheet) return stop();
    video.srcObject = stream;
    video.hidden = false;
    await video.play();
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const look = () => {
      // החלון נסגר או שהאפליקציה עברה לרקע: מכבים את המצלמה
      if (ui.sheet !== sheet || document.hidden) return stop();
      const w = video.videoWidth, h = video.videoHeight;
      if (w && h) {
        canvas.width = w;
        canvas.height = h;
        ctx.drawImage(video, 0, 0, w, h);
        const found = jsQR(ctx.getImageData(0, 0, w, h).data, w, h);
        const code = found && codeFromQr(found.data);
        if (code) {
          stop();
          navigator.vibrate?.(80);
          connectTo(code);
          // החלון נשאר פתוח, כדי לראות שהחיבור הצליח (או למה לא)
          screenSheet();
          return toast('הקוד נקלט, מתחבר למסך…');
        }
      }
      setTimeout(look, 150);
    };
    look();
  } catch (e) {
    stop();
    toast(e.message === 'no-lib' ? 'אין אינטרנט – לא ניתן לסרוק' : 'לא ניתן לפתוח את המצלמה. אפשר לאשר גישה בהגדרות, או להקליד קוד');
  }
}

function saveScreenName() {
  const name = document.getElementById('screenName').value.trim();
  if (!name) { toast('הקלד את השם שלך – הוא יופיע על המסך'); return false; }
  db.settings.userName = name;
  save();
  return true;
}

function connectTo(code) {
  const changed = code !== db.settings.screenCode;
  db.settings.screenCode = code;
  save();
  if (changed || link.status !== 'on') {
    clearTimeout(link.timer);
    link.conn?.close();
    Object.assign(link, { conn: null, retry: 0 });
    setLinkStatus('off');
    screenConnect();
  } else screenSend(true);
}

function screenSheet() {
  const s = db.settings;
  openSheet({
    screen: true,
    html: `<h2>מסך חדר כושר</h2>
      <p class="muted">לחץ על "סרוק QR" וכוון את המצלמה לקוד שעל המסך. בפעם הבאה הטלפון יתחבר לבד.</p>
      ${iosBrowser() ? '<p class="note">האימונים שלך באפליקציה שבמסך הבית? פתח אותה וסרוק משם.</p>' : ''}
      <label>השם שלך (יופיע על המסך)<input id="screenName" class="search" maxlength="20" value="${esc(s.userName || '')}" placeholder="למשל: דני"></label>
      <div class="row" style="margin-top:12px"><span class="screen-dot"></span><span id="screenStatus"></span></div>
      <video id="scanView" class="scan" playsinline muted hidden></video>
      <button class="btn primary block" data-act="screen-scan">סרוק QR</button>
      ${s.screenCode ? '<button class="btn block danger" data-act="screen-off">נתק</button>' : ''}
      <details class="manual"><summary>המצלמה לא עובדת? הקלדת קוד</summary>
        <input id="screenCode" class="search ltr code-input" inputmode="numeric" maxlength="6" placeholder="123456" aria-label="קוד חיבור">
        <button class="btn block" data-act="screen-connect">התחבר עם קוד</button>
      </details>
      <label>סרטון יוטיוב למסך<input id="screenVideo" class="search ltr" type="url" placeholder="https://youtube.com/..."></label>
      <button class="btn block" data-act="screen-video">${icon('play')} הצג במסך</button>`
  });
  setLinkStatus(link.status);
}

Object.assign(actions, {
  'screen-open': () => screenSheet(),
  'screen-scan': () => scanScreen(),
  'screen-connect': () => {
    const code = document.getElementById('screenCode').value.replace(/\D/g, '');
    if (code.length !== 6) return toast('הקוד צריך להיות 6 ספרות');
    if (saveScreenName()) connectTo(code);
  },
  'screen-off': () => { screenDisconnect(); closeSheet(); toast('נותק מהמסך'); },
  'screen-video': () => sendVideo(document.getElementById('screenVideo').value.trim())
});

// סריקת ה-QR במסך פותחת את האפליקציה עם ?screen=123456: שומרים את הקוד ומתחברים
const scanned = new URLSearchParams(location.search).get('screen');
if (/^\d{6}$/.test(scanned || '')) {
  history.replaceState(history.state, '', location.pathname + location.hash);
  if (scanned !== db.settings.screenCode) {
    link.conn?.close();
    Object.assign(link, { conn: null, retry: 0, status: 'off' });
  }
  db.settings.screenCode = scanned;
  save();
  // בפעם הראשונה צריך רק שם; אחר כך החיבור מיידי
  if (!db.settings.userName) {
    screenSheet();
    toast('הקוד נקלט! הקלד את השם שלך וסרוק שוב');
  } else toast('מתחבר למסך...');
}

// מתחברים אוטומטית לקוד ששמור, וחוזרים לחיבור כשחוזרים לאפליקציה (המסך של הטלפון כבה)
if (db.settings.screenCode && db.settings.userName) screenConnect();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && db.settings.screenCode && link.status !== 'on') {
    clearTimeout(link.timer);
    setLinkStatus('off');
    screenConnect();
  }
});
