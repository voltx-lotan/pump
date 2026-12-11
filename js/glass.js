// תנועת Liquid Glass: בועה נוזלית שגולשת (ואפשר לגרור) בסרגל התחתון ובבקרות, ומעבר רך בין עמודים
(() => {
  const BARS = '.tabs, .seg';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const last = new Map();   // איפה הבועה הייתה, כי כל רינדור בונה את הסרגל מחדש
  const timers = new WeakMap();

  const keyOf = bar => (bar.classList.contains('tabs') ? 'tabs'
    : [...bar.querySelectorAll(':scope > button')].map(b => b.textContent).join('|'));

  // מקום הבועה קובע גם את זווית האור: כשהיא זזה, ההשתקפות מסתובבת ועוברת מצד לצד
  function place(lens, { x, w }) {
    const room = Math.max(1, lens.parentElement.clientWidth - w);
    const at = Math.min(1, Math.max(0, x / room));
    lens.style.width = w + 'px';
    lens.style.transform = `translateX(${x}px)`;
    lens.style.setProperty('--angle', Math.round(200 + at * 260) + 'deg');
    lens.style.setProperty('--shine', Math.round(12 + at * 76) + '%');
  }

  // בזמן תנועה הבועה גדלה מעט ונעשית עדשה צלולה (העיצוב ב-CSS), ואז חוזרת בעדינות
  function fly(lens) {
    if (reduce.matches) return;
    lens.classList.add('moving');
    clearTimeout(timers.get(lens));
    timers.set(lens, setTimeout(() => lens.classList.remove('moving'), 380));
  }

  function enhance(bar) {
    if (bar.querySelector(':scope > .lens')) return;
    const on = bar.querySelector(':scope > button.on');
    if (!on || !on.offsetWidth) return;
    const key = keyOf(bar), to = { x: on.offsetLeft, w: on.offsetWidth }, from = last.get(key) || to;
    const lens = document.createElement('i');
    lens.className = 'lens';
    lens.setAttribute('aria-hidden', 'true');
    // הבועה החדשה מופיעה ישר במקום הקודם שלה, בלי לגלוש מהקצה של הסרגל
    lens.style.transition = 'none';
    bar.prepend(lens);
    place(lens, from);
    void lens.offsetWidth;
    lens.style.transition = '';
    if (from.x !== to.x || from.w !== to.w) {
      place(lens, to);
      if (from.x !== to.x) fly(lens);
    }
    last.set(key, to);
  }
  const all = () => document.querySelectorAll(BARS).forEach(enhance);

  // מעברי עמוד כמו ב-iOS: החלפת לשונית מיידית, כניסה לעמוד מחליקה פנימה ויציאה ממנו מחליקה החוצה
  const screen = document.getElementById('screen');
  const where = () => ui.tab + '/' + ui.stack.map(p => p.name).join('/');
  let shown = where(), depth = ui.stack.length;
  function softPage() {
    const now = where(), d = ui.stack.length;
    if (now === shown) return;
    const dir = d > depth ? 1 : d < depth ? -1 : 0;
    shown = now; depth = d;
    if (!dir || reduce.matches) return;
    // בעברית העמוד החדש נכנס משמאל
    screen.animate([{ opacity: .4, translate: `${-dir * 28}px 0` }, { opacity: 1, translate: '0 0' }],
      { duration: 340, easing: 'cubic-bezier(.2, .8, .2, 1)' });
  }

  new MutationObserver(() => { softPage(); all(); }).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('resize', () => { last.clear(); document.querySelectorAll('.lens').forEach(l => l.remove()); all(); });
  all();

  // גרירה: הבועה עוקבת אחרי האצבע, מגדילה את מה שמתחתיה, ובשחרור הוא נבחר
  let drag = null;
  const buttonAt = (bar, x) => [...bar.querySelectorAll(':scope > button')]
    .find(b => { const r = b.getBoundingClientRect(); return x >= r.left && x <= r.right; });
  const magnify = (bar, target) => bar.querySelectorAll(':scope > button').forEach(b => b.classList.toggle('under', b === target));

  document.addEventListener('pointerdown', e => {
    const bar = e.target.closest?.(BARS);
    const lens = bar?.querySelector(':scope > .lens');
    drag = lens && e.isPrimary ? { bar, lens, id: e.pointerId, start: e.clientX, moved: false } : null;
    // בנגיעה הסרגל גדל מעט והבועה נעשית צלולה, כמו ב-iOS
    if (drag && !reduce.matches) bar.classList.add('pressed');
  });
  const unpress = () => document.querySelectorAll('.pressed').forEach(b => b.classList.remove('pressed'));
  ['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, () => setTimeout(unpress, 120)));
  document.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved) {
      if (Math.abs(e.clientX - drag.start) < 8) return;
      drag.moved = true;
      drag.bar.classList.add('dragging');
      try { drag.bar.setPointerCapture(drag.id); } catch (_) {}
    }
    const box = drag.bar.getBoundingClientRect(), w = drag.lens.offsetWidth;
    const x = Math.min(box.width - w - 4, Math.max(2, e.clientX - box.left - w / 2));
    place(drag.lens, { x, w });
    drag.x = x;
    magnify(drag.bar, buttonAt(drag.bar, e.clientX));
  });
  const release = (e, cancelled) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { bar, lens, moved, x } = drag;
    drag = null;
    if (!moved) return;
    bar.classList.remove('dragging');
    magnify(bar, null);
    const target = !cancelled && buttonAt(bar, e.clientX);
    const pick = target || bar.querySelector(':scope > button.on');
    if (!pick) return;
    last.set(keyOf(bar), { x, w: lens.offsetWidth });
    place(lens, { x: pick.offsetLeft, w: pick.offsetWidth });
    fly(lens);
    if (target && !target.classList.contains('on')) target.click();
  };
  document.addEventListener('pointerup', e => release(e, false));
  document.addEventListener('pointercancel', e => release(e, true));
})();

// כמו אפליקציה רגילה: בלי קירוב והרחקה. אייפון מתעלם מ-user-scalable=no, לכן חוסמים גם את המחוות
(() => {
  const block = e => e.preventDefault();
  ['gesturestart', 'gesturechange'].forEach(t => document.addEventListener(t, block, { passive: false }));
  document.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
})();
