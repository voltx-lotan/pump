// שכבת התצוגה והאינטראקציה
const $ = sel => document.querySelector(sel);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ui = {
  tab: 'home',
  stack: [],          // מסכים שנפתחו מעל הלשונית
  draft: null,        // טיוטה בעריכת תבנית או אימון מההיסטוריה
  sheet: null,
  calendar: new Date(),
  exMetric: null,
  exRoot: { q: '', muscle: '' },   // חיפוש בלשונית התרגילים
  progMetric: 'volume', progPeriod: '3m', progEx: null,
  tip: null,
  openRoutines: new Set()   // תבניות שרשימת התרגילים שלהן פתוחה
};

// ---------- פורמט ----------
const fmtNum = n => round(n, 1).toLocaleString('en-US');
const fmtKg = n => `${fmtNum(n)} ק"ג`;
const fmtDate = ts => new Date(ts).toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' });
const fmtShort = ts => new Date(ts).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' });
function fmtClock(sec) {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  const p = n => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(s)}` : `${m}:${p(s)}`;
}
function fmtDuration(ms) {
  const m = Math.round(ms / 60000);
  return m < 60 ? `${m} דק'` : `${Math.floor(m / 60)} ש'${m % 60 ? ` ${m % 60} דק'` : ''}`;
}
function setLabel(s, type) {
  if (type === 'time') return fmtClock(num(s.t));
  if (type === 'bw') return `× ${num(s.r)}`;
  return `${fmtNum(num(s.w))} ${KG} × ${num(s.r)}`;
}

const ICONS = {
  home: '<path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  dumbbell: '<path d="M6 6v12M3 9v6M18 6v12M21 9v6M6 12h12"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  next: '<path d="m6 5 10 7-10 7zM19 5v14"/>',
  prev: '<path d="M18 5 8 12l10 7zM5 5v14"/>',
  dots: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>',
  grip: '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/>',
  back: '<path d="m9 5 7 7-7 7"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>',
  tv: '<rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
  cast: '<rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8 21h8M12 17v4M10.2 7.8v5.4l4.6-2.7z"/>',
  pause: '<path d="M8.5 5.5v13M15.5 5.5v13"/>',
  star: '<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1.1 5.9-5.3-2.9-5.3 2.9 1.1-5.9L3.5 9.7l5.9-.8z"/>',
  sliders: '<path d="M4 8h8M18 8h2M4 16h2M12 16h8"/><circle cx="15" cy="8" r="2.5"/><circle cx="9" cy="16" r="2.5"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z"/>',
  list: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5V3h6v1.5M9 10h6M9 14h6M9 18h3"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/>',
  chart: '<path d="M4 20h16M7 16v-4M12 16V8M17 16v-7"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  folder: '<path d="M3 7a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/>'
};
const icon = n => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
// מספר עם שם עצם ביחיד או ברבים: "תרגיל אחד" / "3 תרגילים"
const plural = (n, one, many) => (n === 1 ? one : `${n} ${many}`);
const avatar = ex => `<span class="avatar">${exerciseFigure(ex) || esc(ex.name.trim().charAt(0).toUpperCase())}</span>`;

// ---------- ניווט ----------
const page = () => ui.stack[ui.stack.length - 1] || null;

// יש שינויים בתבנית או באימון שבעריכה שעוד לא נשמרו?
const draftDirty = () => !!ui.draft && JSON.stringify(ui.draft) !== ui.draftSaved;

function push(name, params = {}) {
  if (name === 'routine' || name === 'edit') ui.draftSaved = JSON.stringify(ui.draft);
  ui.stack.push({ name, ...params });
  history.pushState({ depth: ui.stack.length }, '');
  render(true);
}
function back() {
  if (ui.stack.length) history.back();
}
window.addEventListener('popstate', () => {
  if (ui.sheet) {
    // כפתור "חזור" סוגר קודם חלון פתוח
    closeSheet();
    history.pushState({ depth: ui.stack.length }, '');
    return;
  }
  const editing = ['routine', 'edit'].includes(page()?.name);
  if (editing && draftDirty()) {
    history.pushState({ depth: ui.stack.length }, '');
    confirmSheet('לצאת בלי לשמור?', 'השינויים שעשית יימחקו.', 'צא בלי לשמור', () => { ui.draft = null; back(); });
    return;
  }
  ui.stack.pop();
  if (editing) ui.draft = null;
  render(true);
});
// מחליף את המסך העליון (למשל: סיום אימון -> סיכום)
function replacePage(name, params = {}) {
  ui.stack[ui.stack.length - 1] = { name, ...params };
  render(true);
}

// ---------- רינדור ----------
function render(toTop = false) {
  const y = window.scrollY;
  const p = page();
  ui.tip = null;
  const views = { active: editorView, routine: editorView, edit: editorView, detail: detailView,
    exercise: exerciseView, exercises: exercisesView, settings: settingsView, summary: summaryView };
  const tabs = { home: homeView, routines: routinesView, exercises: () => exercisesView(ui.exRoot), history: historyView, progress: progressView };
  if (!tabs[ui.tab]) ui.tab = 'home';
  $('#screen').innerHTML = p ? views[p.name](p) : tabs[ui.tab]();
  renderDock();
  window.scrollTo(0, toTop ? 0 : y);
}

function renderDock() {
  const p = page();
  let html = '';
  if (restOn()) {
    html += `<div class="restbar" role="timer" aria-label="טיימר מנוחה">
      <button class="open" data-act="rest-open" aria-label="פתח את טיימר המנוחה">${ring(13)}
        <span>${rest.paused ? 'מושהה' : 'מנוחה'}</span><strong id="restClock" class="ltr"></strong></button>
      <button class="btn small" data-act="rest-add" data-sec="30"><span class="ltr">+30</span> שנ'</button>
      <button class="btn small ghost" data-act="rest-skip">דלג</button>
    </div>`;
  }
  if (db.active && (!p || p.name !== 'active')) {
    html += `<button class="mini" data-act="resume">
      <span class="live"></span>
      <span class="grow"><b>${esc(db.active.name)}</b><small id="miniClock" class="ltr"></small></span>
      <span class="link">המשך אימון</span></button>`;
  }
  // הסרגל התחתון נבנה פעם אחת ולא מתחלף, כדי שהבועה שבו תגלוש בין הלשוניות
  const dock = $('#dock');
  if (!dock.querySelector('nav.tabs')) {
    const tab = (id, ic, label) => `<button class="tab" data-act="tab" data-tab="${id}">${icon(ic)}<span>${label}</span></button>`;
    dock.innerHTML = `<div class="docktop"></div><nav class="tabs" aria-label="ניווט ראשי">${tab('home', 'dumbbell', 'אימון')}${tab('routines', 'list', 'תבניות')}${tab('exercises', 'book', 'תרגילים')}${tab('history', 'calendar', 'היסטוריה')}${tab('progress', 'chart', 'התקדמות')}</nav>`;
  }
  dock.querySelector('.docktop').innerHTML = html;
  const nav = dock.querySelector('nav.tabs');
  nav.hidden = !!p;
  for (const b of nav.querySelectorAll('.tab')) {
    const on = b.dataset.tab === ui.tab;
    b.classList.toggle('on', on);
    on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  }
  document.body.style.setProperty('--dock', $('#dock').offsetHeight + 'px');
  tick();
}

const header = (title, action = '', showBack = true) => `<header class="top">
  ${showBack ? `<button class="iconbtn" data-act="back" aria-label="חזרה">${icon('back')}</button>` : ''}
  <h1>${esc(title)}</h1>${action}</header>`;

const empty = (title, text) => `<div class="empty">${icon('dumbbell')}<b>${title}</b><p>${text}</p></div>`;

const stat = (label, value, id = '') =>
  `<div class="stat"><small>${label}</small><b ${id ? `id="${id}"` : ''}>${value}</b></div>`;

// ---------- לשונית בית ----------
function workoutCard(w) {
  const records = workoutRecords(w).length;
  const rows = w.items.slice(0, 3).map(i => {
    const ex = getExercise(i.ex);
    return `<li>${avatar(ex)}<span><bdi>${i.sets.length} × ${esc(ex.name)}</bdi></span></li>`;
  }).join('');
  return `<article class="card tappable" data-act="open-workout" data-id="${esc(w.id)}" tabindex="0">
    <h2>${esc(w.name)}</h2>
    <small>${fmtDate(w.start)}</small>
    <div class="stats">
      ${stat('משך', fmtDuration(w.end - w.start))}
      ${stat('נפח', fmtKg(workoutVolume(w)))}
      ${stat('סטים', workoutSets(w))}
      ${records ? stat('שיאים', '🏆 ' + records) : ''}
    </div>
    <ul class="exlist">${rows}</ul>
    ${w.items.length > 3 ? `<small>ועוד ${plural(w.items.length - 3, 'תרגיל אחד', 'תרגילים')}</small>` : ''}
  </article>`;
}

// נקודת סטטוס של החיבור למסך חדר הכושר (החיבור עצמו ב-screen.js, שנטען אחרי הקובץ הזה)
const screenDot = () => (db.settings.screenCode ? `<span class="screen-dot s-${window.screenLink?.status || 'off'}"></span>` : '');
const chevron = `<span class="flip chev">${icon('back')}</span>`;
const listRow = (act, id, title, meta) => `<button class="listrow" data-act="${act}" data-id="${esc(id)}">
    <span class="grow"><b><bdi>${esc(title)}</bdi></b><small>${meta}</small></span>${chevron}</button>`;

// ---------- לשונית אימון (בית) ----------
function homeView() {
  const recent = sortedWorkouts().slice(0, 4);
  const week = weeklyStats(1)[0];
  const trained = new Set(db.workouts.map(w => new Date(w.start).toDateString()));
  const today = new Date().toDateString();
  const days = 'אבגדהוש'.split('').map((d, k) => {
    const date = new Date(week.start);
    date.setDate(date.getDate() + k);
    const key = date.toDateString(), on = trained.has(key);
    return `<div class="wday ${on ? 'on' : ''} ${key === today ? 'today' : ''}" aria-label="${date.toLocaleDateString('he-IL', { weekday: 'long' })}${on ? ': היה אימון' : ''}">
      <small>${d}</small><span>${on ? icon('check') : ''}</span></div>`;
  }).join('');

  return `<header class="top"><img class="logo" src="icons/icon-192.png" alt="Pump"><h1>אימון</h1>
      <button class="iconbtn" data-act="screen-open" aria-label="מסך חדר כושר">${icon('tv')}${screenDot()}</button>
      <button class="iconbtn" data-act="tab" data-tab="history" aria-label="היסטוריה ולוח שנה">${icon('calendar')}</button>
      <button class="iconbtn" data-act="open-settings" aria-label="הגדרות">${icon('user')}</button></header>
    ${db.active
      ? `<button class="btn primary block big" data-act="resume">${icon('play')} המשך אימון</button>`
      : `<button class="btn primary block big" data-act="start-menu">${icon('play')} התחל אימון</button>`}
    <button class="castopen" data-act="cast-open"><span class="casticon">${icon('cast')}</span>
      <span class="grow"><b>יוטיוב למסך</b><small>בחר סרטון ושדר לחדר הכושר</small></span>${chevron}</button>
    ${backupDue() ? `<div class="card"><h2>הגיע זמן הגיבוי השבועי</h2>
      <p class="muted">שמור קובץ מחוץ לאפליקציה, כדי שהאימונים לא יאבדו.</p>
      <button class="btn primary block" data-act="export">שמור גיבוי</button></div>` : ''}
    <div class="card">
      <div class="row"><h2 class="grow">השבוע</h2>${weekStreak() ? `<small>🔥 רצף של ${plural(weekStreak(), 'שבוע', 'שבועות')}</small>` : ''}</div>
      <small>${plural(week.workouts, 'אימון אחד', 'אימונים')} · ${fmtKg(week.volume)} · ${plural(week.sets, 'סט אחד', 'סטים')}</small>
      <div class="wdays">${days}</div>
    </div>
    <div class="section"><h3>אימונים אחרונים</h3>${recent.length ? '<button class="btn ghost small" data-act="tab" data-tab="history">הכל</button>' : ''}</div>
    ${recent.length
      ? `<div class="list">${recent.map(w => listRow('open-workout', w.id, w.name,
          `${fmtDate(w.start)} · ${fmtDuration(w.end - w.start)} · ${plural(workoutSets(w), 'סט אחד', 'סטים')}`)).join('')}</div>`
      : empty('אין אימונים עדיין', 'לחץ על "התחל אימון" כדי לתעד את האימון הראשון שלך.')}`;
}

// ---------- לשונית תבניות ----------
// כרטיס תבנית: שם, שרירים ומספר תרגילים. רשימת התרגילים מקופלת, ומחזיקים את הידית שליד השם וגוררים כדי לשנות את הסדר
function routineCard(r) {
  const open = ui.openRoutines.has(r.id);
  return `<article class="card routine" data-rid="${esc(r.id)}" data-group="${esc(folderOf(r)?.id || '')}">
    <div class="row"><button class="iconbtn grip" data-drag aria-label="החזק וגרור כדי לשנות את הסדר">${icon('grip')}</button>
      <h2 class="grow">${esc(r.name)}</h2>
      <button class="iconbtn" data-act="routine-menu" data-id="${esc(r.id)}" aria-label="אפשרויות לתבנית">${icon('dots')}</button></div>
    <div class="row rsum"><small class="grow">${[routineMuscles(r), plural(r.items.length, 'תרגיל אחד', 'תרגילים')].filter(Boolean).join(' · ')}</small>
      ${r.items.length ? `<button class="exmore" data-act="toggle-routine" data-id="${esc(r.id)}" aria-expanded="${open}">${open ? 'הסתר' : 'הצג תרגילים'}${icon('down')}</button>` : ''}</div>
    ${open ? `<ol class="rexlist">${r.items.map(i => `<li><bdi>${esc(getExercise(i.ex).name)}</bdi><span>${plural(i.sets.length, 'סט אחד', 'סטים')}</span></li>`).join('')}</ol>` : ''}
    <button class="btn primary block" data-act="start-routine" data-id="${esc(r.id)}">התחל אימון</button>
  </article>`;
}

// השרירים העיקריים בתבנית, לפי מספר הסטים
function routineMuscles(r) {
  const n = {};
  for (const i of r.items) { const m = getExercise(i.ex).muscle; n[m] = (n[m] || 0) + i.sets.length; }
  return Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, 3).map(m => MUSCLES[m] || m).join(', ');
}

const folderOf = r => db.folders.find(f => f.id === r.folder) || null;

function routinesView() {
  return header('תבניות', `<button class="iconbtn" data-act="new-routine" aria-label="תבנית חדשה">${icon('plus')}</button>`, false) + myRoutines();
}

function myRoutines() {
  const folders = db.folders.map(f => {
    const list = db.routines.filter(r => r.folder === f.id);
    return `<div class="folder ${f.closed ? 'closed' : ''}">
        <button class="grow" data-act="toggle-folder" data-id="${esc(f.id)}" aria-expanded="${!f.closed}">${icon('down')}<bdi>${esc(f.name)}</bdi><span class="count">(${list.length})</span></button>
        <button class="iconbtn" data-act="folder-menu" data-id="${esc(f.id)}" aria-label="אפשרויות תיקייה">${icon('dots')}</button>
      </div>
      ${f.closed ? '' : list.map(routineCard).join('') || '<p class="muted">התיקייה ריקה. העבר אליה תבנית מתפריט התבנית.</p>'}`;
  }).join('');
  const loose = db.routines.filter(r => !folderOf(r));
  const looseHtml = loose.length
    ? (db.folders.length ? '<div class="section"><h3>ללא תיקייה</h3></div>' : '') + loose.map(routineCard).join('')
    : '';

  return `<div class="grid2">
      <button class="btn" data-act="new-routine">${icon('plus')} תבנית חדשה</button>
      <button class="btn" data-act="new-folder">${icon('folder')} תיקייה חדשה</button>
    </div>
    ${db.routines.length || db.folders.length ? folders + looseHtml
      : empty('אין תבניות עדיין', 'בנה תבנית פעם אחת והתחל אותה בלחיצה.')}`;
}

// חלון קטן עם שדה טקסט אחד (שם תיקייה)
function promptSheet(title, value, okLabel, onSave) {
  openSheet({
    onSave,
    html: `<h2>${esc(title)}</h2>
      <input id="promptInput" class="search" maxlength="40" value="${esc(value)}" aria-label="שם">
      <button class="btn primary block" data-act="prompt-save">${esc(okLabel)}</button>
      <button class="btn block" data-act="close-sheet">ביטול</button>`
  });
  $('#promptInput').focus();
}

// ---------- עורך אימון / תבנית ----------
const editorMode = () => page().name;
const editorData = () => (editorMode() === 'active' ? db.active : ui.draft);
const persistEditor = () => { if (editorMode() === 'active') save(); };

function editorView(p) {
  const mode = p.name;
  const data = mode === 'active' ? db.active : ui.draft;
  if (!data) return header('אימון') + empty('אין אימון פעיל', '');

  const saveLabel = mode === 'active' ? 'סיים' : 'שמור';
  const title = mode === 'active' ? 'אימון' : mode === 'routine' ? 'תבנית' : 'עריכת אימון';
  let html;

  if (mode === 'active') {
    // כותרת קבועה: מזעור, שם, שעון, תפריט וסיום
    const total = data.items.length;
    const finished = data.items.filter(it => it.sets.length && it.sets.every(s => s.done)).length;
    html = `<header class="wtop">
        <button class="iconbtn" data-act="back" aria-label="מזער את האימון">${icon('down')}</button>
        <div class="title"><b>${esc(data.name)}</b>
          <small><span id="clock" class="ltr num"></span> · <span id="liveVolume">${fmtKg(workoutVolume(data))}</span> · <span id="liveSets">${workoutSets(data)}</span> סטים</small></div>
        <button class="iconbtn" data-act="screen-open" aria-label="מסך חדר כושר">${icon('tv')}${screenDot()}</button>
        <button class="iconbtn" data-act="active-menu" aria-label="אפשרויות אימון">${icon('dots')}</button>
        <button class="btn primary" data-act="editor-save">${saveLabel}</button>
      </header>
      ${total ? `<div class="progress"><div class="row"><span><span class="num">${finished} / ${total}</span> תרגילים הושלמו</span></div>
        <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${finished}" aria-label="התקדמות באימון"><i style="width:${finished / total * 100}%"></i></div></div>` : ''}`;
  } else {
    html = header(title, `<button class="btn primary" data-act="editor-save">${saveLabel}</button>`);
    html += `<input class="title-input" data-field="name" value="${esc(data.name)}" placeholder="${mode === 'routine' ? 'שם התבנית' : 'שם האימון'}" aria-label="שם">`;
  }

  if (mode === 'edit') {
    html += `<div class="stats">
      ${stat('משך', fmtDuration(data.end - data.start))}
      ${stat('נפח', fmtKg(workoutVolume(data)), 'liveVolume')}
      ${stat('סטים', workoutSets(data), 'liveSets')}
    </div>`;
  }

  html += data.items.map((item, i) => exerciseBlock(item, i, mode, data)).join('');
  if (!data.items.length) html += empty('בוא נתחיל', 'הוסף תרגיל כדי להתחיל לתעד.');
  html += `<button class="btn primary block" data-act="add-exercise">${icon('plus')} הוסף תרגיל</button>`;
  if (mode === 'active') html += '<button class="btn block danger" data-act="discard">מחק אימון</button>';
  return html;
}

function exerciseBlock(item, i, mode, data) {
  const ex = getExercise(item.ex);
  const prev = previousSets(item.ex, mode === 'edit' ? data.start : Infinity, i);
  const checkable = mode !== 'routine';
  const cols = ex.type === 'wr' ? ['w', 'r'] : ex.type === 'bw' ? ['r'] : ['t'];
  const colName = { w: 'ק"ג', r: 'חזרות', t: 'שניות' };
  let working = 0;
  const flags = checkable ? recordFlags(item.ex, item.sets, mode === 'edit' ? data.start : Infinity,
    data.items.slice(0, i).filter(x => x.ex === item.ex).flatMap(x => x.sets.filter(s => s.done))) : [];

  const rows = item.sets.map((s, j) => {
    const label = s.type === 'N' ? ++working : s.type;
    const before = prev[j];
    const inputs = cols.map(c => `<input class="cell" inputmode="${c === 'w' ? 'decimal' : 'numeric'}"
      data-field="${c}" data-i="${i}" data-j="${j}" value="${esc(s[c] ?? '')}"
      placeholder="${esc(before?.[c] ?? s.target?.[c] ?? '-')}" aria-label="${colName[c]}, סט ${j + 1}">`).join('');
    const done = s.done && mode !== 'routine';
    return `<div class="setrow c${cols.length} ${checkable ? '' : 'nocheck'} ${done ? 'done' : ''} ${flags[j] ? 'pr' : ''} ${s.type === 'W' ? 'warm' : ''}" role="row">
      <button class="settype t${s.type}" data-act="set-menu" data-i="${i}" data-j="${j}" aria-label="סט ${j + 1}: סוג ומחיקה${flags[j] ? ', שיא חדש' : ''}">${label}${flags[j] ? '<i class="trophy">🏆</i>' : ''}</button>
      <span class="prev ltr" aria-label="פעם קודמת: ${before ? esc(setLabel(before, ex.type)) : 'אין'}">${before ? esc(ex.type === 'wr' ? `${fmtNum(num(before.w))} × ${num(before.r)}` : setLabel(before, ex.type)) : '–'}</span>
      ${inputs}
      ${checkable ? `<button class="check ${s.done ? 'on' : ''}" data-act="toggle-set" data-i="${i}" data-j="${j}" aria-label="סט ${j + 1} הושלם" aria-pressed="${!!s.done}"><span class="box">${icon('check')}</span></button>` : ''}
    </div>`;
  }).join('');

  return `<section class="exercise ${ssClass(item, i, data.items)}" aria-label="${esc(ex.name)}">
    ${ssTag(item, data.items)}
    <div class="exhead">
      <button class="exname grow" data-act="open-exercise-info" data-id="${esc(ex.id)}">${avatar(ex)}
        <span><b><bdi>${esc(ex.name)}</bdi></b><small>${MUSCLES[ex.muscle] || ''} · ${EQUIPMENT[ex.equipment] || ''}</small></span></button>
      <button class="iconbtn" data-act="exercise-menu" data-i="${i}" aria-label="אפשרויות לתרגיל">${icon('dots')}</button>
    </div>
    <input class="note" data-field="note" data-i="${i}" value="${esc(item.note || '')}" placeholder="הוסף הערה..." aria-label="הערה">
    ${item.ss && data.items[i + 1]?.ss === item.ss
      ? `<span class="resttag muted">${icon('timer')} בלי מנוחה – ממשיכים לתרגיל הבא</span>`
      : `<button class="resttag" data-act="rest-menu" data-i="${i}">${icon('timer')} מנוחה: ${item.rest ? `<span class="ltr">${fmtClock(item.rest)}</span>` : 'כבוי'}</button>`}
    <div class="sets" role="table" aria-label="סטים">
      <div class="setrow head c${cols.length} ${checkable ? '' : 'nocheck'}" role="row">
        <span>סט</span><span>קודם</span>${cols.map(c => `<span>${colName[c]}</span>`).join('')}${checkable ? `<span>${icon('check')}</span>` : ''}
      </div>
      ${rows}
    </div>
    <button class="btn block small" data-act="add-set" data-i="${i}">${icon('plus')} הוסף סט</button>
  </section>`;
}

// מסגרת צבעונית משותפת לתרגילים של אותו סופרסט
function ssClass(item, i, items) {
  if (!item.ss) return '';
  const letter = supersetLetters(items)[item.ss];
  const color = (letter.charCodeAt(0) - 65) % 4;
  return `ss ss${color} ${items[i - 1]?.ss === item.ss ? '' : 'ss-first'} ${items[i + 1]?.ss === item.ss ? '' : 'ss-last'}`;
}
const ssTag = (item, items) => item.ss ? `<span class="sstag">סופרסט ${supersetLetters(items)[item.ss]}</span>` : '';

function updateLiveStats() {
  const data = editorData();
  if ($('#liveVolume')) $('#liveVolume').textContent = fmtKg(workoutVolume(data));
  if ($('#liveSets')) $('#liveSets').textContent = workoutSets(data);
}

const newSet = (from) => ({ type: 'N', w: from?.w ?? '', r: from?.r ?? '', t: from?.t ?? '', done: false });
const newItem = (exId, pos = null) => ({
  ex: exId, note: '', rest: getExercise(exId).muscle === 'cardio' ? 0 : db.settings.rest,
  sets: Array.from({ length: Math.max(1, previousSets(exId, Infinity, pos).length) }, (_, j) => {
    const p = previousSets(exId, Infinity, pos)[j];
    return { ...newSet(), type: p?.type || 'N' };
  })
});

function startWorkout(routine) {
  if (db.active) {
    return confirmSheet('כבר יש אימון פעיל', 'להתחיל חדש ולמחוק את הנוכחי?', 'מחק והתחל', () => {
      db.active = null;
      stopRest();
      startWorkout(routine);
    });
  }
  const hour = new Date().getHours();
  db.active = {
    id: uid(),
    name: routine ? routine.name : hour < 12 ? 'אימון בוקר' : hour < 18 ? 'אימון צהריים' : 'אימון ערב',
    routineId: routine?.id || null,
    start: Date.now(),
    note: '',
    // ערכי התבנית מוצגים כרמז, ומתמלאים כשמסמנים את הסט
    items: routine ? routine.items.map(i => ({
      ex: i.ex, note: i.note || '', rest: i.rest, ...(i.ss && { ss: i.ss }),
      sets: i.sets.map(s => ({ ...newSet(), type: s.type, target: { w: s.w, r: s.r, t: s.t } }))
    })) : []
  };
  save();
  push('active');
}

function toggleSet(i, j) {
  const data = editorData();
  const item = data.items[i], set = item.sets[j], ex = getExercise(item.ex);
  if (!set.done) {
    const before = previousSets(item.ex, editorMode() === 'edit' ? data.start : Infinity, i)[j];
    for (const c of ['w', 'r', 't']) {
      if (set[c] === '' || set[c] == null) set[c] = before?.[c] || set.target?.[c] || '';
    }
    const needed = ex.type === 'time' ? set.t : set.r;
    if (!num(needed)) return toast(ex.type === 'time' ? 'הזן זמן בשניות' : 'הזן מספר חזרות');
  }
  set.done = !set.done;
  if (set.done) set.at = Date.now(); else delete set.at;
  persistEditor();

  if (editorMode() === 'active') {
    if (set.done) {
      const earlier = [
        ...exerciseHistory(item.ex).flatMap(h => h.sets),
        ...data.items.filter(x => x.ex === item.ex).flatMap(x => x.sets.filter(s => s.done && s !== set))
      ];
      const broken = exerciseHistory(item.ex).length ? recordsBroken(set, earlier, ex.type) : [];
      if (broken.length) toast(`🏆 שיא חדש: ${broken.join(', ')}`);
      // בסופרסט עוברים ישר לתרגיל הבא, והמנוחה מתחילה רק אחרי האחרון בסבב
      const next = data.items[i + 1];
      if (item.ss && next?.ss === item.ss) { if (!broken.length) toast(`עכשיו: ${getExercise(next.ex).name}`); }
      else if (item.rest) startRest(item.rest, i);
    }
  }
  render();
}

function finishWorkout() {
  const a = db.active;
  const done = a.items
    .map(i => ({ ...i, sets: i.sets.filter(s => s.done).map(({ target, ...s }) => s) }))
    .filter(i => i.sets.length);
  if (!done.length) return toast('סמן לפחות סט אחד כדי לסיים');
  normalizeSupersets(done);

  const total = a.items.reduce((n, i) => n + i.sets.length, 0);
  const completed = done.reduce((n, i) => n + i.sets.length, 0);
  const commit = () => {
    // הגנה מלחיצה כפולה: אימון נשמר פעם אחת בלבד
    if (db.active !== a || db.workouts.some(w => w.id === a.id)) return;
    const workout = { id: a.id, name: a.name.trim() || 'אימון', start: a.start, end: Date.now(), note: a.note, items: done };
    db.workouts.push(workout);
    db.active = null;
    stopRest();
    save();
    replacePage('summary', { id: workout.id });
  };
  // תמיד מאשרים, עם סיכום של מה שיישמר
  const summary = `${plural(completed, 'סט אחד הושלם', 'סטים הושלמו')} ${done.length === 1 ? 'בתרגיל אחד' : `ב-${done.length} תרגילים`}.` +
    (completed < total ? ` ${total - completed === 1 ? 'סט אחד שלא סומן לא יישמר.' : `${total - completed} סטים שלא סומנו לא יישמרו.`}` : '');
  confirmSheet('לסיים את האימון?', summary, 'סיים ושמור', commit, false);
}

function saveDraft() {
  const d = ui.draft;
  if (!d.name.trim()) return toast('תן שם לפני השמירה');
  if (!d.items.length) return toast('הוסף לפחות תרגיל אחד');
  d.name = d.name.trim();
  const isRoutine = editorMode() === 'routine';
  if (!isRoutine) {
    const unchecked = d.items.reduce((n, i) => n + i.sets.filter(s => !s.done).length, 0);
    const kept = d.items.map(i => ({ ...i, sets: i.sets.filter(s => s.done) })).filter(i => i.sets.length);
    if (!kept.length) return toast('סמן לפחות סט אחד');
    if (unchecked) {
      const text = `${unchecked === 1 ? 'סט אחד לא סומן ב-✓ ויימחק' : `${unchecked} סטים לא סומנו ב-✓ ויימחקו`}. כדי לשמור, בטל וסמן ב-✓.`;
      return confirmSheet('לשמור בלי הסטים הלא מסומנים?', text, 'שמור בלעדיהם', () => { d.items = kept; saveDraft(); });
    }
    d.items = kept;
  }
  normalizeSupersets(d.items);
  const list = isRoutine ? db.routines : db.workouts;
  const at = list.findIndex(x => x.id === d.id);
  if (at >= 0) list[at] = d; else list.push(d);
  save();
  ui.draft = null;
  toast('נשמר');
  back();
}

function routineFromWorkout(w) {
  db.routines.push({
    id: uid(), name: w.name,
    items: w.items.map(i => ({ ex: i.ex, note: i.note, rest: i.rest, ...(i.ss && { ss: i.ss }), sets: i.sets.map(s => ({ type: s.type, w: s.w, r: s.r, t: s.t })) }))
  });
  save();
  toast('נשמר כתבנית');
  render();
}

// ---------- פרטי אימון וסיכום ----------
function setsTable(item, flags = []) {
  const ex = getExercise(item.ex);
  let n = 0;
  return item.sets.map((s, j) => `<div class="line"><span class="settype t${s.type}">${s.type === 'N' ? ++n : s.type}</span><span class="ltr">${esc(setLabel(s, ex.type))}</span>${flags[j] ? '<span title="שיא חדש">🏆</span>' : ''}</div>`).join('');
}

function detailView(p) {
  const w = db.workouts.find(x => x.id === p.id);
  if (!w) return header('אימון') + empty('האימון לא נמצא', '');
  return header(w.name, `<button class="iconbtn" data-act="workout-menu" data-id="${esc(w.id)}" aria-label="אפשרויות">${icon('dots')}</button>`) + `
    <p class="muted">${fmtDate(w.start)} · <span class="ltr">${new Date(w.start).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}</span></p>
    <div class="stats">
      ${stat('משך', fmtDuration(w.end - w.start))}${stat('נפח', fmtKg(workoutVolume(w)))}${stat('סטים', workoutSets(w))}
    </div>
    ${w.items.map((i, k) => {
      const ex = getExercise(i.ex);
      return `<section class="exercise ${ssClass(i, k, w.items)}">
        ${ssTag(i, w.items)}
        <button class="exname" data-act="open-exercise" data-id="${esc(ex.id)}">${avatar(ex)}<bdi>${esc(ex.name)}</bdi></button>
        ${i.note ? `<p class="muted">${esc(i.note)}</p>` : ''}
        ${setsTable(i, recordFlags(i.ex, i.sets, w.start, w.items.slice(0, k).filter(x => x.ex === i.ex).flatMap(x => x.sets)))}
      </section>`;
    }).join('')}`;
}

function summaryView(p) {
  const w = db.workouts.find(x => x.id === p.id);
  const records = workoutRecords(w);
  const routine = db.routines.some(r => r.name === w.name);
  return `<div class="summary">
    <div class="big-emoji">💪</div>
    <h1>כל הכבוד!</h1>
    <p class="muted">זה אימון מספר ${db.workouts.length} שלך</p>
    <div class="card">
      <h2>${esc(w.name)}</h2>
      <div class="stats">${stat('משך', fmtDuration(w.end - w.start))}${stat('נפח', fmtKg(workoutVolume(w)))}${stat('סטים', workoutSets(w))}</div>
    </div>
    ${records.length ? `<div class="card"><h2>🏆 שיאים חדשים</h2>${records.map(r => `<div class="line"><bdi class="grow">${esc(getExercise(r.ex).name)}</bdi><span class="muted">${r.label}: <span class="ltr">${r.key === 'time' ? fmtClock(r.value) : r.key === 'reps' ? fmtNum(r.value) : fmtNum(r.value) + ' ' + KG}</span></span></div>`).join('')}</div>` : ''}
    ${routine ? '' : `<button class="btn block" data-act="save-as-routine" data-id="${esc(w.id)}">שמור כתבנית</button>`}
    <button class="btn primary block" data-act="back">סגור</button>
  </div>`;
}

// ---------- תרגילים ----------
// הנקודות לגרף הקטן: התוצאה הטובה בכל אחד מ-8 האימונים האחרונים של כל תרגיל
function trendPoints() {
  const map = {};
  for (const w of sortedWorkouts().reverse()) {
    for (const id of new Set(w.items.map(i => i.ex))) {
      const type = getExercise(id).type;
      const best = bestsOf(w.items.filter(i => i.ex === id).flatMap(i => i.sets.filter(s => s.done)), type);
      const v = type === 'wr' ? best.orm : type === 'bw' ? best.reps : best.time;
      if (v > 0) (map[id] ||= []).push(v);
    }
  }
  return map;
}

function spark(values = []) {
  const v = values.slice(-8);
  if (v.length < 2) return '';
  const min = Math.min(...v), range = Math.max(...v) - min;
  const points = v.map((y, i) => `${round(2 + i * 52 / (v.length - 1))},${range ? round(22 - (y - min) / range * 20) : 12}`).join(' ');
  const change = v[v.length - 1] - v[0];
  const [cls, text] = change > 0 ? ['rise', 'במגמת עלייה'] : change < 0 ? ['fall', 'במגמת ירידה'] : ['flat', 'ללא שינוי'];
  return `<svg class="spark ${cls}" viewBox="0 0 56 24" role="img" aria-label="${text}"><polyline points="${points}"/></svg>`;
}

function exerciseRows(query, muscle, act, selected = []) {
  const q = query.trim().toLowerCase();
  const list = allExercises()
    .filter(e => (!muscle || e.muscle === muscle) &&
      (!q || e.name.toLowerCase().includes(q) || e.alias?.includes(q) || MUSCLES[e.muscle]?.includes(q)))
    .sort((a, b) => a.name.localeCompare(b.name));
  if (!list.length) {
    return empty('לא נמצא תרגיל', 'נסה חיפוש אחר, או צור תרגיל חדש.') +
      (act === 'open-exercise' && (q || muscle) ? '<button class="btn block" data-act="clear-filters">נקה חיפוש וסינון</button>' : '');
  }
  const trends = trendPoints();
  return list.map(e => `<button class="pick ${selected.includes(e.id) ? 'on' : ''}" data-act="${act}" data-id="${esc(e.id)}">
    ${avatar(e)}<span class="grow"><bdi>${esc(e.name)}</bdi><small>${MUSCLES[e.muscle] || ''} · ${EQUIPMENT[e.equipment] || ''}</small></span>
    ${spark(trends[e.id])}
    ${selected.includes(e.id) ? icon('check') : ''}</button>`).join('');
}

const muscleChips = (current, act) => `<div class="chips">
  <button class="chip ${current ? '' : 'on'}" data-act="${act}" data-m="">הכל</button>
  ${Object.entries(MUSCLES).map(([k, v]) => `<button class="chip ${current === k ? 'on' : ''}" data-act="${act}" data-m="${k}">${v}</button>`).join('')}
