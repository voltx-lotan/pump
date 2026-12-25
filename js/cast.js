// יוטיוב מהטלפון למסך חדר הכושר: חיפוש, הדבקת קישור, סרטונים אחרונים ומועדפים, ושליטה במה שמתנגן.
// החיבור עצמו ב-screen.js. המסך מדווח חזרה מה מתנגן אצלו, ולפי זה יודעים שהסרטון באמת הגיע.
const cast = {
  want: null,        // סרטון שנבחר והמסך עוד לא אישר: { id, list, url, req, at, sent }
  tv: null,          // הדיווח האחרון מהמסך. undefined = מסך בגרסה ישנה, שלא מדווח
  tvAt: 0, volAt: 0, shown: '',
  scrub: null,       // הנקודה שהאצבע מחזיקה עכשיו בציר הזמן, בשניות
  seekAt: 0          // מתי קפצנו: דיווח שיצא מהמסך לפני הקפיצה לא מחזיר את הסמן אחורה
};
const CAST_RETURN = 'pump.cast.return';
const RECENT_MAX = 20;
const CAST_ERRORS = {
  100: 'הסרטון נמחק או פרטי. בחר סרטון אחר',
  101: 'יוטיוב לא מאפשר לנגן את הסרטון הזה במסך. בחר סרטון אחר',
  150: 'יוטיוב לא מאפשר לנגן את הסרטון הזה במסך. בחר סרטון אחר'
};

// ---------- סרטונים שמורים (בהגדרות, ולכן נכנסים גם לגיבוי) ----------
const videos = () => (Array.isArray(db.settings.videos) ? db.settings.videos : db.settings.videos = []);
const videoKey = v => v.id || v.list;
const findVideo = v => videos().find(x => videoKey(x) === videoKey(v));

function rememberVideo(ref) {
  const old = findVideo(ref);
  const v = { id: ref.id, list: ref.list, title: old?.title || '', fav: !!old?.fav, at: Date.now() };
  const rest = videos().filter(x => x !== old);
  let n = 0;
  db.settings.videos = [v, ...rest].filter(x => x.fav || ++n <= RECENT_MAX);
  save();
}

// ---------- שליחה ----------
function castVideo(text) {
  const ref = youtubeRef(text);
  if (!ref) return toast('זה לא קישור יוטיוב');
  localStorage.removeItem(CAST_RETURN);
  rememberVideo(ref);
  cast.want = { ...ref, req: uid(), at: Date.now(), sent: 0 };
  if (!link.relay) {
    screenSheet();
    return toast('התחבר למסך, והסרטון יעלה לבד');
  }
  castPush();
  castSheet();
}

// שולחים שוב עד שהמסך מאשר: כשחוזרים מיוטיוב, החיבור של הטלפון מתחדש לכמה שניות והודעה יכולה ללכת לאיבוד
function castPush() {
  const w = cast.want, now = Date.now();
  if (!w) return;
  if (!link.relay) { w.at = now; return; } // עוד לא חיברו מסך
  if (now - w.at > 30000) {
    cast.want = null;
    toast('הסרטון לא נשלח, המסך לא עונה');
    return;
  }
  if (now - w.sent < 4000 || !link.relay.isOpen()) return;
  w.sent = now;
  link.relay.send({ type: 'video', id: deviceId(), url: w.url, req: w.req });
}

const castCommand = (cmd, v) => link.relay?.send({ type: 'vctl', id: deviceId(), cmd, v });

link.onScreen = msg => {
  const was = cast.tv && castTime(), tv = cast.tv = msg.video;
  cast.tvAt = Date.now();
  if (tv && Date.now() - cast.seekAt < 2500 && Math.abs(tv.t - was) > 3) tv.t = was;
  const w = cast.want;
  if (w && (tv ? tv.req === w.req : w.sent)) {
    cast.want = null;
    if (!ui.sheet?.cast) toast('הסרטון עלה למסך');
  }
  if (tv) {
    const saved = findVideo(tv);
    if (saved && !saved.fav && tv.err === 100) {
      // רק סרטון שנמחק יוצא מהרשימה. 101 ו-150 יכולים להיות סירוב זמני של יוטיוב, ומועדף לא נמחק לבד אף פעם
      db.settings.videos = videos().filter(x => x !== saved);
      save();
      if (ui.sheet?.cast) castList();
    } else if (saved && tv.title && !saved.title) {
      saved.title = String(tv.title).slice(0, 120);
      save();
      if (ui.sheet?.cast) castList();
    }
  }
  castNow();
};
setInterval(() => { castPush(); castNow(); }, 1000);

// ---------- תצוגה ----------
const thumbHtml = v => `<span class="vthumb">${icon('play')}${/^[\w-]{11}$/.test(v.id || '') ? `<img src="https://i.ytimg.com/vi/${v.id}/mqdefault.jpg" alt="" loading="lazy" onerror="this.remove()">` : ''}</span>`;

