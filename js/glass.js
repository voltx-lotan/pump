// תנועת Liquid Glass: בועה שגולשת (ואפשר לגרור) בסרגל התחתון ובבקרות המפולחות, וקפיציות בלחיצה
(() => {
  const BARS = '.tabs, .seg';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const last = new Map();   // איפה הבועה הייתה, כי כל רינדור בונה את הסרגל מחדש

  const keyOf = bar => (bar.classList.contains('tabs') ? 'tabs'
    : [...bar.querySelectorAll(':scope > button')].map(b => b.textContent).join('|'));
  const place = (lens, { x, w }) => { lens.style.width = w + 'px'; lens.style.transform = `translateX(${x}px)`; };
  // מתיחה קצרה בזמן המעבר, כמו טיפה
  const stretch = lens => { if (!reduce.matches) lens.animate([{ scale: '1 1' }, { scale: '1.18 .86', offset: .35 }, { scale: '.96 1.05', offset: .7 }, { scale: '1 1' }], { duration: 480, easing: 'ease-out' }); };

  function enhance(bar) {
    if (bar.querySelector(':scope > .lens')) return;
    const on = bar.querySelector(':scope > button.on');
    if (!on || !on.offsetWidth) return;
    const lens = document.createElement('i');
    lens.className = 'lens';
    lens.setAttribute('aria-hidden', 'true');
    bar.prepend(lens);
    const key = keyOf(bar), to = { x: on.offsetLeft, w: on.offsetWidth }, from = last.get(key) || to;
    place(lens, from);
    if (from.x !== to.x) {
      lens.getBoundingClientRect();   // מקבע את נקודת ההתחלה לפני התזוזה
      place(lens, to);
      stretch(lens);
    }
    last.set(key, to);
  }
  const all = () => document.querySelectorAll(BARS).forEach(enhance);
  new MutationObserver(all).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('resize', () => { last.clear(); document.querySelectorAll('.lens').forEach(l => l.remove()); all(); });
  all();

  // גרירה: הבועה עוקבת אחרי האצבע, ובשחרור נבחר מה שמתחתיה
  let drag = null;
  document.addEventListener('pointerdown', e => {
    const bar = e.target.closest?.(BARS);
    const lens = bar?.querySelector(':scope > .lens');
    drag = lens && e.isPrimary ? { bar, lens, id: e.pointerId, start: e.clientX, moved: false } : null;
  });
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
  });
  const release = (e, cancelled) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { bar, lens, moved } = drag;
    drag = null;
    if (!moved) return;
    bar.classList.remove('dragging');
    const buttons = [...bar.querySelectorAll(':scope > button')];
    const target = !cancelled && buttons.find(b => { const r = b.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right; });
    const pick = target || bar.querySelector(':scope > button.on');
    if (!pick) return;
    last.set(keyOf(bar), { x: lens.offsetLeft + new DOMMatrix(getComputedStyle(lens).transform).m41, w: lens.offsetWidth });
    place(lens, { x: pick.offsetLeft, w: pick.offsetWidth });
    if (target && !target.classList.contains('on')) target.click();
  };
  document.addEventListener('pointerup', e => release(e, false));
  document.addEventListener('pointercancel', e => release(e, true));

  // קפיציות: הכפתור מתנדנד אחרי שמשחררים
  document.addEventListener('pointerup', e => {
    const el = e.target.closest?.('.btn, .iconbtn, .chip');
    if (!el || el.disabled || reduce.matches) return;
    requestAnimationFrame(() => el.isConnected && el.animate(
      [{ scale: '1.08 .94' }, { scale: '.95 1.05' }, { scale: '1.02 .99' }, { scale: '1 1' }],
      { duration: 420, easing: 'ease-out' }));
  });
})();