</div>`;


// מצב החיפוש: בלשונית נשמר ב-ui.exRoot, ובמסך שנפתח מעל – בדף עצמו
const exState = () => (page()?.name === 'exercises' ? page() : ui.exRoot);

function exercisesView(p) {
  p.q ??= ''; p.muscle ??= '';
  const root = p === ui.exRoot;
  return header('תרגילים', '<button class="btn" data-act="create-exercise">תרגיל חדש</button>', !root) + `
    <input class="search" type="search" data-search="page" value="${esc(p.q)}" placeholder="חיפוש תרגיל..." aria-label="חיפוש תרגיל">
    ${muscleChips(p.muscle, 'page-muscle')}
    <div id="exResults">${exerciseRows(p.q, p.muscle, 'open-exercise')}</div>`;
}

const EX_METRICS = {
  wr: [['weight', 'משקל מרבי'], ['orm', '1RM משוער'], ['setVolume', 'נפח סט'], ['volume', 'נפח אימון']],
  bw: [['reps', 'חזרות מרביות']],
  time: [['time', 'זמן מרבי']]
};

function exerciseView(p) {
  const ex = getExercise(p.id);
  const hist = exerciseHistory(ex.id);
  const metrics = EX_METRICS[ex.type];
  const metric = metrics.some(m => m[0] === ui.exMetric) ? ui.exMetric : metrics[0][0];
  const all = bestsOf(hist.flatMap(h => h.sets), ex.type);
  const format = v => (metric === 'time' ? fmtClock(v) : metric === 'reps' ? fmtNum(v) : fmtKg(v));
  const points = [...hist].reverse()
    .map(h => ({ label: fmtShort(h.workout.start), value: round(bestsOf(h.sets, ex.type)[metric]) }));
  // נפח אימון הוא הסכום, שאר המדדים הם המקסימום
  const records = metrics.map(([k, label]) => {
    const v = k === 'volume' ? Math.max(0, ...hist.map(h => bestsOf(h.sets, ex.type).volume)) : all[k];
    return `<div class="line"><span class="grow">${label}</span><b class="ltr">${k === 'time' ? fmtClock(v) : k === 'reps' ? fmtNum(v) : fmtNum(v) + ' ' + KG}</b></div>`;
  }).join('');

  const custom = db.custom.some(c => c.id === ex.id);
  return header(ex.name, custom ? `<button class="btn danger" data-act="delete-exercise" data-id="${esc(ex.id)}">מחק</button>` : '') + `
    <p class="muted">${MUSCLES[ex.muscle] || ''} · ${EQUIPMENT[ex.equipment] || ''}</p>
    ${exerciseFigure(ex) ? `<div class="demo">${exerciseFigure(ex, { animate: true, label: 'הדגמת התנועה' })}</div>` : ''}
    ${hist.length ? `
      <div class="card">
        <div class="chips">${metrics.map(([k, l]) => `<button class="chip ${k === metric ? 'on' : ''}" data-act="ex-metric" data-m="${k}">${l}</button>`).join('')}</div>
        ${lineChart(points.slice(-20), format)}
      </div>
      <div class="card"><h2>🏆 שיאים אישיים</h2>${records}</div>
      <div class="section"><h3>היסטוריה</h3></div>
      ${hist.map(h => `<article class="card tappable" data-act="open-workout" data-id="${esc(h.workout.id)}">
        <h2>${esc(h.workout.name)}</h2><small>${fmtDate(h.workout.start)}</small>${setsTable({ ex: ex.id, sets: h.sets })}</article>`).join('')}
    ` : empty('אין עדיין נתונים', 'אחרי אימון עם התרגיל יופיעו כאן גרפים ושיאים.')}`;
}

// ---------- גרפים ----------
const CHART = { w: 340, h: 170, l: 8, r: 44, t: 12, b: 22 };

function niceMax(v) {
  if (v <= 0) return 1;
  const step = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map(m => m * step).find(m => m >= v);
}

function chartFrame(max, marks, points, format) {
  const { w, h, l, r, t, b } = CHART;
  const grid = [0, 0.5, 1].map(f => {
    const y = h - b - f * (h - t - b);
    const v = max * f;
    const text = v >= 10000 ? fmtNum(v / 1000) + 'k' : fmtNum(v);
    return `<line class="grid" x1="${l}" x2="${w - r}" y1="${y}" y2="${y}"/><text x="${w - r + 6}" y="${y + 4}">${text}</text>`;
  }).join('');
  const slot = (w - l - r) / points.length;
  const every = Math.ceil(points.length / 6);
  const labels = points.map((p, i) => (points.length - 1 - i) % every ? '' :
    `<text text-anchor="middle" x="${l + slot * (i + 0.5)}" y="${h - 6}">${p.label}</text>`).join('');
  const hits = points.map((p, i) => `<rect class="hit" x="${l + slot * i}" y="0" width="${slot}" height="${h - b}"
    data-tip="${esc(p.label + ' · ' + format(p.value))}"><title>${esc(p.label + ': ' + format(p.value))}</title></rect>`).join('');
  const last = points[points.length - 1];
  return `<div class="chart"><div class="readout">${esc(last.label + ' · ' + format(last.value))}</div>
    <svg viewBox="0 0 ${w} ${h}" role="img" aria-label="גרף התקדמות">${grid}${marks}${labels}${hits}</svg></div>`;
}

function lineChart(points, format) {
  const { w, h, l, r, t, b } = CHART;
  const max = niceMax(Math.max(...points.map(p => p.value)));
  const slot = (w - l - r) / points.length;
  const xy = points.map((p, i) => [l + slot * (i + 0.5), h - b - p.value / max * (h - t - b)]);
  // מילוי שקוף עדין מתחת לקו
  const area = `M${xy[0][0]} ${h - b}` + xy.map(([x, y]) => `L${x} ${y}`).join('') + `L${xy[xy.length - 1][0]} ${h - b}z`;
  const marks = `<path class="area" d="${area}"/><polyline class="series" points="${xy.map(p => p.join(',')).join(' ')}"/>` +
    xy.map(([x, y]) => `<circle class="dot" cx="${x}" cy="${y}" r="4"/>`).join('');
  return chartFrame(max, marks, points, format);
}

// ---------- היסטוריה ----------
function historyView() {
  const list = sortedWorkouts();
  let html = header('היסטוריה', '', false) + calendarCard();
  if (!list.length) return html + empty('אין אימונים עדיין', 'אימונים שתסיים יופיעו כאן לפי תאריך.');
  let month = '';
  for (const w of list) {
    const m = new Date(w.start).toLocaleDateString('he-IL', { month: 'long', year: 'numeric' });
    if (m !== month) {
      const count = list.filter(x => new Date(x.start).toLocaleDateString('he-IL', { month: 'long', year: 'numeric' }) === m).length;
      html += `<div class="section"><h3>${m}</h3><small>${plural(count, 'אימון אחד', 'אימונים')}</small></div>`;
      month = m;
    }
    html += workoutCard(w);
  }
  return html;
}

// ---------- התקדמות ----------
const PERIODS = { '1m': ['חודש', 30], '3m': ['3 חודשים', 91], '1y': ['שנה', 365], all: ['הכל', Infinity] };

// נקודות לגרף נפח/סטים לפי התקופה: שבועות לתקופה קצרה, חודשים לארוכה
function periodBuckets(period) {
  const monthLabel = s => new Date(s).toLocaleDateString('he-IL', { month: 'short' });
  if (period === '1m' || period === '3m') {
    const n = period === '1m' ? 5 : 13;
    const both = weeklyStats(n * 2);
    return { now: both.slice(n), before: both.slice(0, n), label: s => fmtShort(s) };
  }
  if (period === '1y') {
    const both = monthlyStats(24);
    return { now: both.slice(12), before: both.slice(0, 12), label: monthLabel };
  }
  const first = Math.min(...db.workouts.map(w => w.start));
  const d = new Date(first), today = new Date();
  const months = Math.min(60, Math.max(2, (today.getFullYear() - d.getFullYear()) * 12 + today.getMonth() - d.getMonth() + 1));
  return { now: monthlyStats(months), before: null, label: s => new Date(s).toLocaleDateString('he-IL', { month: 'short', year: '2-digit' }) };
}

function changeText(now, before) {
  if (!before) return '';
  const pct = Math.round((now - before) / before * 100);
  return ` · <span class="${pct >= 0 ? 'up' : 'down'}"><span class="ltr">${pct >= 0 ? '+' : ''}${pct}%</span> לעומת התקופה הקודמת</span>`;
}

function progressView() {
  const metric = ui.progMetric, period = ui.progPeriod;
  const seg = (k, l) => `<button role="tab" aria-selected="${metric === k}" class="${metric === k ? 'on' : ''}" data-act="prog-metric" data-v="${k}">${l}</button>`;
  let html = header('התקדמות', '', false) + `
    <div class="stats card">
      ${stat('אימונים', db.workouts.length)}
      ${stat('רצף שבועות', '🔥 ' + weekStreak())}
      ${stat('נפח כולל', fmtKg(db.workouts.reduce((s, w) => s + workoutVolume(w), 0)))}
    </div>
    <div class="seg" role="tablist">${seg('volume', 'נפח')}${seg('strength', 'כוח')}${seg('sets', 'סטים')}</div>
    <div class="chips">${Object.entries(PERIODS).map(([k, [l]]) =>
      `<button class="chip ${k === period ? 'on' : ''}" data-act="prog-period" data-v="${k}">${l}</button>`).join('')}</div>`;

  if (!db.workouts.length) return html + empty('אין עדיין נתונים', 'אחרי האימון הראשון יופיעו כאן גרפים.');

  if (metric === 'strength') {
    const tracked = trackedExercises();
    if (!tracked.length) return html + empty('אין תרגילי משקל', 'גרף הכוח מופיע אחרי שמתעדים תרגיל עם משקל וחזרות.');
    const exId = tracked.includes(ui.progEx) ? ui.progEx : tracked[0];
    const from = Date.now() - PERIODS[period][1] * 86400000;
    const hist = exerciseHistory(exId).filter(h => h.workout.start >= from).reverse();
    const points = hist.map(h => ({ label: fmtShort(h.workout.start), value: round(bestsOf(h.sets, 'wr').orm) })).filter(p => p.value);
    html += `<div class="card">
      <label>תרגיל<select class="search" data-prog-ex aria-label="תרגיל לגרף הכוח">${tracked.map(id =>
        `<option value="${esc(id)}" ${id === exId ? 'selected' : ''}>${esc(getExercise(id).name)}</option>`).join('')}</select></label>`;
    if (!points.length) return html + '<p class="muted" style="margin-top:12px">אין אימונים עם התרגיל הזה בתקופה שנבחרה.</p></div>';
    const firstV = points[0].value, lastV = points[points.length - 1].value;
    html += `<div class="row" style="margin-top:12px"><div class="grow"><small>1RM משוער</small>
        <h1 class="num">${fmtKg(lastV)}</h1></div>
        ${points.length > 1 ? `<small class="${lastV >= firstV ? 'up' : 'down'}"><span class="ltr">${lastV >= firstV ? '+' : ''}${fmtNum(lastV - firstV)} ${KG}</span> בתקופה</small>` : ''}</div>
      ${lineChart(points.slice(-30), v => fmtKg(v))}
      <small>הערכה לפי הסט הטוב ביותר בכל אימון.</small></div>`;
  } else {
    const { now, before, label } = periodBuckets(period);
    const sum = list => list.reduce((s, x) => s + x[metric], 0);
    const total = sum(now), prev = before ? sum(before) : 0;
    const format = metric === 'volume' ? v => fmtKg(v) : v => plural(v, 'סט אחד', 'סטים');
    html += `<div class="card">
      <small>${metric === 'volume' ? 'נפח כולל' : 'סטים'} · ${PERIODS[period][0]}</small>
      <h1 class="num">${format(total)}</h1>
      <small>${plural(now.reduce((s, x) => s + x.workouts, 0), 'אימון אחד', 'אימונים')}${prev ? changeText(total, prev) : ''}</small>
      ${total ? lineChart(now.map(b => ({ label: label(b.start), value: Math.round(b[metric]) })), format)
        : '<p class="muted" style="margin-top:12px">אין אימונים בתקופה שנבחרה.</p>'}
    </div>`;
  }

  const muscles = muscleSets(PERIODS[period][1]);
  const top = muscles[0]?.[1] || 1;
  html += `<div class="card"><h2>סטים לפי שריר · ${PERIODS[period][0]}</h2>
    ${muscles.length ? muscles.map(([m, n]) => `<div class="muscle"><span>${MUSCLES[m] || m}</span><div><i style="width:${n / top * 100}%"></i></div><b class="num">${n}</b></div>`).join('')
      : '<p class="muted">אין נתונים בתקופה שנבחרה.</p>'}</div>`;
  return html;
}

function calendarCard() {
  const y = ui.calendar.getFullYear(), m = ui.calendar.getMonth();
  const days = new Date(y, m + 1, 0).getDate();
  const offset = new Date(y, m, 1).getDay();
  const trained = new Set(db.workouts.map(w => new Date(w.start).toDateString()));
  const today = new Date().toDateString();
  let cells = 'אבגדהוש'.split('').map(d => `<small>${d}</small>`).join('') + '<span></span>'.repeat(offset);
  for (let d = 1; d <= days; d++) {
    const key = new Date(y, m, d).toDateString();
    cells += trained.has(key)
      ? `<button class="day on" data-act="open-day" data-day="${key}">${d}</button>`
      : `<span class="day ${key === today ? 'today' : ''}">${d}</span>`;
  }
  return `<div class="card"><div class="row">
      <button class="iconbtn" data-act="month" data-d="-1" aria-label="חודש קודם">${icon('back')}</button>
      <h2 class="grow center">${ui.calendar.toLocaleDateString('he-IL', { month: 'long', year: 'numeric' })}</h2>
      <button class="iconbtn flip" data-act="month" data-d="1" aria-label="חודש הבא">${icon('back')}</button>
    </div><div class="calendar">${cells}</div></div>`;
}


// ---------- הגדרות וגיבוי ----------
const REST_OPTIONS = [0, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300];

const restText = v => (v ? fmtClock(v) : 'כבוי');
const restIndex = () => Math.max(0, REST_OPTIONS.indexOf(db.settings.rest));
const toggle = (key, label) => `<div class="setting"><h2 class="grow">${label}</h2>
  <button class="switch" role="switch" aria-checked="${!!db.settings[key]}" aria-label="${label}" data-act="switch" data-key="${key}"><i></i></button></div>`;

function settingsView() {
  const s = db.settings;
  const seg = (key, options) => `<div class="seg">${options.map(([v, l]) =>
    `<button class="${s[key] === v ? 'on' : ''}" data-act="setting" data-key="${key}" data-v="${v}">${l}</button>`).join('')}</div>`;
  return header('הגדרות') + `
    <div class="card"><h2>מראה</h2>${seg('theme', [['system', 'לפי המכשיר'], ['dark', 'כהה'], ['light', 'בהיר']])}</div>
    <div class="card"><div class="setting"><h2 class="grow">זמן מנוחה ברירת מחדל</h2><b id="restValue" class="ltr">${restText(s.rest)}</b></div>
      <input class="slider" type="range" min="0" max="${REST_OPTIONS.length - 1}" step="1" value="${restIndex()}" style="--p:${restIndex() / (REST_OPTIONS.length - 1) * 100}%" data-rest-slider aria-label="זמן מנוחה ברירת מחדל"></div>
    <div class="card">${toggle('awake', 'מסך דולק בזמן אימון')}
      ${toggle('sound', 'צליל בסוף מנוחה')}<small>כשמחוברים למסך חדר הכושר, הצליל יוצא מהמסך ולא מהטלפון.</small>
      ${toggle('vibrate', 'רטט בסוף מנוחה')}<small>רטט לא נתמך באייפון.</small></div>
    <div class="card"><h2>גיבוי</h2>
      <p class="muted">הנתונים נשמרים רק במכשיר הזה. פעם בשבוע נשמר בו עותק אוטומטי, ותופיע תזכורת לשמור קובץ מחוץ לאפליקציה (למשל ב"קבצים"). הקובץ מאפשר גם לעבור לטלפון אחר.</p>
      <button class="btn block" data-act="export">שמירת קובץ גיבוי</button>
      <button class="btn block" data-act="import">שחזור מקובץ</button>
      ${autoRows()}
    </div>
    <img class="logo big" src="icons/icon-192.png" alt="Pump">
    <p class="muted credit"><a href="https://repdb.co" target="_blank" rel="noopener" dir="ltr">Exercise data by RepDB (repdb.co)</a></p>`;
}

// בטלפון נפתח חלון השיתוף ("שמירה בקבצים"), ובמחשב הקובץ יורד
async function exportBackup() {
  const name = `pump-backup-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([JSON.stringify(db, null, 2)], name, { type: 'application/json' });
  let shared = false;
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); shared = true; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  if (!shared) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  db.settings.lastExport = Date.now();
  save();
  render();
}