function castSheet() {
  if (ui.sheet?.cast) { castNow(); castList(); return; }
  cast.shown = '';
  openSheet({
    tall: true, cast: true,
    html: `<div class="row"><h2 class="grow">יוטיוב למסך</h2>
        <button class="btn small caststate" data-act="screen-settings"><span class="screen-dot"></span><span id="castLink"></span>${icon('sliders')}</button>${closeBtn()}</div>
      <div class="scroll">
        <div id="castNow"></div>
        <input id="castInput" class="search" type="search" enterkeyhint="search" autocomplete="off" placeholder="מה לחפש? אפשר גם להדביק קישור" aria-label="חיפוש ביוטיוב או קישור">
        <div class="grid2 castbtns">
          <a id="castSearch" class="btn" href="${searchUrl('')}" target="_blank" rel="noopener" data-act="cast-search">${icon('search')} חפש ביוטיוב</a>
          <button class="btn primary" data-act="cast-paste">${icon('cast')} הדבק ושדר</button>
        </div>
        <p class="muted casthelp">מצאת סרטון ביוטיוב? לחץ שם "שיתוף" ואז "העתקת קישור", חזור לכאן ולחץ "הדבק ושדר".</p>
        <div id="castList"></div>
      </div>`
  });
  castNow();
  castList();
  setLinkStatus(link.status);
}

const searchUrl = q => (q ? 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q) : 'https://www.youtube.com/');

function castList() {
  const el = $('#castList');
  if (!el) return;
  const row = v => `<div class="castrow">
      <button class="grow" data-act="cast-again" data-key="${esc(videoKey(v))}">${thumbHtml(v)}<b><bdi>${esc(v.title || (v.id ? 'סרטון יוטיוב' : 'רשימת השמעה'))}</bdi></b></button>
      <button class="iconbtn star ${v.fav ? 'on' : ''}" data-act="cast-fav" data-key="${esc(videoKey(v))}" aria-pressed="${!!v.fav}" aria-label="${v.fav ? 'הסר מהמועדפים' : 'הוסף למועדפים'}">${icon('star')}</button>
    </div>`;
  const favs = videos().filter(v => v.fav), recent = videos().filter(v => !v.fav);
  el.innerHTML = (favs.length ? `<h3>מועדפים</h3>${favs.map(row).join('')}` : '') +
    (recent.length ? `<h3>אחרונים</h3>${recent.map(row).join('')}` : '') ||
    '<p class="muted center">כל סרטון שתשדר יישמר כאן, ובפעם הבאה הוא עולה בלחיצה אחת.</p>';
}

