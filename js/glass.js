// תנועת Liquid Glass: בועה על קפיץ פיזיקלי בסרגל התחתון ובבקרות (נמתחת לפי המהירות, אפשר לגרור), ומעבר בין עמודים
(() => {
  const BARS = '.tabs, .seg';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const states = new Map();   // מצב הבועה של כל סרגל: נשמר גם כשהבקרה נבנית מחדש
  let drag = null, hold = null, frame = 0, prev = 0;

  const keyOf = bar => (bar.classList.contains('tabs') ? 'tabs'
    : [...bar.querySelectorAll(':scope > button')].map(b => b.textContent).join('|'));
  const buttons = bar => [...bar.querySelectorAll(':scope > button')];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // קפיץ מוגדר כמו ב-SwiftUI: זמן תגובה בשניות ויחס ריסון (1 = בלי קפיצה)
  function spring(s, to, dt, response, damping) {
    const w = 2 * Math.PI / response;
    for (let left = dt; left > 0; left -= 1 / 240) {
      const h = Math.min(left, 1 / 240);
      s.v += (w * w * (to - s.p) - 2 * damping * w * s.v) * h;
      s.p += s.v * h;
    }
  }
  const still = (s, to, eps) => Math.abs(to - s.p) < eps && Math.abs(s.v) < eps * 8;

  // לאן הבועה צריכה להגיע: מתחת לאצבע, אל הכפתור שנלחץ, או אל הכפתור הנבחר
  function goal(bar, key) {
    if (drag?.moved && drag.key === key) {
      const w = drag.w, box = bar.getBoundingClientRect(), min = 4, max = box.width - w - 4;
      const x = drag.at - box.left - w / 2;
      // מעבר לקצה הבועה נמשכת בהתנגדות, כמו גומי
      const band = d => 28 * (1 - 1 / (d * .55 / 28 + 1));
      return { x: x < min ? min - band(min - x) : x > max ? max + band(x - max) : x, w };
    }
    const list = buttons(bar);
    const b = (hold?.key === key && list[hold.index]) || list.find(el => el.classList.contains('on'));
    return b && b.offsetWidth ? { x: b.offsetLeft, w: b.offsetWidth } : null;
  }

  function paint(lens, s) {
    const bar = lens.parentElement, w = s.w.p;
    const stretch = clamp(1 + s.jelly.p, .86, 1.24), lift = Math.max(0, s.lift.p);
    const sx = (1 + lift * .12) * stretch, sy = (1 + lift * .18) * clamp(1 / Math.sqrt(stretch), .88, 1.1);
    lens.style.width = w + 'px';
    lens.style.transform = `translateX(${s.x.p}px) scale(${sx}, ${sy})`;
    // זווית האור תלויה במקום הבועה: כשהיא זזה, ההשתקפות מסתובבת
    const at = clamp(s.x.p / Math.max(1, bar.clientWidth - w), 0, 1);
    lens.style.setProperty('--angle', Math.round(200 + at * 260) + 'deg');
    lens.style.setProperty('--shine', Math.round(12 + at * 76) + '%');
    lens.classList.toggle('moving', lift > .12);
  }

  // צעד אחד של הבועה; מחזיר true כל עוד היא עדיין בתנועה
  function step(bar, dt) {
    const lens = bar.querySelector(':scope > .lens');
    if (!lens) return false;
    const key = keyOf(bar), s = states.get(key), to = goal(bar, key);
    if (!s || !to) return false;
    const held = (drag?.key === key && drag.moved) || hold?.key === key;
    if (reduce.matches) { s.x = { p: to.x, v: 0 }; s.w = { p: to.w, v: 0 }; paint(lens, s); return false; }
    const dragging = drag?.moved && drag.key === key;
    spring(s.x, to.x, dt, dragging ? .11 : .36, dragging ? .88 : .78);
    spring(s.w, to.w, dt, .28, .84);
    // ההרמה: מלאה כשהאצבע על הסרגל, וחלקית בזמן טיסה מכפתור לכפתור
    const lift = held ? 1 : .92 * Math.tanh(Math.abs(s.x.v) / 620);
    spring(s.lift, lift, dt, lift > s.lift.p ? .22 : .36, lift > s.lift.p ? .72 : .64);
    // מתיחה לפי המהירות
    spring(s.jelly, .22 * Math.tanh(Math.abs(s.x.v) / 880), dt, .27, .45);
    const rest = still(s.x, to.x, .1) && still(s.w, to.w, .1) && still(s.lift, lift, .004) && still(s.jelly, 0, .002);
    if (rest) { s.x = { p: to.x, v: 0 }; s.w = { p: to.w, v: 0 }; s.lift = { p: lift, v: 0 }; s.jelly = { p: 0, v: 0 }; }
    paint(lens, s);
    return !rest;
  }

  function loop(now) {
    const dt = clamp((now - prev) / 1000, 0, .05) || 1 / 60;
    prev = now;
    let busy = false;
    document.querySelectorAll(BARS).forEach(bar => { busy = step(bar, dt) || busy; });
    frame = busy ? requestAnimationFrame(loop) : 0;
  }
  function wake() { if (!frame) { prev = performance.now(); frame = requestAnimationFrame(loop); } }

  function enhance(bar) {
    if (bar.querySelector(':scope > .lens')) return;
    const key = keyOf(bar), to = goal(bar, key);
    if (!to) return;
    if (!states.has(key)) states.set(key, { x: { p: to.x, v: 0 }, w: { p: to.w, v: 0 }, lift: { p: 0, v: 0 }, jelly: { p: 0, v: 0 } });
    const lens = document.createElement('i');
    lens.className = 'lens';
    lens.setAttribute('aria-hidden', 'true');
    bar.prepend(lens);
    paint(lens, states.get(key));
  }
  const all = () => { document.querySelectorAll(BARS).forEach(enhance); wake(); };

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

  new MutationObserver(() => { softPage(); all(); }).observe(document.body,
    { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
  window.addEventListener('resize', () => { states.clear(); document.querySelectorAll('.lens').forEach(l => l.remove()); all(); });
  all();

  // לחיצה: הבועה יוצאת לדרך כבר בנגיעה. גרירה: היא עוקבת אחרי האצבע, ובשחרור הכפתור שמתחתיה נבחר
  const buttonAt = (bar, x) => buttons(bar).find(b => { const r = b.getBoundingClientRect(); return x >= r.left && x <= r.right; });
  const magnify = (bar, target) => buttons(bar).forEach(b => b.classList.toggle('under', b === target));

  document.addEventListener('pointerdown', e => {
    const bar = e.target.closest?.(BARS);
    const lens = bar?.querySelector(':scope > .lens');
    if (!lens || !e.isPrimary) return;
    const key = keyOf(bar), index = buttons(bar).indexOf(e.target.closest('button'));
    hold = index < 0 ? null : { key, index };
    drag = { bar, key, id: e.pointerId, start: e.clientX, at: e.clientX, w: lens.offsetWidth, moved: false };
    bar.classList.add('pressed');
    wake();
  });
  const unpress = () => document.querySelectorAll('.pressed').forEach(b => b.classList.remove('pressed'));
  document.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.at = e.clientX;
    if (!drag.moved) {
      if (Math.abs(e.clientX - drag.start) < 6) return;
      drag.moved = true;
      drag.bar.classList.add('dragging');
      try { drag.bar.setPointerCapture(drag.id); } catch (_) {}
    }
    magnify(drag.bar, buttonAt(drag.bar, e.clientX));
    wake();
  });
  const release = (e, cancelled) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { bar, moved } = drag;
    const target = moved && !cancelled && buttonAt(bar, e.clientX);
    drag = null;
    bar.classList.remove('dragging');
    magnify(bar, null);
    if (target) { hold = null; if (!target.classList.contains('on')) target.click(); }
    // הלחיצה עצמה מגיעה רק אחרי השחרור, ולכן משחררים את הבועה רגע אחריה
    setTimeout(() => { hold = null; unpress(); wake(); }, cancelled || moved ? 0 : 90);
    wake();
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