// ---------- גיבוי שבועי ----------
// פעם בשבוע נשמר לבד עותק בתוך המכשיר (שניים אחרונים). הוא מגן מפני טעות או נתונים פגומים,
// אבל לא ממחיקת האפליקציה, ולכן מזכירים גם לשמור קובץ.
const AUTO_KEY = 'pump.auto';
const WEEK = 7 * 86400000;

function autoCopies() {
  try { return JSON.parse(localStorage.getItem(AUTO_KEY) || '[]'); } catch (_) { return []; }
}
function autoBackup() {
  if (!db.workouts.length && !db.routines.length) return;
  const copies = autoCopies();
  if (copies[0] && Date.now() - copies[0].at < WEEK) return;
  try { localStorage.setItem(AUTO_KEY, JSON.stringify([{ at: Date.now(), data: db }, ...copies].slice(0, 2))); } catch (_) {}
}
const backupDue = () => db.workouts.length > 0 &&
  Date.now() - (db.settings.lastExport || Math.min(...db.workouts.map(w => w.start))) > WEEK;

const autoRows = () => autoCopies().map((c, i) =>
  `<button class="btn block" data-act="restore-auto" data-n="${i}">שחזור מהעותק האוטומטי מ-${fmtShort(c.at)}</button>`).join('');