// מה מתנגן עכשיו. בונים מחדש רק כשהמצב משתנה, כדי לא להפריע לאצבע שעל סליידר העוצמה
function castNow() {
  const el = $('#castNow');
  if (!el) return;
  $('#castLink').textContent = { off: 'חבר מסך', connecting: 'מתחבר…', on: 'מחובר', error: 'המסך לא עונה' }[link.status];
  const w = cast.want, fresh = link.status === 'on' && cast.tv && (cast.tv.state !== 'off' || cast.tv.ready);
  const tv = fresh ? cast.tv : null;
  const closed = tv?.state === 'off'; // החלון במסך סגור, והסרטון האחרון מחכה
  const v = w ? { ...w, title: findVideo(w)?.title } : tv && { ...tv, title: tv.title || findVideo(tv)?.title };
  const key = !v ? '' : w ? 'w' + w.req : [tv.id, tv.list, tv.title, tv.state, tv.err, tv.muted, tv.big, tv.pre, !!tv.d].join('|');
  // לא בונים מחדש מתחת לאצבע שגוררת את הסרטון
  if (cast.scrub === null && (key !== cast.shown || (key && !el.innerHTML))) {
    cast.shown = key;
    const playing = tv?.state === 'play';
    el.innerHTML = !v ? '' : `<div class="castnow">
        <div class="row">${thumbHtml(v)}<div class="grow"><b><bdi>${esc(v.title || (v.id ? 'סרטון יוטיוב' : 'רשימת השמעה'))}</bdi></b>
          <small id="castText" class="${tv?.err && !w ? 'bad' : ''}"></small></div></div>
        ${w || tv.err || closed ? '' : `<div class="scrub ${tv.d ? '' : 'wait'}" id="castScrub" role="slider" tabindex="0" aria-label="מיקום בסרטון" aria-valuemin="0" aria-valuemax="${num(tv.d)}"><i></i><b></b></div>
        <div class="scrubt"><span id="castT"></span><span id="castD"></span></div>
        <div class="castctl">
          ${tv.list ? `<button class="iconbtn" data-act="cast-skip" data-v="prev" aria-label="הסרטון הקודם ברשימה">${icon('prev')}</button>` : ''}
          <button class="iconbtn" data-act="cast-seek" data-v="-10" aria-label="10 שניות אחורה">−10</button>
          <button class="iconbtn playbtn" data-act="cast-play" aria-label="${playing ? 'השהה' : 'נגן'}">${icon(playing ? 'pause' : 'play')}</button>
          <button class="iconbtn" data-act="cast-seek" data-v="10" aria-label="10 שניות קדימה">+10</button>
          ${tv.list ? `<button class="iconbtn" data-act="cast-skip" data-v="next" aria-label="הסרטון הבא ברשימה">${icon('next')}</button>` : ''}
        </div>
        <label class="castvol">עוצמה<input id="castVol" class="slider" type="range" min="0" max="100" step="5" value="${num(tv.vol)}" style="--p:${num(tv.vol)}%"></label>`}
        ${w ? '' : closed ? '<div class="castend"><button class="btn small primary" data-act="cast-show">פתח חלון סרטון</button></div>' : `<button id="castRetry" class="btn small block" data-act="cast-retry" hidden>טען שוב</button><div class="castend">
          ${'big' in tv ? `<button class="btn small ${tv.big ? 'primary' : ''}" data-act="cast-big">${tv.big ? 'הקטן וראה אימון' : 'הגדל לכל המסך'}</button>` : ''}
          <button class="btn small" data-act="cast-stop">סגור חלון</button></div>`}
      </div>`;
  }
  if (!v) return;
  if (tv?.state !== 'load') cast.loadAt = 0; else cast.loadAt ||= Date.now();
  const slow = cast.loadAt && Date.now() - cast.loadAt > 12000;
  $('#castText').textContent = w ? (link.status === 'on' ? 'שולח למסך…' : 'מתחבר למסך…')
    : tv.err ? CAST_ERRORS[tv.err] || 'הסרטון לא נטען במסך. נסה שוב או בחר סרטון אחר'
    : closed ? 'חלון הסרטון סגור, במסך רואים רק את האימון'
    : tv.pre ? 'משהו מתנגן לפני הסרטון, כנראה פרסומת. אם אפשר לדלג, הכפתור נמצא על המסך עצמו'
    : tv.muted ? 'מתנגן בלי קול, כי הדפדפן במחשב של המסך חוסם אותו'
    : slow ? 'הסרטון עוד לא התחיל. לחץ על "טען שוב", או בדוק מה מופיע על המסך'
    : tv.state === 'load' ? 'נטען במסך…'
    : tv.state === 'end' ? 'הסתיים'
    : tv.state === 'pause' ? 'מושהה' : 'מתנגן במסך';
  const retry = $('#castRetry');
  if (retry) retry.hidden = !slow && !tv?.err;
  paintScrub();
  const vol = $('#castVol');
  if (vol && Date.now() - cast.volAt > 5000 && +vol.value !== tv.vol) {
    vol.value = tv.vol;
    vol.style.setProperty('--p', tv.vol + '%');
  }
}

// ---------- ציר הזמן: גרירה או לחיצה בכל נקודה ----------
// איפה הסרטון עכשיו. המסך מדווח כל כמה שניות, ובין הדיווחים מתקדמים לבד
function castTime() {
  const tv = cast.tv;
  if (!tv) return 0;
  return Math.min(tv.d || Infinity, tv.t + (tv.state === 'play' ? (Date.now() - cast.tvAt) / 1000 : 0));
}
function paintScrub() {
  const el = $('#castScrub'), tv = cast.tv;
  if (!el || !tv) return;
  const t = cast.scrub ?? castTime();
  el.style.setProperty('--p', (tv.d ? t / tv.d * 100 : 0) + '%');
  el.setAttribute('aria-valuenow', Math.round(t));
  el.setAttribute('aria-valuetext', fmtClock(t));
  $('#castT').textContent = tv.d ? fmtClock(t) : '';
  $('#castD').textContent = tv.d ? fmtClock(tv.d) : '';
}
function castJump(t) {
  const tv = cast.tv;
  if (!tv) return;
  t = Math.max(0, Math.min(tv.d ? tv.d - 1 : Infinity, t));
  // מסך שעוד לא התעדכן מכיר רק קפיצה יחסית
  if ('pre' in tv) castCommand('to', Math.round(t)); else castCommand('seek', Math.round(t - castTime()));
  cast.tv = { ...tv, t };
  cast.tvAt = cast.seekAt = Date.now();
  paintScrub();
}
{
  const at = (el, x) => {
    const r = el.getBoundingClientRect();
    return Math.max(0, Math.min(1, (x - r.left) / r.width)) * cast.tv.d;
  };
  const move = e => { if (cast.scrub !== null && cast.tv) { cast.scrub = at($('#castScrub'), e.clientX); paintScrub(); } };
  const end = e => {
    if (cast.scrub === null) return;
    const t = cast.scrub;
    cast.scrub = null;
    $('#castScrub')?.classList.remove('on');
    if (e.type === 'pointerup') castJump(t);
    castNow();
  };
  document.addEventListener('pointerdown', e => {
    const el = e.target.closest?.('#castScrub');
    if (!el || !cast.tv?.d) return;
    el.setPointerCapture?.(e.pointerId);
    el.classList.add('on');
    cast.scrub = at(el, e.clientX);
    paintScrub();
  });
  document.addEventListener('pointermove', move);
  document.addEventListener('pointerup', end);
  document.addEventListener('pointercancel', end);
}

