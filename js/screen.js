// חיבור הטלפון למסך חדר הכושר (display.html).
// מקלידים פעם אחת את הקוד שעל המסך. הנתונים עוברים מוצפנים דרך relay.js, מכל רשת.
const link = { relay: null, code: '', status: 'off', seen: 0, since: 0, sentAt: 0, sendTimer: 0 };
window.screenLink = link;
const STATUS_TEXT = { off: 'לא מחובר', connecting: 'מתחבר…', on: 'מחובר למסך', error: 'המסך לא עונה' };

function setLinkStatus(s) {
  link.status = s;
  const el = document.getElementById('screenStatus');
  if (el) {
    el.textContent = s !== 'error' ? STATUS_TEXT[s]
      : link.relay?.isOpen() ? 'המסך לא עונה. בדוק שהוא פתוח ושהקוד נכון' : 'אין אינטרנט – מנסה שוב';
    el.className = 'screen-status s-' + s;
  }
  document.querySelectorAll('.screen-dot').forEach(d => { d.className = 'screen-dot s-' + s; d.title = STATUS_TEXT[s]; });
}

// "מחובר" רק כשהמסך עצמו נשמע לאחרונה
function checkLink() {
  if (!link.relay) return setLinkStatus('off');
  const now = Date.now();
  setLinkStatus(now - link.seen < 15000 ? 'on' : now - link.since < 10000 ? 'connecting' : 'error');
  // חיבור שנראה תקין אבל המסך לא נשמע: השרת הפסיק להעביר הודעות בלי לסגור את החיבור. בונים אותו מחדש.
  if (now - link.seen > 20000 && now - link.since > 20000 && !document.hidden) {
    link.since = now;
    link.relay.wake();
  }
}
setInterval(checkLink, 1000);

function screenConnect() {
  const code = db.settings.screenCode;
  if (!code) return;
  if (link.relay && link.code === code) return;
  link.relay?.close();
  Object.assign(link, { code, seen: 0, since: Date.now() });
  link.relay = openRelay({
    code, listen: 'down', send: 'up',
    onState: open => { if (open) screenSend(true); },
    onMessage: msg => {
      if (msg?.type !== 'screen') return;
      const fresh = Date.now() - link.seen > 15000;
      link.seen = Date.now();
      checkLink();
      if (fresh) screenSend(true);
    }
  });
  checkLink();
}

function screenDisconnect() {
  link.relay?.send({ type: 'bye', id: deviceId(), now: stamp() });
  link.relay?.close();
  Object.assign(link, { relay: null, code: '', seen: 0 });
  db.settings.screenCode = '';
  save();
  setLinkStatus('off');
}

// זמן שרק עולה, כדי שהמסך ידע להתעלם מהודעה ישנה שהגיעה באיחור
const stamp = () => (link.sentAt = Math.max(Date.now(), link.sentAt + 1));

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
    items: a.items.map((it, i) => {
      const ex = getExercise(it.ex), prev = previousSets(it.ex, Infinity, i);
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

// שולחים לכל היותר פעם ב-300ms, ובנוסף "דופק" כל 5 שניות כדי שהמסך יידע שאנחנו פה
function screenSend(now = false) {
  if (!link.relay) return;
  clearTimeout(link.sendTimer);
  const go = () => {
    // תקלה בבניית התמונה לא עוצרת את הדופק: שולחים את האחרונה שהצליחה
    try { link.last = screenSnapshot(); } catch (e) { console.error(e); }
    if (link.last) link.relay?.send({ ...link.last, now: stamp() });
  };
  if (now) go(); else link.sendTimer = setTimeout(go, 300);
}
saveListeners.push(() => screenSend());
setInterval(() => screenSend(true), 5000);

function sendVideo(url) {
  if (!youtubeId(url)) return toast('זה לא קישור יוטיוב');
  if (link.status !== 'on') return toast('המסך לא מחובר');
  link.relay.send({ type: 'video', url, id: deviceId() });
  toast('הסרטון נשלח למסך');
}

// מזהה סרטון מכל צורות הקישור הנפוצות (watch, youtu.be, shorts, live, embed)
function youtubeId(url) {
  const m = String(url).match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})/);
  return m ? m[1] : null;
}

// אייפון שפתח את הקישור ב-Safari ולא מהאפליקציה שבמסך הבית
const iosBrowser = () => /iPhone|iPad|iPod/.test(navigator.userAgent) && !navigator.standalone;

function screenSheet() {
  const s = db.settings;
  openSheet({
    screen: true,
    html: `<h2>מסך חדר כושר</h2>
      <p class="muted">הקלד את הקוד שמופיע על המסך. בפעם הבאה הטלפון יתחבר לבד.</p>
      ${iosBrowser() ? '<p class="note">האימונים שלך באפליקציה שבמסך הבית? פתח אותה והתחבר משם.</p>' : ''}
      <label>השם שלך (יופיע על המסך)<input id="screenName" class="search" maxlength="20" value="${esc(s.userName || '')}" placeholder="למשל: דני"></label>
      <label>קוד חיבור<input id="screenCode" class="search ltr code-input" inputmode="numeric" maxlength="6" value="${esc(s.screenCode || '')}" placeholder="123456"></label>
      <div class="row" style="margin-top:12px"><span class="screen-dot"></span><span id="screenStatus"></span></div>
      <button class="btn primary block" data-act="screen-connect">התחבר</button>
      ${s.screenCode ? '<button class="btn block danger" data-act="screen-off">נתק</button>' : ''}
      <label>סרטון יוטיוב למסך<input id="screenVideo" class="search ltr" type="url" placeholder="https://youtube.com/..."></label>
      <button class="btn block" data-act="screen-video">${icon('play')} הצג במסך</button>`
  });
  setLinkStatus(link.status);
}

Object.assign(actions, {
  'screen-open': () => screenSheet(),
  'screen-connect': () => {
    const code = document.getElementById('screenCode').value.replace(/\D/g, '');
    if (code.length !== 6) return toast('הקוד צריך להיות 6 ספרות');
    const name = document.getElementById('screenName').value.trim();
    if (!name) return toast('הקלד את השם שלך – הוא יופיע על המסך');
    db.settings.userName = name;
    db.settings.screenCode = code;
    save();
    document.activeElement?.blur();
    if (link.relay && link.code === code) {
      link.since = Date.now();
      if (link.status !== 'on') link.relay.wake();
      screenSend(true);
    } else screenConnect();
    // מציג את כפתור "נתק" ואת מצב החיבור
    screenSheet();
  },
  'screen-off': () => { screenDisconnect(); closeSheet(); toast('נותק מהמסך'); },
  'screen-video': () => sendVideo(document.getElementById('screenVideo').value.trim())
});

// מתחברים אוטומטית לקוד ששמור, ומחדשים את החיבור כשחוזרים לאפליקציה (המסך של הטלפון כבה)
if (db.settings.screenCode && db.settings.userName) screenConnect();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !link.relay) return;
  link.since = Date.now();
  link.relay.wake();
});