$('#importFile').addEventListener('change', async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const data = normalizeDb(JSON.parse(await file.text()));
    confirmSheet('לשחזר מגיבוי?', `הגיבוי מכיל ${plural(data.workouts.length, 'אימון אחד', 'אימונים')}. הוא יחליף את כל הנתונים במכשיר.`, 'שחזר', () => {
      db = data;
      save();
      applyTheme();
      render();
      toast('הנתונים שוחזרו');
    });
  } catch (_) {
    toast('זה לא קובץ גיבוי תקין');
  }
});

// "לפי המכשיר" עוקב אחרי מצב כהה/בהיר של הטלפון גם כשהוא משתנה
const lightQuery = matchMedia('(prefers-color-scheme: light)');
lightQuery.addEventListener?.('change', () => applyTheme());

function applyTheme() {
  const t = db.settings.theme === 'system' ? (lightQuery.matches ? 'light' : 'dark') : db.settings.theme;
  document.documentElement.dataset.theme = t;
  $('meta[name="theme-color"]').content = t === 'light' ? '#F2F2F7' : '#000000';
}

// ---------- חלונות ----------
// בחלון גבוה כמעט אין רקע ללחוץ עליו, לכן יש בו כפתור סגירה
const closeBtn = () => `<button class="iconbtn sheetx" data-act="close-sheet" aria-label="סגור">${icon('close')}</button>`;
function openSheet(sheet) {
  ui.sheet = sheet;
  $('#sheet').innerHTML = `<div class="backdrop" data-act="close-sheet"></div>
    <div class="sheet ${sheet.tall ? 'tall' : ''}" role="dialog" aria-modal="true">${sheet.html}</div>`;
}
function closeSheet() {
  ui.sheet = null;
  $('#sheet').innerHTML = '';
}