// ---------- פעולות ----------
const videoByKey = el => videos().find(v => videoKey(v) === el.dataset.key);
Object.assign(actions, {
  'screen-open': () => (db.settings.screenCode ? castSheet() : screenSheet()),
  'cast-open': () => castSheet(),
  // הקישור עצמו פותח את יוטיוב. זוכרים שיצאנו לחפש, כי אייפון סוגר לפעמים אפליקציה שיוצאים ממנה
  'cast-search': () => localStorage.setItem(CAST_RETURN, Date.now()),
  'cast-paste': async () => {
    let text = '';
    try { text = await navigator.clipboard.readText(); } catch (_) {
      $('#castInput')?.focus();
      return toast('הדבק את הקישור בשורת החיפוש');
    }
    if (!youtubeRef(text)) return toast('לא הועתק קישור יוטיוב. ביוטיוב: שיתוף, ואז העתקת קישור');
    castVideo(text);
  },
  'cast-again': el => {
    const v = videoByKey(el);
    if (v) castVideo(youtubeUrl(v));
    document.querySelector('.sheet .scroll')?.scrollTo({ top: 0, behavior: 'smooth' });
  },
  'cast-fav': el => {
    const v = videoByKey(el);
    if (!v) return;
    v.fav = !v.fav;
    save();
    castList();
  },
  'cast-play': () => {
    if (!cast.tv) return;
    const play = cast.tv.state !== 'play';
    castCommand(play ? 'play' : 'pause');
    cast.tv = { ...cast.tv, state: play ? 'play' : 'pause' };
    castNow();
  },
  'cast-seek': el => castJump(castTime() + num(el.dataset.v.replace('-', '')) * (el.dataset.v[0] === '-' ? -1 : 1)),
  'cast-skip': el => castCommand(el.dataset.v),
  'cast-retry': () => { if (cast.tv) castVideo(youtubeUrl(cast.tv)); },
  'cast-big': () => {
    if (!cast.tv) return;
    const big = !cast.tv.big;
    castCommand('big', big);
    cast.tv = { ...cast.tv, big };
    castNow();
  },
  // פתיחה וסגירה של חלון הסרטון שליד האימון
  'cast-show': () => { castCommand('show'); if (cast.tv) cast.tv = { ...cast.tv, state: 'load', err: 0 }; castNow(); },
  'cast-stop': () => { castCommand('stop'); if (cast.tv) cast.tv = { ...cast.tv, state: 'off' }; castNow(); }
});
const youtubeUrl = v => (v.id ? `https://youtu.be/${v.id}${v.list ? `?list=${v.list}` : ''}` : `https://www.youtube.com/playlist?list=${v.list}`);

let volTimer = 0;
document.addEventListener('input', e => {
  if (e.target.id === 'castInput') {
    const q = e.target.value.trim();
    // הודבק קישור: משדרים מיד
    if (youtubeRef(q)) { e.target.value = ''; e.target.blur(); $('#castSearch').href = searchUrl(''); return castVideo(q); }
    $('#castSearch').href = searchUrl(q);
  }
  if (e.target.id === 'castVol') {
    e.target.style.setProperty('--p', e.target.value + '%');
    cast.volAt = Date.now();
    clearTimeout(volTimer);
    volTimer = setTimeout(() => castCommand('vol', +e.target.value), 120);
  }
});
document.addEventListener('keydown', e => {
  if (e.target.id === 'castScrub' && /^Arrow(Left|Right)$/.test(e.key)) castJump(castTime() + (e.key === 'ArrowRight' ? 10 : -10));
  if (e.key === 'Enter' && e.target.id === 'castInput') { e.preventDefault(); $('#castSearch').click(); }
});

// האפליקציה נטענה מחדש אחרי שיצאנו לחפש ביוטיוב: חוזרים ישר לחלון השידור
if (Date.now() - num(localStorage.getItem(CAST_RETURN)) < 15 * 60000) castSheet();
localStorage.removeItem(CAST_RETURN);
