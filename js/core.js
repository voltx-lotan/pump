// שכבת הנתונים: שמירה, חישובים וסטטיסטיקות. אין כאן קוד תצוגה.
const STORE_KEY = 'pump.v1';

const emptyDb = () => ({
  version: 1,
  settings: { theme: 'dark', look: 2, rest: 90, sound: true, vibrate: true, awake: true },
  custom: [],
  folders: [],        // תיקיות לתבניות: { id, name, closed }
  routines: [],
  workouts: [],
  active: null
});

let storageProblem = '';

function loadDb() {
  let raw = null;
  try {
    // השם הישן: כדי שמי שהתקין לפני שינוי השם לא יאבד את האימונים
    raw = localStorage.getItem(STORE_KEY) || localStorage.getItem('voltx.v1');
    if (!raw) return emptyDb();
    return normalizeDb(JSON.parse(raw));
  } catch (e) {
    // לא דורסים נתונים פגומים: שומרים עותק בצד
    try { if (raw) localStorage.setItem(STORE_KEY + '.corrupt', raw); } catch (_) {}
    storageProblem = 'לא ניתן לקרוא את הנתונים השמורים';
    return emptyDb();
  }
}

function normalizeDb(data) {
  const base = emptyDb();
  if (!data || typeof data !== 'object' || !Array.isArray(data.workouts)) throw new Error('bad data');
  const list = v => (Array.isArray(v) ? v : []);
  const validItems = w => w && Array.isArray(w.items) && w.items.every(i => i && Array.isArray(i.sets));
  return {
    version: 1,
    settings: { ...base.settings, ...(data.settings || {}), ...((data.settings || {}).look ? {} : { theme: 'dark' }) },
    custom: list(data.custom),
    folders: list(data.folders).filter(f => f && f.id && typeof f.name === 'string'),
    routines: list(data.routines).filter(validItems),
    workouts: data.workouts.filter(validItems),
    active: validItems(data.active) ? data.active : null
  };
}

let db = loadDb();

// מי שרוצה לדעת על כל שמירה (למשל שידור למסך חדר הכושר) נרשם כאן
const saveListeners = [];

function save() {
  saveListeners.forEach(f => f());
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(db));
    return true;
  } catch (e) {
    storageProblem = 'השמירה נכשלה – ייתכן שהמכשיר מלא. כדאי לייצא גיבוי בהגדרות';
    return false;
  }
}

// ---------- כלים ----------
// "ק"ג" מבודד, כדי שלא יהפוך את הסדר בתוך שורה משמאל לימין
const KG = '⁨ק"ג⁩';
const uid =() => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const clone = o => JSON.parse(JSON.stringify(o));

// סופרסט = תרגילים צמודים עם אותו מזהה ss. אחרי כל שינוי בסדר או ברשימה
// מנקים: קבוצה של תרגיל בודד מתבטלת, וקבוצה שנקטעה מתפצלת לשתיים.
function normalizeSupersets(items) {
  const seen = new Set();
  let k = 0;
  while (k < items.length) {
    const id = items[k].ss;
    let end = k + 1;
    if (id) while (end < items.length && items[end].ss === id) end++;
    if (id) {
      if (end - k === 1) delete items[k].ss;
      else {
        const keep = seen.has(id) ? uid() : id;
        for (let x = k; x < end; x++) items[x].ss = keep;
        seen.add(keep);
      }
    }
    k = end;
  }
  return items;
}

// אותיות ליד כל סופרסט: A, B, C... לפי סדר ההופעה
function supersetLetters(items) {
  const map = {};
  for (const i of items) if (i.ss && !(i.ss in map)) map[i.ss] = String.fromCharCode(65 + Object.keys(map).length % 26);
  return map;
}
const num = v => {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};
const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

const allExercises = () => [...BUILTIN_EXERCISES, ...db.custom];
const getExercise = id =>
  allExercises().find(e => e.id === id) ||
  { id, name: 'תרגיל שנמחק', muscle: 'other', equipment: 'other', type: 'wr' };

// ---------- חישובים ----------
const isWorkingSet = s => s.done && s.type !== 'W';
const est1rm = (w, r) => (w > 0 && r > 0 ? (r === 1 ? w : w * (1 + r / 30)) : 0);

const itemVolume = item =>
  getExercise(item.ex).type !== 'wr' ? 0 :
    item.sets.filter(isWorkingSet).reduce((sum, s) => sum + num(s.w) * num(s.r), 0);

const workoutVolume = w => w.items.reduce((sum, i) => sum + itemVolume(i), 0);
const workoutSets = w => w.items.reduce((sum, i) => sum + i.sets.filter(s => s.done).length, 0);

const sortedWorkouts = () => [...db.workouts].sort((a, b) => b.start - a.start);

// כל הפעמים שבוצע תרגיל, מהחדש לישן
function exerciseHistory(exId, before = Infinity) {
  return sortedWorkouts()
    .filter(w => w.start < before)
    .map(w => ({ workout: w, sets: w.items.filter(i => i.ex === exId).flatMap(i => i.sets.filter(s => s.done)) }))
    .filter(h => h.sets.length);
}

// הסטים של הפעם הקודמת. pos הוא מקום התרגיל באימון (מ-0): אם התרגיל כבר היה באותו מקום,
// מקבלים את הפעם האחרונה שהיה שם, כי תרגיל ראשון מרימים בו יותר מאשר באמצע האימון.
// אם הוא אף פעם לא היה במקום הזה, מקבלים את הפעם האחרונה שבוצע בכלל.
function previousSets(exId, before = Infinity, pos = null) {
  if (pos != null) {
    for (const w of sortedWorkouts()) {
      const it = w.start < before && w.items[pos];
      const sets = it && it.ex === exId ? it.sets.filter(s => s.done) : [];
      if (sets.length) return sets;
    }
  }
  const h = exerciseHistory(exId, before)[0];
  return h ? h.sets : [];
}