function menu(title, options) {
  openSheet({
    options,
    html: `<h2><bdi>${esc(title)}</bdi></h2>` + options.map((o, i) =>
      `<button class="option ${o.danger ? 'danger' : ''} ${o.on ? 'on' : ''}" data-act="option" data-n="${i}">${o.label}</button>`).join('')
  });
}

function confirmSheet(title, text, okLabel, onOk, danger = true) {
  openSheet({
    options: [{ run: onOk }],
    html: `<h2>${esc(title)}</h2><p class="muted">${esc(text)}</p>
      <button class="btn block ${danger ? 'danger' : 'primary'}" data-act="option" data-n="0">${esc(okLabel)}</button>
      <button class="btn block" data-act="close-sheet">ביטול</button>`
  });
}

function exercisePicker(onPick, multi = true) {
  const sheet = { tall: true, picker: true, q: '', muscle: '', selected: [], onPick, multi };
  sheet.html = `<div class="row"><h2 class="grow">${multi ? 'הוספת תרגילים' : 'החלפת תרגיל'}</h2>
      <button class="btn" data-act="create-exercise">תרגיל חדש</button>${closeBtn()}</div>
    <input class="search" data-search="picker" placeholder="חיפוש תרגיל..." aria-label="חיפוש תרגיל">
    <div id="pickerChips">${muscleChips('', 'picker-muscle')}</div>
    <div id="pickerResults" class="scroll">${exerciseRows('', '', 'pick-exercise')}</div>
    <div id="pickerFoot"></div>`;
  openSheet(sheet);
}

