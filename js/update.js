// עדכון לבד בטלפון: כשעולה גרסה חדשה לאתר, האפליקציה נטענת מחדש ברגע שלא מפריעים בו.
// אף פעם לא באמצע אימון, מנוחה, עריכה או חלון פתוח. הסרטון מתנגן במסך ולא בטלפון, ולכן הוא לא נעצר.
// בכל פרסום מעדכנים את המספר גם כאן וגם ב-sw.js.
const APP_VERSION = 'pump-v23';
const TRIED_KEY = 'pump.update.tried';
let updateReady = '', updateAsked = 0, lastTouch = Date.now(), hiddenAt = 0;

async function lookForUpdate() {
  if (document.hidden || Date.now() - updateAsked < 30000) return applyUpdate();
  updateAsked = Date.now();
  try {
    const res = await fetch('sw.js', { cache: 'no-store' });
    const v = res.ok && (await res.text()).match(/CACHE\s*=\s*'([^']+)'/)?.[1];
    // גרסה שניסינו לטעון ולא הגיעה: מחכים רבע שעה, ולא נטענים שוב ושוב
    const [tried, at] = (localStorage.getItem(TRIED_KEY) || '').split('|');
    updateReady = v && v !== APP_VERSION && !(v === tried && Date.now() - at < 15 * 60000) ? v : '';
  } catch (_) {}
  applyUpdate();
}

const updateSafe = () => !db.active && !restOn() && !ui.sheet && !ui.draft && (!ui.stack.length || !lastTouch) && !cast.want
  && !document.activeElement?.matches?.('input, textarea, select') && Date.now() - lastTouch > 4000;

function applyUpdate() {
  if (!updateReady || document.hidden || !updateSafe()) return;
  localStorage.setItem(TRIED_KEY, updateReady + '|' + Date.now());
  location.reload();
}

for (const type of ['pointerdown', 'keydown', 'scroll']) document.addEventListener(type, () => { lastTouch = Date.now(); }, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (Date.now() - hiddenAt > 30000) lastTouch = 0; // חזרנו לאפליקציה אחרי הפסקה: זה הרגע הכי טוב
  updateAsked = 0;
  lookForUpdate();
});
setInterval(lookForUpdate, 5000);
setTimeout(lookForUpdate, 3000);