function bestsOf(sets, type) {
  const best = { weight: 0, orm: 0, setVolume: 0, reps: 0, time: 0, volume: 0 };
  for (const s of sets) {
    if (s.type === 'W') continue;
    const w = num(s.w), r = num(s.r), t = num(s.t);
    if (type === 'wr' && r > 0) {
      best.weight = Math.max(best.weight, w);
      best.orm = Math.max(best.orm, est1rm(w, r));
      best.setVolume = Math.max(best.setVolume, w * r);
      best.volume += w * r;
    }
    best.reps = Math.max(best.reps, r);
    best.time = Math.max(best.time, t);
  }
  return best;
}

const PR_KEYS = {
  wr: [['weight', 'משקל מרבי'], ['orm', '1RM משוער']],
  bw: [['reps', 'חזרות מרביות']],
  time: [['time', 'זמן מרבי']]
};

// אילו שיאים הסט שובר ביחס לסטים קודמים. בלי היסטוריה אין שיא.
function recordsBroken(set, priorSets, type) {
  if (set.type === 'W' || !priorSets.length) return [];
  const prior = bestsOf(priorSets, type);
  const now = bestsOf([set], type);
  return PR_KEYS[type].filter(([k]) => now[k] > prior[k] + 1e-9).map(([, label]) => label);
}

// לכל סט ברשימה: האם שבר שיא ביחס להיסטוריה ולסטים שלפניו באותו אימון
function recordFlags(exId, sets, before = Infinity, earlier = []) {
  const type = getExercise(exId).type;
  const history = exerciseHistory(exId, before).flatMap(h => h.sets);
  if (!history.some(s => s.type !== 'W')) return sets.map(() => false);
  const prior = [...history, ...earlier];
  return sets.map(s => {
    if (!s.done) return false;
    const broke = recordsBroken(s, prior, type).length > 0;
    prior.push(s);
    return broke;
  });
}

function workoutRecords(workout) {
  const out = [];
  for (const exId of new Set(workout.items.map(i => i.ex))) {
    const type = getExercise(exId).type;
    const prior = exerciseHistory(exId, workout.start).flatMap(h => h.sets);
    const mine = workout.items.filter(i => i.ex === exId).flatMap(i => i.sets.filter(s => s.done));
    if (!prior.some(s => s.type !== 'W')) continue;
    const before = bestsOf(prior, type), now = bestsOf(mine, type);
    for (const [k, label] of PR_KEYS[type]) {
      if (now[k] > before[k] + 1e-9) out.push({ ex: exId, label, value: now[k], key: k });
    }
  }
  return out;
}

// ---------- זמן וסטטיסטיקות ----------
// שבוע מתחיל ביום ראשון
function weekStart(ts) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - d.getDay());
  return d.getTime();
}

function shiftWeeks(ts, n) {
  const d = new Date(ts);
  d.setDate(d.getDate() + n * 7);
  return d.getTime();
}

function weeklyStats(count = 12, now = Date.now()) {
  const current = weekStart(now);
  return Array.from({ length: count }, (_, i) => {
    const start = shiftWeeks(current, i - count + 1);
    const ws = db.workouts.filter(w => weekStart(w.start) === start);
    return {
      start,
      workouts: ws.length,
      volume: ws.reduce((s, w) => s + workoutVolume(w), 0),
      minutes: ws.reduce((s, w) => s + (w.end - w.start) / 60000, 0),
      sets: ws.reduce((s, w) => s + workoutSets(w), 0)
    };
  });
}

// מספר שבועות רצופים עם אימון. השבוע הנוכחי לא שובר את הרצף לפני שנגמר.
function weekStreak(now = Date.now()) {
  const weeks = new Set(db.workouts.map(w => weekStart(w.start)));
  let cursor = weekStart(now);
  if (!weeks.has(cursor)) cursor = shiftWeeks(cursor, -1);
  let streak = 0;
  while (weeks.has(cursor)) {
    streak++;
    cursor = shiftWeeks(cursor, -1);
  }
  return streak;
}

function muscleSets(days = 30, now = Date.now()) {
  const from = now - days * 86400000;
  const totals = {};
  for (const w of db.workouts) {
    if (w.start < from) continue;
    for (const item of w.items) {
      const m = getExercise(item.ex).muscle;
      const n = item.sets.filter(isWorkingSet).length;
      if (n) totals[m] = (totals[m] || 0) + n;
    }
  }
  return Object.entries(totals).sort((a, b) => b[1] - a[1]);
}

function monthlyStats(count = 12, now = Date.now()) {
  const d = new Date(now);
  return Array.from({ length: count }, (_, i) => {
    const start = new Date(d.getFullYear(), d.getMonth() - count + 1 + i, 1).getTime();
    const end = new Date(d.getFullYear(), d.getMonth() - count + 2 + i, 1).getTime();
    const ws = db.workouts.filter(w => w.start >= start && w.start < end);
    return {
      start,
      workouts: ws.length,
      volume: ws.reduce((s, w) => s + workoutVolume(w), 0),
      sets: ws.reduce((s, w) => s + workoutSets(w), 0)
    };
  });
}

// תרגילי משקל שבוצעו, מהנפוץ לנדיר (לבחירת תרגיל בגרף הכוח)
function trackedExercises() {
  const n = {};
  for (const w of db.workouts) for (const i of w.items) {
    if (getExercise(i.ex).type === 'wr' && i.sets.some(isWorkingSet)) n[i.ex] = (n[i.ex] || 0) + 1;
  }
  return Object.keys(n).sort((a, b) => n[b] - n[a]);
}