function refreshPicker() {
  const s = ui.sheet;
  $('#pickerChips').innerHTML = muscleChips(s.muscle, 'picker-muscle');
  $('#pickerResults').innerHTML = exerciseRows(s.q, s.muscle, 'pick-exercise', s.selected);
  $('#pickerFoot').innerHTML = s.selected.length
    ? `<button class="btn primary block" data-act="picker-done">${s.selected.length === 1 ? 'הוסף תרגיל' : `הוסף ${s.selected.length} תרגילים`}</button>` : '';
}

function createExerciseSheet() {
  const returnTo = ui.sheet?.picker ? ui.sheet : null;
  const options = obj => Object.entries(obj).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
  openSheet({
    returnTo,
    html: `<h2>תרגיל חדש</h2>
      <label>שם<input id="newName" class="search" maxlength="80"></label>
      <label>שריר<select id="newMuscle" class="search">${options(MUSCLES)}</select></label>
      <label>ציוד<select id="newEquipment" class="search">${options(EQUIPMENT)}</select></label>
      <label>סוג<select id="newType" class="search">${options(EX_TYPES)}</select></label>
      <button class="btn primary block" data-act="save-exercise">שמור</button>`
  });
}

function saveExercise() {
  const name = $('#newName').value.trim();
  if (!name) return toast('הזן שם לתרגיל');
  const ex = { id: 'c-' + uid(), name, muscle: $('#newMuscle').value, equipment: $('#newEquipment').value, type: $('#newType').value };
  db.custom.push(ex);
  save();
  const picker = ui.sheet.returnTo;
  closeSheet();
  if (picker) {
    if (picker.multi) {
      exercisePicker(picker.onPick, true);
      ui.sheet.selected = [...picker.selected, ex.id];
      refreshPicker();
    } else picker.onPick([ex.id]);
  } else render();
}

// ---------- סופרסטים ----------
const groupEnd = (items, id) => items.reduce((last, x, k) => (x.ss === id ? k : last), -1);

function supersetPicker(i, others) {
  const items = editorData().items;
  menu('סופרסט עם...', others.map(({ x }) => ({
    label: `<bdi>${esc(getExercise(x.ex).name)}</bdi>`,
    run: () => {
      const me = items[i], id = me.ss || uid();
      me.ss = id;
      // התרגיל שנבחר עובר לשבת מיד אחרי הקבוצה
      items.splice(items.indexOf(x), 1);
      x.ss = id;
      items.splice(groupEnd(items, id) + 1, 0, x);
      normalizeSupersets(items);
      persistEditor();
      render();
    }
  })));
}

function leaveSuperset(items, i) {
  const me = items[i], id = me.ss;
  delete me.ss;
  items.splice(i, 1);
  items.splice(groupEnd(items, id) + 1, 0, me);
  normalizeSupersets(items);
  persistEditor();
  render();
}

function exerciseInUse(id) {
  return [...db.workouts, ...db.routines, ...(db.active ? [db.active] : [])].some(w => w.items.some(i => i.ex === id));
}

