// צלילי סוף המנוחה: ספירה לאחור ב-5 השניות האחרונות ואז צליל "יאללה". הכל מסונתז בדפדפן, בלי קבצי שמע.
// שלושה סגנונות. tick(n) = נשארו n שניות (5..1), go = המנוחה נגמרה.
const PumpSound = (() => {
  const note = m => 440 * 2 ** ((m - 69) / 12);

  // צליל קצר: גל + מעטפת עוצמה. bend משנה את הגובה תוך כדי (לתופים)
  function tone(ctx, out, t, { f, type = 'sine', dur = 0.4, gain = 0.5, attack = 0.005, bend = 0, detune = 0 }) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (bend) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * bend), t + dur);
    o.detune.value = detune;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  let noiseBuf;
  function noise(ctx, out, t, { dur = 0.5, from = 400, to = 4000, gain = 0.2, q = 1.2, rise = true }) {
    if (!noiseBuf || noiseBuf.sampleRate !== ctx.sampleRate) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf;
    bp.type = 'bandpass';
    bp.Q.value = q;
    bp.frequency.setValueAtTime(from, t);
    bp.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    if (rise) {
      g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.9);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);
    } else {
      g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    }
    src.connect(bp).connect(g).connect(out);
    src.start(t);
    src.stop(t + dur + 0.1);
  }

  const kick = (ctx, out, t, gain = 0.8) => tone(ctx, out, t, { f: 150, bend: 0.3, dur: 0.28, gain, attack: 0.003 });
  // מרימבה: צליל יסוד + הרמוניה גבוהה שדועכת מהר
  const marimba = (ctx, out, t, f, gain) => {
    tone(ctx, out, t, { f, dur: 0.5, gain });
    tone(ctx, out, t, { f: f * 4, dur: 0.08, gain: gain * 0.35 });
  };
  // פעמון: שני גלים מעט שונים + הרמוניה, דעיכה ארוכה
  const bell = (ctx, out, t, f, gain, dur = 1.6) => {
    tone(ctx, out, t, { f, dur, gain });
    tone(ctx, out, t, { f, dur, gain: gain * 0.6, type: 'triangle', detune: 7 });
    tone(ctx, out, t, { f: f * 2.01, dur: dur * 0.5, gain: gain * 0.25 });
  };

  const STYLES = {
    // מרימבה עולה + פעמון מלא עם בס
    pulse: {
      name: 'מרימבה',
      tick(ctx, out, t, n) {
        const f = note([72, 74, 76, 79, 81][5 - n]);
        marimba(ctx, out, t, f, 0.35 + (5 - n) * 0.07);
        kick(ctx, out, t, 0.25 + (5 - n) * 0.06);
      },
      go(ctx, out, t) {
        noise(ctx, out, t - 0.55, { dur: 0.55, from: 500, to: 6000, gain: 0.12 });
        kick(ctx, out, t, 1);
        [84, 88, 91, 96].forEach((m, i) => bell(ctx, out, t + i * 0.045, note(m), 0.22));
        tone(ctx, out, t, { f: note(48), dur: 1.2, gain: 0.35, type: 'triangle' });
      }
    },
    // כמו זינוק במשחק מרוצים: שלושה צלילים נמוכים ואז צליל גבוה וארוך
    race: {
      name: 'מרוץ',
      tick(ctx, out, t, n) {
        const f = note(n > 3 ? 64 : 69);
        tone(ctx, out, t, { f, type: 'square', dur: 0.22, gain: n > 3 ? 0.08 : 0.13 });
        tone(ctx, out, t, { f: f / 2, type: 'triangle', dur: 0.25, gain: 0.25 });
      },
      go(ctx, out, t) {
        tone(ctx, out, t, { f: note(81), type: 'square', dur: 0.9, gain: 0.13 });
        tone(ctx, out, t, { f: note(81), type: 'sawtooth', dur: 0.9, gain: 0.05, detune: 10 });
        tone(ctx, out, t, { f: note(57), type: 'triangle', dur: 0.9, gain: 0.3 });
        kick(ctx, out, t, 0.9);
      }
    },
    // פעימות לב שמתחזקות, ואז "וווש" ואקורד
    heart: {
      name: 'דופק',
      tick(ctx, out, t, n) {
        const g = 0.45 + (5 - n) * 0.12;
        tone(ctx, out, t, { f: 70, bend: 0.6, dur: 0.22, gain: g });
        tone(ctx, out, t + 0.16, { f: 60, bend: 0.6, dur: 0.2, gain: g * 0.7 });
      },
      go(ctx, out, t) {
        noise(ctx, out, t - 0.7, { dur: 0.7, from: 200, to: 5000, gain: 0.18 });
        kick(ctx, out, t, 1);
        noise(ctx, out, t, { dur: 0.35, from: 6000, to: 1500, gain: 0.08, rise: false });
        [60, 67, 72, 76].forEach(m => tone(ctx, out, t, { f: note(m), type: 'sawtooth', dur: 1.1, gain: 0.05, attack: 0.02 }));
        [72, 79].forEach(m => bell(ctx, out, t, note(m), 0.15, 1.1));
      }
    }
  };

  // ערוץ משותף: מגביל עוצמה, כדי שכמה צלילים יחד לא ייצרמו
  const busFor = new WeakMap();
  function master(ctx) {
    if (!busFor.has(ctx)) {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.ratio.value = 6;
      const g = ctx.createGain();
      g.gain.value = 0.9;
      comp.connect(g).connect(ctx.destination);
      busFor.set(ctx, comp);
    }
    return busFor.get(ctx);
  }

  // אירוע אחד (טיק או "יאללה") עם ערוץ משלו, כדי שאפשר לבטל אותו אם המנוחה השתנתה
  function play(ctx, style, kind, at, n) {
    const s = STYLES[style] || STYLES.pulse;
    const g = ctx.createGain();
    g.connect(master(ctx));
    if (kind === 'go') s.go(ctx, g, at); else s.tick(ctx, g, at, n);
    return g;
  }

  // מתזמן לטיימר אחד: מקבל מתי נגמרת המנוחה (לפי שעון המחשב) ומתזמן מראש את הצלילים בדיוק בשנייה הנכונה
  const AHEAD = 1.5;
  class RestCue {
    constructor(getCtx, getStyle) { Object.assign(this, { getCtx, getStyle, end: 0, done: new Map() }); }
    cancel() {
      const ctx = this.getCtx();
      for (const ev of this.done.values()) {
        if (ev.bus && ctx && ev.at > ctx.currentTime + 0.02) {
          ev.bus.gain.setValueAtTime(0, ctx.currentTime);
          setTimeout(() => ev.bus.disconnect(), 3000);
        }
      }
      this.done.clear();
    }
    // end = 0: אין מנוחה (או מושהית). total = אורך המנוחה בשניות
    update(end, total = 0, now = Date.now()) {
      if (Math.abs(end - this.end) > 150) { this.cancel(); this.end = end; }
      if (!end) return;
      const ctx = this.getCtx();
      if (!ctx || ctx.state !== 'running') return;
      for (let k = 5; k >= 0; k--) {
        if (this.done.has(k) || (k && total && k >= total)) continue;
        const inSec = (end - k * 1000 - now) / 1000;
        if (inSec > AHEAD) continue;
        if (inSec < -0.3) { this.done.set(k, { at: 0, bus: null }); continue; } // פספסנו, לא משמיעים באיחור
        const at = ctx.currentTime + Math.max(0.01, inSec);
        this.done.set(k, { at, bus: play(ctx, this.getStyle(), k ? 'tick' : 'go', at, k) });
      }
    }
  }

  // השמעה מלאה לדוגמה: 5..1 ואז "יאללה"
  function demo(ctx, style) {
    const t = ctx.currentTime + 0.1;
    for (let k = 5; k >= 1; k--) play(ctx, style, 'tick', t + (5 - k), k);
    play(ctx, style, 'go', t + 5);
  }

  return { STYLES, RestCue, demo, play };
})();
