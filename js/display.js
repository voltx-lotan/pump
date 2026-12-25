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
let selfReload = false;
try {
  const snap = JSON.parse(sessionStorage.getItem(SNAP_KEY) || 'null');
  sessionStorage.removeItem(SNAP_KEY);
  if (snap && Date.now() - snap.at < 20000) {
    selfReload = !!snap.video;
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
  if (msg.type === 'video') {
    // הטלפון שולח שוב עד שהוא מקבל אישור. בקשה שכבר טופלה רק מאשרים
    if (msg.req && msg.req === video.req) return sayHello();
    return showVideo(msg.url, { req: msg.req || '' });
  }
  if (msg.type === 'vctl') return videoCommand(msg);
  // הודעה ישנה שהגיעה באיחור מהשרת השני
  if (msg.now <= lastSent.get(msg.id)) return;
  lastSent.set(msg.id, msg.now);
  if (msg.type === 'bye') { athletes.delete(msg.id); return render(); }
  if (msg.type !== 'state') return;
  const prev = athletes.get(msg.id);
  athletes.set(msg.id, { ...prev, state: msg, seen: Date.now(), skew: (msg.now || Date.now()) - Date.now() });
  // טלפון חדש: עונים מיד, כדי שיראה "מחובר"
  if (!prev) sayHello();
  render();
}

function startLink() {
  $('#dcode').textContent = code;
  setStatus('מתחבר…', false);
  relay = openRelay({
    code, listen: 'up', send: 'down', onMessage: receive,
    onState: open => setStatus(open ? 'מוכן' : 'אין אינטרנט – מנסה שוב', open)
  });
  setInterval(sayHello, 4000);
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

// רוחב המספרים, בספרות. נקודה ונקודתיים צרות יותר
function numChars(set, type) {
  const text = type === 'time' ? fmtClock(num(set.t)) : type === 'bw' ? String(num(set.r)) : fmtNum(num(set.w)) + num(set.r);
  return Math.max(4, text.replace(/[.,:]/g, '').length + (text.match(/[.,:]/g) || []).length / 2);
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
        <div class="st vol"><small>נפח</small><b><span class="ltr">${fmtNum(s.volume)}</span><i>ק"ג</i></b></div>
      </div>
      ${status}
    </header>`;

  const main = resting
    ? `<article class="hero rest">
        <div class="label">${s.rest.paused ? 'מנוחה מושהית' : 'מנוחה'}</div>
        <div class="restbig">${ring(restLeft, s.rest.total)}<div><small>${s.rest.paused ? 'מושהה' : 'נשאר'}</small><strong class="ltr">${fmtClock(Math.ceil(restLeft))}</strong></div></div>
        <div class="nextline" style="--l:${Math.max(16, item ? String(item.name).length : 0)}"><small>הבא בתור</small>${nextLine}</div>
      </article>`
    : item
      ? `<article class="hero ${go ? 'go' : ''}">
          <div class="label"><span class="beat"></span>${go ? 'לסט הבא!' : 'עכשיו'}${item.ss ? ` · סופרסט ${esc(item.ss)}` : ''}</div>
          <h2 style="--l:${Math.max(16, String(item.name).length)}"><bdi>${esc(item.name)}</bdi></h2>
          ${nowFigure(item)}
          <div class="sets">${setBars(item, n.j)}<span>סט <b>${n.j + 1}</b> מתוך <b>${item.sets.length}</b></span>${typeLabel[set.type] ? `<em class="tl">${typeLabel[set.type]}</em>` : ''}</div>
          <div class="nums" style="--c:${numChars(set, item.type)}">${bigNums(set, item.type)}</div>
          <div class="chips">
            ${set.prev ? `<span class="chip">פעם קודמת · <b class="ltr">${esc(set.prev)}</b></span>` : ''}
            ${item.note ? `<span class="chip note">הערה: ${esc(item.note)}</span>` : ''}
          </div>
        </article>`
      : `<article class="hero done"><div class="label">סיום</div><h2>כל הסטים הושלמו 💪</h2><p class="sub">אפשר לסיים את האימון בטלפון</p></article>`;

  const list = s.items.map((it, i) => {
    const fin = it.sets.length && it.sets.every(x => x.done), cur = n?.i === i;
    const tag = cur ? 'עכשיו' : fin ? 'הושלם' : n && i === n.i + 1 ? 'הבא' : '';
    return `<li class="${cur ? 'cur' : ''} ${fin ? 'fin' : ''} ${tag === 'הבא' ? 'nxt' : ''}">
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
// הסרטון רץ בנגן הרשמי של יוטיוב, כדי שהטלפון יוכל לשלוט בו ולדעת אם הוא באמת מתנגן
const BIG_KEY = 'pump.display.videoBig';
const VOL_KEY = 'pump.display.videoVol';
const savedVol = localStorage.getItem(VOL_KEY);
const video = {
  ref: null, title: '', state: 'off', err: 0, req: '',
  muted: false,      // רק כשהדפדפן חסם קול: הסרטון רץ מושתק עד לחיצה בדף
  big: false,        // הסרטון על כל המסך, מעל האימון
  hidden: true, player: null, ready: false, gen: 0, duck: false,
  vol: savedVol === null ? 100 : Math.min(100, num(savedVol))
};
const VIDEO_ERRORS = {
  100: 'הסרטון נמחק או פרטי',
  101: 'יוטיוב לא מאפשר לנגן את הסרטון הזה כאן',
  150: 'יוטיוב לא מאפשר לנגן את הסרטון הזה כאן'
};

let ytApi = null;
function loadYT() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  ytApi ||= new Promise((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => resolve(window.YT);
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = reject;
    document.head.append(s);
    setTimeout(reject, 10000);
  }).catch(e => { ytApi = null; throw e; });
  return ytApi;
}

// מה מתנגן, בשביל הטלפון
function videoReport() {
  const p = video.ready ? video.player : null;
  return {
    id: video.ref?.id || '', list: video.ref?.list || '', title: video.title, req: video.req,
    state: video.hidden ? 'off' : video.state, ready: !!video.ref, err: video.err, muted: video.muted, vol: video.vol, big: video.big, pre: video.pre,
    t: Math.round(p?.getCurrentTime?.() || 0), d: Math.round(p?.getDuration?.() || 0)
  };
}
const sayHello = () => relay?.send({ type: 'screen', video: videoReport() });

function setVideoState(state) {
  if (video.state === state) return;
  video.state = state;
  video.pre = false;
  if (state === 'end') closeSoon(8000);
  sayHello();
}
// סרטון שנגמר או לא נטען לא משאיר ריבוע שחור: החלון נסגר לבד, והאימון חוזר לכל הרוחב
function closeSoon(ms) {
  const { gen, state } = video;
  setTimeout(() => { if (gen === video.gen && state === video.state && !video.hidden) setVideoHidden(true); }, ms);
}

// הסרטון "נטען" אבל השעון של הנגן מתקדם: משהו מתנגן לפניו, בדרך כלל פרסומת. לנגן של יוטיוב אין הודעה על פרסומת
// ואין פקודת דילוג, ולכן רק מספרים את זה לטלפון ולא נוגעים בנגן.
let preLast = 0;
setInterval(() => {
  if (video.state !== 'load' || !video.ready || video.hidden) { preLast = 0; return; }
  const t = video.player.getCurrentTime?.() || 0;
  if (!video.pre && preLast && t > preLast + .3) { video.pre = true; sayHello(); }
  preLast = t;
}, 1000);

function videoNote() {
  const el = $('#vnote');
  if (!el) return;
  el.innerHTML = video.err ? `<b>${VIDEO_ERRORS[video.err] || 'הסרטון לא נטען'}</b><span>בחר סרטון אחר בטלפון</span>`
    : video.muted ? '<b>🔈 לחץ כאן כדי לשמוע</b>' : '';
  el.className = video.err ? 'err' : video.muted ? 'mute' : '';
}

function dropPlayer() {
  video.gen++;
  try { video.player?.destroy(); } catch (_) {}
  video.player = null;
  video.ready = false;
  $('#vplayer').innerHTML = '';
}

function applyVolume() {
  if (video.ready) video.player.setVolume(Math.round(video.vol * (video.duck ? 0.2 : 1)));
}

// תמיד מנסים קודם עם קול. רק אם הדפדפן חסם, מנגנים מושתק כדי שלפחות תהיה תמונה
function playLoud() {
  const gen = video.gen;
  video.player.unMute();
  video.player.playVideo();
  setTimeout(() => {
    if (gen === video.gen && !video.hidden && video.state === 'load' && !video.pre && video.player.getPlayerState?.() !== 3) playMuted();
  }, 5000);
}
function playMuted() {
  if (video.muted || video.err || video.state === 'play') return;
  video.muted = true;
  video.player.mute();
  video.player.playVideo();
  videoNote();
  sayHello();
}
function unmuteVideo() {
  if (!video.muted || !video.ready) return;
  video.muted = false;
  video.player.unMute();
  applyVolume();
  if (!video.hidden) video.player.playVideo();
  videoNote();
  sayHello();
}

async function buildPlayer() {
  dropPlayer();
  const gen = video.gen, { id, list } = video.ref;
  Object.assign(video, { state: 'load', err: 0, muted: false, title: '', pre: false });
  $('#vtitle').textContent = '';
  $('#vplayer').innerHTML = '<div id="ytp"></div><div id="vnote"></div>';
  sayHello();
  let YT = null;
  try { YT = await loadYT(); } catch (_) {}
  if (gen !== video.gen) return;
  if (!YT) {
    // בלי הנגן הרשמי: מציגים את הסרטון בלי שליטה מהטלפון
    const src = `https://www.youtube-nocookie.com/embed/${id || 'videoseries'}?autoplay=1&rel=0&playsinline=1${list ? `&list=${list}` : ''}`;
    $('#ytp').outerHTML = `<iframe src="${esc(src)}" title="סרטון יוטיוב" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
    return setVideoState('play');
  }
  const mine = f => e => { if (gen === video.gen) f(e); };
  video.player = new YT.Player('ytp', {
    host: 'https://www.youtube-nocookie.com', width: '100%', height: '100%',
    ...(id ? { videoId: id } : {}),
    playerVars: { autoplay: 1, rel: 0, playsinline: 1, origin: location.origin, ...(list ? { listType: 'playlist', list } : {}) },
    events: {
      onReady: mine(() => {
        video.ready = true;
        applyVolume();
        if (video.hidden) return video.player.pauseVideo();
        playLoud();
      }),
      onAutoplayBlocked: mine(() => { if (video.ready && !video.hidden) playMuted(); }),
      onStateChange: mine(e => {
        // סרטון שהוסתר לא ממשיך לנגן ברקע
        if (video.hidden) { if (e.data === 1) video.player.pauseVideo(); return; }
        const title = video.player.getVideoData?.()?.title || '';
        const renamed = title && title !== video.title;
        if (title) $('#vtitle').textContent = video.title = title;
        if (e.data === 1 && video.err) { video.err = 0; videoNote(); }
        const state = { 0: 'end', 1: 'play', 2: 'pause', 3: video.state === 'load' ? 'load' : 'play' }[e.data];
        if (state && state !== video.state) setVideoState(state);
        else if (renamed) sayHello();
      }),
      onError: mine(e => {
        video.err = e.data || 1;
        videoNote();
        video.state = 'err';
        closeSoon(12000);
        sayHello();
      })
    }
  });
}

function showVideo(url, { hidden = false, req = '' } = {}) {
  const ref = youtubeRef(url);
  if (!ref) return;
  localStorage.setItem(VIDEO_KEY, ref.url);
  dropPlayer();
  Object.assign(video, { ref, req, title: '', err: 0, muted: false, state: 'load' });
  setVideoHidden(hidden);
}
function setVideoHidden(hidden) {
  video.hidden = hidden || !video.ref;
  if (video.hidden) setBig(false);
  $('#video').hidden = video.hidden;
  document.body.classList.toggle('video-open', !video.hidden);
  localStorage.setItem(VIDEO_HIDDEN_KEY, hidden ? '1' : '');
  $('#ytToggle').textContent = video.hidden ? 'פתח חלון סרטון' : 'סגור חלון סרטון';
  $('#ytToggle').disabled = !video.ref;
  if (video.hidden) {
    if (video.ready) video.player.pauseVideo(); else dropPlayer();
  } else if (video.ready && !video.err) video.player.playVideo();
  else buildPlayer();
  sayHello();
  render();
}

// סרטון על כל המסך. לא ה"מסך מלא" של הדפדפן, שדורש לחיצה במחשב: הסרטון פשוט מכסה את הדף,
// ולכן אפשר להפעיל את זה מהטלפון ולהציג מעליו את סוף המנוחה
function setBig(big) {
  video.big = big && !video.hidden;
  localStorage.setItem(BIG_KEY, video.big ? '1' : '');
  document.body.classList.toggle('video-big', video.big);
}

// פקודות מהטלפון
function videoCommand({ cmd, v }) {
  if (cmd === 'stop') return setVideoHidden(true);
  if (cmd === 'show') { if (video.hidden && video.ref) setVideoHidden(false); return sayHello(); }
  if (cmd === 'big') { setBig(!!v); return sayHello(); }
  if (cmd === 'vol') {
    video.vol = Math.min(100, Math.round(num(v)));
    localStorage.setItem(VOL_KEY, video.vol);
    applyVolume();
    return sayHello();
  }
  if (!video.ready || video.hidden || video.err) return;
  const p = video.player;
  if (cmd === 'to' && Number.isFinite(+v)) { p.seekTo(Math.max(0, +v), true); if (video.state === 'end') p.playVideo(); return void setTimeout(sayHello, 400); }
  if (cmd === 'next') p.nextVideo();
  if (cmd === 'prev') p.previousVideo();
  if (cmd === 'pause') p.pauseVideo();
  if (cmd === 'play') { if (video.state === 'end') p.seekTo(0, true); p.playVideo(); }
  if (cmd === 'seek' && Number.isFinite(+v)) {
    p.seekTo(Math.max(0, p.getCurrentTime() + Number(v)), true);
    setTimeout(sayHello, 400);
  }
}

$('#ytForm').addEventListener('submit', e => {
  e.preventDefault();
  const url = $('#ytInput').value.trim();
  if (!youtubeRef(url)) { $('#ytInput').setCustomValidity('זה לא קישור יוטיוב'); return $('#ytInput').reportValidity(); }
  showVideo(url);
  $('#ytInput').value = '';
});
$('#ytInput').addEventListener('input', () => $('#ytInput').setCustomValidity(''));
$('#ytToggle').addEventListener('click', () => setVideoHidden(!video.hidden));
$('#vclose').addEventListener('click', () => setVideoHidden(true));
$('#vbig').addEventListener('click', () => { setBig(true); sayHello(); });
$('#vsmall').addEventListener('click', () => { setBig(false); sayHello(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && video.big) { setBig(false); sayHello(); } });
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
// טעינה מחדש באמצע אימון הייתה מכבה את הצליל עד הלחיצה הבאה, ובאמצע סרטון הייתה מתחילה אותו מההתחלה
const busy = () => !video.hidden ||
  (actx?.state === 'running' && [...athletes.values()].some(a => a.state?.active));
async function checkUpdate() {
  try {
    const res = await fetch('sw.js', { cache: 'no-store' });
    const v = res.ok && (await res.text()).match(/CACHE\s*=\s*'([^']+)'/)?.[1];
    if (!v) return;
    if (!loadedVersion) { loadedVersion = v; return; }
    if (v === loadedVersion) return;
    if (document.fullscreenElement || busy()) { $('#update').hidden = false; return; }
    reloadNow();
  } catch (_) {}
}
function reloadNow() {
  try {
    sessionStorage.setItem(SNAP_KEY, JSON.stringify({ at: Date.now(), list: [...athletes], sent: [...lastSent], video: !video.hidden }));
  } catch (_) {}
  location.reload();
}
$('#update').addEventListener('click', reloadNow);
checkUpdate();
setInterval(checkUpdate, 90000);
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && !$('#update').hidden && !busy()) reloadNow();
});

// ---------- צליל סוף מנוחה ----------
// הצליל יוצא מהמחשב של המסך (ולא מהטלפון, שלא משמיע כשיוצאים מהאפליקציה).
// הצליל תמיד פועל, בלי כפתור. כדי שהדפדפן ירשה אותו בלי לחיצה, בהגדרות האתר בכרום "צליל" צריך להיות על "אישור".
// ההרשאה הזאת חלה גם על הנגן של יוטיוב שבתוך הדף. בלי ההרשאה, לחיצה אחת בכל מקום בדף פותחת את הצליל.
const STYLE_KEY = 'pump.display.soundStyle';
let actx = null;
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
  const locked = actx?.state !== 'running';
  $('#soundBlocked').hidden = !locked;
  document.body.classList.toggle('sound-locked', locked);
}
$('#soundStyle').innerHTML = Object.entries(PumpSound.STYLES).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('');
$('#soundStyle').value = soundStyle();
$('#soundStyle').addEventListener('change', e => {
  localStorage.setItem(STYLE_KEY, e.target.value);
  unlockAudio();
  if (actx) actx.resume().then(() => PumpSound.demo(actx, soundStyle())).catch(() => {});
});
// כל לחיצה או מקש בדף פותחים את הצליל
for (const ev of ['pointerdown', 'keydown', 'touchstart']) document.addEventListener(ev, () => { unlockAudio(); unmuteVideo(); }, { capture: true, passive: true });
audioCtx();
unlockAudio();
setTimeout(showSound, 1500); // הפתיחה לוקחת רגע, ולא מודיעים על חסימה לפני שבודקים

// טיימר צליל לכל מתאמן. בודקים כמה פעמים בשנייה, והצלילים עצמם מתוזמנים מראש בדיוק לשנייה
const cues = new Map();
function soundTick() {
  let duck = false;
  for (const [id, cue] of cues) if (!athletes.has(id)) { cue.cancel(); cues.delete(id); }
  for (const [id, a] of athletes) {
    if (!cues.has(id)) cues.set(id, new PumpSound.RestCue(() => actx, soundStyle));
    const r = a.state?.active && a.state.rest;
    const live = Date.now() - a.seen < 30000;
    // זמן הסיום לפי שעון הטלפון, מתורגם לשעון של המחשב
    const end = live && r && r.end && !r.paused ? r.end - (a.skew || 0) : 0;
    cues.get(id).update(end, r?.total || 0);
    // הסרטון נחלש בזמן הספירה לאחור, כדי שישמעו אותה
    const left = (end - Date.now()) / 1000;
    if (end && actx?.state === 'running' && left < 5.3 && left > -1.5) duck = true;
  }
  if (duck !== video.duck) { video.duck = duck; applyVolume(); }
  restOverVideo();
}

// 10 השניות האחרונות של המנוחה מופיעות על הסרטון, ואחריהן "לסט הבא!"
const LAST = 10;
let restShown = '';
function restOverVideo() {
  const now = Date.now(), cards = [];
  for (const a of athletes.values()) {
    const s = a.state, r = s?.active && s.rest;
    if (!r || now - a.seen > 30000) { a.count = 0; continue; }
    const end = r.end && !r.paused ? r.end - (a.skew || 0) : 0;
    if (end > now) a.count = end - now <= LAST * 1000 ? end : 0;
    // המנוחה הופסקה או דולגה לפני הזמן
    else if (a.count > now) a.count = 0;
    const left = a.count ? (a.count - now) / 1000 : -9;
    if (left <= -4) continue;
    const item = s.next && s.items[s.next.i], set = item?.sets[s.next.j];
    const what = set ? setText(set, item.type) : '';
    cards.push({
      go: left <= 0, sec: Math.ceil(left),
      html: `<small>${athletes.size > 1 ? `<bdi>${esc(s.user)}</bdi> · ` : ''}${left > 0 ? 'הסט הבא מתחיל עוד' : 'לסט הבא!'}</small>
        ${item ? `<b><bdi>${esc(item.name)}</bdi></b><span>סט ${s.next.j + 1} מתוך ${item.sets.length}${what ? ` · <span class="ltr">${esc(what)}</span>` : ''}</span>` : ''}`
    });
  }
  // הכרטיס נבנה פעם אחת, ובכל שנייה מתחלף רק המספר
  const html = video.hidden ? '' : cards.map(c => `<div class="vr ${c.go ? 'go' : ''}"><strong class="ltr"></strong><div>${c.html}</div></div>`).join('');
  if (html !== restShown) $('#vrest').innerHTML = restShown = html;
  $('#vrest').querySelectorAll('strong').forEach((el, i) => {
    const text = cards[i].go ? '✓' : String(cards[i].sec);
    if (el.textContent !== text) el.textContent = text;
  });
}
setInterval(soundTick, 200);

const wasBig = !!localStorage.getItem(BIG_KEY);
// פותחים את המסך עם אימון בלבד. הסרטון האחרון נשמר, והחלון נפתח כשמבקשים (או אחרי רענון של עדכון)
if (localStorage.getItem(VIDEO_KEY)) showVideo(localStorage.getItem(VIDEO_KEY), { hidden: !selfReload || !!localStorage.getItem(VIDEO_HIDDEN_KEY) });
else setVideoHidden(true);
setBig(wasBig);
startLink();
render();