// ---------- הודעות, טיימר וצליל ----------
let toastTimer;
function toast(text) {
  const el = $('#toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

// end = מתי נגמר (שעון אמיתי). paused = כמה נשאר כשהטיימר מושהה. from = התרגיל שהסט שלו סומן
const rest = { end: 0, total: 0, paused: 0, from: 0 };
const REST_KEY = 'pump.rest';
let audio;

const restOn = () => !!(rest.end || rest.paused);
const restLeft = () => (rest.paused || Math.max(0, rest.end - Date.now())) / 1000;
function saveRest() {
  try { localStorage.setItem(REST_KEY, JSON.stringify(rest)); } catch (_) {}
  saveListeners.forEach(f => f());
}
// אחרי טעינה מחדש ממשיכים את המנוחה מאיפה שהייתה
try {
  const saved = JSON.parse(localStorage.getItem(REST_KEY) || 'null');
  if (saved && db.active && (saved.paused || saved.end > Date.now())) Object.assign(rest, saved);
} catch (_) {}

function startRest(sec, from = 0) {
  Object.assign(rest, { total: sec, end: Date.now() + sec * 1000, paused: 0, from });
  // דפדפנים מאפשרים צליל רק אחרי פעולה של המשתמש, לכן מאתחלים כאן
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume();
  } catch (_) {}
  saveRest();
  renderDock();
}
function stopRest() {
  rest.end = 0;
  rest.paused = 0;
  saveRest();
  if (ui.sheet?.rest) closeSheet();
  renderDock();
}
function pauseRest() {
  if (rest.paused) { rest.end = Date.now() + rest.paused; rest.paused = 0; }
  else if (rest.end) { rest.paused = Math.max(1000, rest.end - Date.now()); rest.end = 0; }
  saveRest();
  renderDock();
  if (ui.sheet?.rest) openRestSheet();
}
function addRest(sec) {
  const left = restLeft() + sec;
  if (left <= 0) return stopRest();
  if (rest.paused) rest.paused = left * 1000; else rest.end = Date.now() + left * 1000;
  rest.total = Math.max(rest.total, left);
  saveRest();
  tick();
}

// הסט הבא אחרי המנוחה. בסופרסט – חוזרים לתרגיל הראשון בקבוצה שעוד לא סיים את הסבב
function nextUp() {
  const items = db.active?.items || [];
  if (!items.length) return null;
  const from = Math.min(rest.from || 0, items.length - 1);
  const undone = it => it.sets.findIndex(s => !s.done);
  const start = items[from];
  if (start.ss) {
    let best = null;
    items.forEach((x, k) => {
      const j = x.ss === start.ss ? undone(x) : -1;
      if (j >= 0 && (!best || j < best.j)) best = { i: k, j };
    });
    if (best) return best;
  } else if (undone(start) >= 0) return { i: from, j: undone(start) };
  for (let n = 1; n <= items.length; n++) {
    const k = (from + n) % items.length, j = undone(items[k]);
    if (j >= 0) return { i: k, j };
  }
  return null;
}

const ring = (r, cls = '') => {
  const c = 2 * Math.PI * r, size = r * 2 + 8;
  return `<svg class="ring ${cls}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
    <circle class="track" cx="${size / 2}" cy="${size / 2}" r="${r}"/>
    <circle class="fill" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-dasharray="${c}" data-c="${c}"/></svg>`;
};

function openRestSheet() {
  const next = nextUp();
  let nextHtml = '';
  if (next) {
    const item = db.active.items[next.i], set = item.sets[next.j], ex = getExercise(item.ex);
    const hint = ['w', 'r', 't'].reduce((o, c) => ({ ...o, [c]: set[c] || previousSets(item.ex, Infinity, next.i)[next.j]?.[c] || set.target?.[c] || '' }), {});
    const values = num(hint.r) || num(hint.t) ? setLabel(hint, ex.type) : '';
    nextHtml = `<div class="nextup">${avatar(ex)}<div><small>הבא בתור</small><b><bdi>${esc(ex.name)}</bdi></b>
      <small>סט ${next.j + 1} מתוך ${item.sets.length}${values ? ` ·<span class="ltr">${esc(values)}</span>` : ''}</small></div></div>`;
  }
  openSheet({
    rest: true,
    html: `<div class="restsheet" role="timer" aria-label="טיימר מנוחה">
      <h2>מנוחה</h2>
      <div class="ringbig">${ring(100)}<div><strong id="restBig" class="ltr"></strong><small>${rest.paused ? 'מושהה' : 'במנוחה...'}</small></div></div>
      <div class="grid3">
        <button class="btn" data-act="rest-add" data-sec="15"><span class="ltr">+15</span> שנ'</button>
        <button class="btn" data-act="rest-add" data-sec="30"><span class="ltr">+30</span> שנ'</button>
        <button class="btn" data-act="rest-add" data-sec="60"><span class="ltr">+60</span> שנ'</button>
      </div>
      <button class="btn block ${rest.paused ? 'primary' : ''}" data-act="rest-pause">${rest.paused ? 'המשך' : 'השהה'}</button>
      ${nextHtml}
      <button class="btn block ghost" data-act="rest-skip">דלג על המנוחה</button>
    </div>`
  });
  tick();
}

function restDone() {
  stopRest();
  toast('המנוחה נגמרה – לסט הבא!');
  if (db.settings.vibrate) navigator.vibrate?.([200, 100, 200]);
  // כשהטלפון מחובר למסך חדר הכושר, הצליל יוצא מהמסך (שמשמיע גם כשיוצאים מהאפליקציה)
  if (db.settings.sound && audio && window.screenLink?.status !== 'on') {
    [0, 0.22, 0.44].forEach(at => {
      const osc = audio.createOscillator(), gain = audio.createGain();
      osc.frequency.value = 880;
      gain.gain.value = 0.2;
      osc.connect(gain).connect(audio.destination);
      osc.start(audio.currentTime + at);
      osc.stop(audio.currentTime + at + 0.14);
    });
  }
}

// מסך דולק בזמן אימון, כדי שצליל המנוחה והחיבור למסך חדר הכושר לא ייעצרו בנעילה אוטומטית.
// הדפדפן משחרר את הנעילה כשיוצאים מהאפליקציה, ולכן בודקים שוב בכל פעימה.
let wakeLock = null, wakeAsking = false;
async function syncWakeLock() {
  const want = !!db.active && db.settings.awake && !document.hidden;
  if (want && (!wakeLock || wakeLock.released) && !wakeAsking && navigator.wakeLock) {
    wakeAsking = true;
    try { wakeLock = await navigator.wakeLock.request('screen'); } catch (_) {}
    wakeAsking = false;
  } else if (!want && wakeLock) {
    wakeLock.release().catch(() => {});
    wakeLock = null;
  }
}

// מבוסס על שעון אמיתי, כך שהטיימר נשאר מדויק גם כשהמסך היה כבוי
function tick() {
  syncWakeLock();
  if (db.active) {
    const elapsed = fmtClock((Date.now() - db.active.start) / 1000);
    if ($('#clock')) $('#clock').textContent = elapsed;
    if ($('#miniClock')) $('#miniClock').textContent = elapsed;
  }
  if (restOn()) {
    const left = restLeft();
    if (!rest.paused && left <= 0) return restDone();
    const text = fmtClock(Math.ceil(left));
    for (const id of ['#restClock', '#restBig']) if ($(id)) $(id).textContent = text;
    document.querySelectorAll('.ring .fill').forEach(c => {
      c.style.strokeDashoffset = c.dataset.c * (1 - Math.min(1, left / (rest.total || 1)));
    });
  }
}
setInterval(tick, 500);

// ---------- פעולות ----------
const actions = {
  tab: el => { ui.tab = el.dataset.tab; render(true); },
  back: () => back(),
  resume: () => { if (page()?.name !== 'active') push('active'); },

  'start-empty': () => startWorkout(null),
  'start-routine': el => startWorkout(db.routines.find(r => r.id === el.dataset.id)),
  'new-routine': () => { ui.draft = { id: uid(), name: '', items: [] }; push('routine'); },
  'routine-menu': el => {
    const r = db.routines.find(x => x.id === el.dataset.id);
    const moveTo = id => () => { if (id) r.folder = id; else delete r.folder; save(); render(); };
    menu(r.name, [
      { label: 'ערוך', run: () => { ui.draft = clone(r); push('routine'); } },
      ...(db.folders.length ? [{ label: 'העבר לתיקייה', run: () => menu('העבר לתיקייה', [
        ...db.folders.map(f => ({ label: `<bdi>${esc(f.name)}</bdi>`, on: r.folder === f.id, run: moveTo(f.id) })),
        { label: 'ללא תיקייה', on: !folderOf(r), run: moveTo(null) }
      ]) }] : []),
      { label: 'שכפל', run: () => { db.routines.push({ ...clone(r), id: uid(), name: r.name + ' (עותק)' }); save(); render(); } },
      { label: 'מחק', danger: true, run: () => confirmSheet('למחוק את התבנית?', r.name, 'מחק', () => { db.routines = db.routines.filter(x => x.id !== r.id); save(); render(); }) }
    ]);
  },

  'toggle-routine': el => {
    const id = el.dataset.id;
    if (ui.openRoutines.has(id)) ui.openRoutines.delete(id); else ui.openRoutines.add(id);
    render();
  },
  'new-folder': () => promptSheet('תיקייה חדשה', '', 'צור', name => { db.folders.push({ id: uid(), name }); }),
  'toggle-folder': el => {
    const f = db.folders.find(x => x.id === el.dataset.id);
    f.closed = !f.closed;
    save();
    render();
  },
  'folder-menu': el => {
    const f = db.folders.find(x => x.id === el.dataset.id), at = db.folders.indexOf(f);
    const move = d => () => { [db.folders[at], db.folders[at + d]] = [db.folders[at + d], f]; save(); render(); };
    menu(f.name, [
      { label: 'תבנית חדשה בתיקייה', run: () => { ui.draft = { id: uid(), name: '', items: [], folder: f.id }; push('routine'); } },
      { label: 'שנה שם', run: () => promptSheet('שנה שם', f.name, 'שמור', name => { f.name = name; }) },
      ...(at > 0 ? [{ label: 'הזז למעלה', run: move(-1) }] : []),
      ...(at < db.folders.length - 1 ? [{ label: 'הזז למטה', run: move(1) }] : []),
      { label: 'מחק תיקייה', danger: true, run: () => confirmSheet('למחוק את התיקייה?', 'התבניות שבתוכה לא יימחקו, הן יעברו ל"ללא תיקייה".', 'מחק', () => {
        db.folders = db.folders.filter(x => x.id !== f.id);
        db.routines.forEach(r => { if (r.folder === f.id) delete r.folder; });
        save();
        render();
      }) }
    ]);
  },
  'prompt-save': () => {
    const name = $('#promptInput').value.trim();
    if (!name) return toast('הזן שם');
    const { onSave } = ui.sheet;
    closeSheet();
    onSave(name);
    save();
    render();
  },

  'active-menu': () => menu('אימון', [
    { label: 'שנה שם', run: () => promptSheet('שם האימון', db.active.name, 'שמור', name => { db.active.name = name; }) },
    { label: 'הוסף תרגיל', run: () => actions['add-exercise']() },
    { label: 'מחק אימון', danger: true, run: () => actions.discard() }
  ]),

  'editor-save': () => (editorMode() === 'active' ? finishWorkout() : saveDraft()),
  discard: () => confirmSheet('למחוק את האימון?', 'כל מה שתיעדת באימון הזה יימחק.', 'מחק', () => {
    db.active = null;
    stopRest();
    save();
    back();
  }),
  'add-exercise': () => exercisePicker(ids => {
    const items = editorData().items;
    items.push(...ids.map((id, k) => newItem(id, items.length + k)));
    persistEditor();
    closeSheet();
    render();
  }),
  'add-set': el => {
    const item = editorData().items[el.dataset.i];
    const last = item.sets[item.sets.length - 1];
    item.sets.push({ ...newSet(last), target: last?.target && { ...last.target } });
    persistEditor();
    render();
  },
  'toggle-set': el => toggleSet(+el.dataset.i, +el.dataset.j),
  'set-menu': el => {
    const item = editorData().items[el.dataset.i], j = +el.dataset.j, set = item.sets[j];
    const type = (code, label) => ({ label, on: set.type === code, run: () => { set.type = code; persistEditor(); render(); } });
    menu('סוג סט', [
      type('N', 'רגיל'), type('W', 'W · חימום (לא נספר בנפח)'), type('D', 'D · דרופ סט'), type('F', 'F · עד כשל'),
      { label: 'מחק סט', danger: true, run: () => { item.sets.splice(j, 1); persistEditor(); render(); } }
    ]);
  },
  'rest-menu': el => {
    const item = editorData().items[el.dataset.i];
    menu('זמן מנוחה', REST_OPTIONS.map(v => ({ label: v ? fmtClock(v) : 'כבוי', on: item.rest === v, run: () => { item.rest = v; persistEditor(); render(); } })));
  },
  'exercise-menu': el => {
    const data = editorData(), i = +el.dataset.i, items = data.items;
    const done = () => { normalizeSupersets(items); persistEditor(); render(); };
    const move = d => () => {
      const me = items[i], next = items[i + d];
      if (me.ss && next.ss === me.ss) {
        // סידור בתוך הסופרסט
        [items[i], items[i + d]] = [next, me];
      } else if (me.ss) {
        // יציאה מקצה הקבוצה החוצה
        delete me.ss;
        [items[i], items[i + d]] = [next, me];
      } else if (next.ss) {
        // תרגיל בודד מדלג על סופרסט שלם ולא נכנס לתוכו
        let k = i + d;
        while (items[k + d]?.ss === next.ss) k += d;
        items.splice(i, 1);
        items.splice(k, 0, me);
      } else {
        [items[i], items[i + d]] = [next, me];
      }
      done();
    };
    const others = items.map((x, k) => ({ x, k })).filter(o => o.k !== i && (!items[i].ss || o.x.ss !== items[i].ss));
    menu(getExercise(items[i].ex).name, [
      ...(others.length ? [{ label: items[i].ss ? 'הוסף תרגיל לסופרסט' : 'צור סופרסט עם...', run: () => supersetPicker(i, others) }] : []),
      ...(items[i].ss ? [{ label: 'הוצא מהסופרסט', run: () => leaveSuperset(items, i) }] : []),
      ...(i > 0 ? [{ label: 'הזז למעלה', run: move(-1) }] : []),
      ...(i < items.length - 1 ? [{ label: 'הזז למטה', run: move(1) }] : []),
      { label: 'החלף תרגיל', run: () => exercisePicker(([id]) => { items[i] = { ...newItem(id, i), ss: items[i].ss }; if (!items[i].ss) delete items[i].ss; persistEditor(); closeSheet(); render(); }, false) },
      { label: 'הסר תרגיל', danger: true, run: () => { items.splice(i, 1); done(); } }
    ]);
  },
  // בזמן עריכה מציגים היסטוריה בחלון, כדי לא לצאת מהמסך
  'open-exercise-info': el => {
    const ex = getExercise(el.dataset.id);
    const hist = exerciseHistory(ex.id).slice(0, 5);
    openSheet({ tall: true, html: `<h2><bdi>${esc(ex.name)}</bdi></h2><div class="scroll">
      ${exerciseFigure(ex) ? `<div class="demo">${exerciseFigure(ex, { animate: true, label: 'הדגמת התנועה' })}</div>` : ''}
      ${hist.map(h => `<div class="card"><small>${fmtDate(h.workout.start)}</small>${setsTable({ ex: ex.id, sets: h.sets })}</div>`).join('') || empty('אין היסטוריה', 'זו הפעם הראשונה בתרגיל הזה.')}
      </div><button class="btn block" data-act="close-sheet">סגור</button>` });
  },

  'rest-add': el => addRest(+el.dataset.sec),
  'rest-skip': () => stopRest(),
  'rest-open': () => openRestSheet(),
  'rest-pause': () => pauseRest(),

  'open-workout': el => push('detail', { id: el.dataset.id }),
  'workout-menu': el => {
    const w = db.workouts.find(x => x.id === el.dataset.id);
    menu(w.name, [
      { label: 'ערוך', run: () => { ui.draft = clone(w); push('edit'); } },
      { label: 'שמור כתבנית', run: () => routineFromWorkout(w) },
      { label: 'בצע שוב', run: () => startWorkout({ name: w.name, items: w.items }) },
      { label: 'מחק', danger: true, run: () => confirmSheet('למחוק את האימון?', 'אי אפשר לבטל את הפעולה.', 'מחק', () => { db.workouts = db.workouts.filter(x => x.id !== w.id); save(); back(); }) }
    ]);
  },
  'save-as-routine': el => { routineFromWorkout(db.workouts.find(w => w.id === el.dataset.id)); el.remove(); },

  'open-exercises': () => push('exercises'),
  'open-exercise': el => { ui.exMetric = null; push('exercise', { id: el.dataset.id }); },
  'page-muscle': el => { exState().muscle = el.dataset.m; render(); },
  'clear-filters': () => { Object.assign(exState(), { q: '', muscle: '' }); render(); },
  'picker-muscle': el => { ui.sheet.muscle = el.dataset.m; refreshPicker(); },
  'pick-exercise': el => {
    const s = ui.sheet, id = el.dataset.id;
    if (!s.multi) return s.onPick([id]);
    s.selected = s.selected.includes(id) ? s.selected.filter(x => x !== id) : [...s.selected, id];
    const scroll = $('#pickerResults').scrollTop;
    refreshPicker();
    $('#pickerResults').scrollTop = scroll;
  },
  'picker-done': () => ui.sheet.onPick(ui.sheet.selected),
  'create-exercise': () => createExerciseSheet(),
  'save-exercise': () => saveExercise(),
  'delete-exercise': el => {
    const id = el.dataset.id;
    if (exerciseInUse(id)) return toast('התרגיל בשימוש באימון או בתבנית');
    confirmSheet('למחוק את התרגיל?', getExercise(id).name, 'מחק', () => { db.custom = db.custom.filter(c => c.id !== id); save(); back(); });
  },

  'ex-metric': el => { ui.exMetric = el.dataset.m; render(); },
  month: el => { ui.calendar = new Date(ui.calendar.getFullYear(), ui.calendar.getMonth() + +el.dataset.d, 1); render(); },
  'open-day': el => {
    const day = sortedWorkouts().filter(w => new Date(w.start).toDateString() === el.dataset.day);
    if (day.length === 1) return push('detail', { id: day[0].id });
    menu('אימונים ביום זה', day.map(w => ({ label: esc(w.name), run: () => push('detail', { id: w.id }) })));
  },

  'open-settings': () => push('settings'),

  // התחלת אימון: ריק, או מאחת התבניות
  'start-menu': () => {
    if (!db.routines.length) return startWorkout(null);
    menu('התחלת אימון', [
      { label: `${icon('plus')} אימון ריק`, run: () => startWorkout(null) },
      ...db.routines.map(r => ({ label: `<bdi>${esc(r.name)}</bdi>`, run: () => startWorkout(r) }))
    ]);
  },
  'prog-metric': el => { ui.progMetric = el.dataset.v; render(); },
  'prog-period': el => { ui.progPeriod = el.dataset.v; render(); },
  // בלי render: כדי שהכפתור של המתג יחליק ולא יוחלף
  switch: el => {
    const on = (db.settings[el.dataset.key] = !db.settings[el.dataset.key]);
    el.setAttribute('aria-checked', on);
    save();
  },
  setting: el => {
    const { key, v } = el.dataset;
    db.settings[key] = key === 'theme' ? v : key === 'rest' ? +v : v === 'true';
    save();
    applyTheme();
    render();
  },
  export: () => exportBackup(),
  'restore-auto': el => {
    const copy = autoCopies()[+el.dataset.n];
    confirmSheet('לחזור לעותק הזה?', `כל מה שתועד אחרי ${fmtDate(copy.at)} יימחק.`, 'שחזר', () => {
      db = normalizeDb(copy.data);
      save();
      applyTheme();
      render();
      toast('הנתונים שוחזרו');
    });
  },
  import: () => $('#importFile').click(),

  'close-sheet': () => closeSheet(),
  option: el => {
    const option = ui.sheet.options[+el.dataset.n];
    closeSheet();
    option.run();
  }
};

document.addEventListener('click', e => {
  const tip = e.target.closest('[data-tip]');
  if (tip) tip.closest('.chart').querySelector('.readout').textContent = tip.dataset.tip;
  const el = e.target.closest('[data-act]');
  if (el) actions[el.dataset.act]?.(el);
  if (storageProblem) { toast(storageProblem); storageProblem = ''; }
});

document.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.search === 'picker') { ui.sheet.q = el.value; return refreshPicker(); }
  if (el.dataset.search === 'page') {
    const s = exState();
    s.q = el.value;
    $('#exResults').innerHTML = exerciseRows(el.value, s.muscle, 'open-exercise');
    return;
  }
  const field = el.dataset.field;
  if (!field) return;
  const data = editorData();
  const { i, j } = el.dataset;
  if (field === 'name') data.name = el.value;
  else if (j === undefined) data.items[i][field] = el.value;
  else {
    const clean = el.value.replace(',', '.').replace(field === 'w' ? /[^\d.]/g : /\D/g, '');
    if (clean !== el.value) el.value = clean;
    data.items[i].sets[j][field] = clean;
    updateLiveStats();
  }
  persistEditor();
});

document.addEventListener('change', e => {
  if (e.target.matches('[data-prog-ex]')) { ui.progEx = e.target.value; render(); }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'promptInput') actions['prompt-save']();
});

document.addEventListener('focusin', e => { if (e.target.classList.contains('cell')) e.target.select(); });

// ---------- גרירת תבניות לשינוי הסדר ----------
// מחזיקים את הידית רגע ואז גוררים. נגיעה קצרה או גלילה שעוברת דרכה לא מזיזות כלום.
// הכרטיס זז רק בתוך הקבוצה שלו (תיקייה, או ללא תיקייה), והסדר נשמר ב-db.routines
(() => {
  const HOLD = 300, SLOP = 8;
  let d = null, wait = null;
  const sib = (c, dir) => {
    const s = dir < 0 ? c.previousElementSibling : c.nextElementSibling;
    return s && s.matches('.card.routine') && s.dataset.group === c.dataset.group ? s : null;
  };
  const center = el => { const b = el.getBoundingClientRect(); return b.top + b.height / 2; };
  function place() {
    const c = d.card;
    c.style.transform = '';
    const mid = d.y - d.grab + c.offsetHeight / 2;
    const next = sib(c, 1), prev = sib(c, -1);
    // מזיזים את השכן ולא את הכרטיס הנגרר, כדי שהאצבע לא תאבד אותו
    if (next && mid > center(next)) c.before(next);
    else if (prev && mid < center(prev)) c.after(prev);
    // הכרטיס נשאר מתחת לאצבע גם אחרי שהחליף מקום
    c.style.transform = `translateY(${d.y - d.grab - c.getBoundingClientRect().top}px)`;
  }
  function tick() {
    if (!d) return;
    const edge = 90, dock = $('#dock').offsetHeight || 0;
    let v = 0;
    if (d.y < edge) v = -Math.ceil((edge - d.y) / 6);
    else if (d.y > innerHeight - dock - edge) v = Math.ceil((d.y - (innerHeight - dock - edge)) / 6);
    if (v) { window.scrollBy(0, v); place(); }
    d.raf = requestAnimationFrame(tick);
  }
  function end(e) {
    if (wait && e.pointerId === wait.id) { clearTimeout(wait.timer); wait = null; }
    if (!d || e.pointerId !== d.id) return;
    const { card, before } = d;
    cancelAnimationFrame(d.raf);
    d = null;
    document.body.classList.remove('reordering');
    card.classList.remove('dragging');
    card.style.transform = '';
    const group = card.dataset.group;
    const ids = [...document.querySelectorAll('.card.routine')].filter(c => c.dataset.group === group).map(c => c.dataset.rid);
    if (ids.join() === before) return;
    // התבניות של הקבוצה נשארות באותם מקומות ברשימה הכללית, רק בסדר החדש
    const slots = [];
    db.routines.forEach((r, i) => { if (ids.includes(r.id)) slots.push(i); });
    const byId = Object.fromEntries(db.routines.map(r => [r.id, r]));
    slots.forEach((at, k) => { db.routines[at] = byId[ids[k]]; });
    save();
    render();
  }
  function start(grip, card, id, y) {
    try { grip.setPointerCapture(id); } catch (_) {}
    const group = card.dataset.group;
    d = { id, card, y, grab: y - card.getBoundingClientRect().top,
      before: [...document.querySelectorAll('.card.routine')].filter(c => c.dataset.group === group).map(c => c.dataset.rid).join() };
    card.classList.add('dragging');
    document.body.classList.add('reordering');
    navigator.vibrate?.(12);
    d.raf = requestAnimationFrame(tick);
  }
  document.addEventListener('pointerdown', e => {
    const grip = e.target.closest('[data-drag]');
    if (!grip || d || wait || e.button > 0) return;
    const card = grip.closest('.card.routine');
    if (!card) return;
    const id = e.pointerId, y = e.clientY;
    // עכבר מתחיל מיד, אצבע רק אחרי החזקה
    if (e.pointerType === 'mouse') { e.preventDefault(); return start(grip, card, id, y); }
    wait = { id, y, timer: setTimeout(() => { const w = wait; wait = null; if (w && card.isConnected) start(grip, card, id, w.y); }, HOLD) };
  });
  document.addEventListener('pointermove', e => {
    // האצבע זזה לפני שההחזקה הושלמה: זו גלילה, לא גרירה
    if (wait && e.pointerId === wait.id) {
      if (Math.abs(e.clientY - wait.y) > SLOP) { clearTimeout(wait.timer); wait = null; }
    }
    if (!d || e.pointerId !== d.id) return;
    e.preventDefault();
    d.y = e.clientY;
    place();
  }, { passive: false });
  // בזמן גרירה הדף לא נגלל מתחת לאצבע
  document.addEventListener('touchmove', e => { if (d && e.cancelable) e.preventDefault(); }, { passive: false });
  document.addEventListener('pointerup', end);
  document.addEventListener('pointercancel', end);
})();

// ---------- הפעלה ----------
autoBackup();
document.addEventListener('visibilitychange', () => { if (!document.hidden) autoBackup(); });
applyTheme();
history.replaceState({ depth: 0 }, '');
render(true);
if (storageProblem) toast(storageProblem);

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
// מבקשים מהדפדפן לא למחוק את הנתונים כשחסר מקום
navigator.storage?.persist?.().catch(() => {});

// סליידר זמן המנוחה: התצוגה מתעדכנת תוך כדי גרירה
document.addEventListener('input', e => {
  const el = e.target;
  if (!el.matches?.('[data-rest-slider]')) return;
  db.settings.rest = REST_OPTIONS[+el.value];
  el.style.setProperty('--p', (el.value / el.max * 100) + '%');
  $('#restValue').textContent = restText(db.settings.rest);
  save();
});
