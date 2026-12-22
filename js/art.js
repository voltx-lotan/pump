// איורי התרגילים מתוך RepDB (repdb.co): שתי תנוחות לכל תרגיל, שמתחלפות במעבר רך.
// הרישיון מחייב קרדיט גלוי (במסך ההגדרות וב-README) ומתיר שימוש בתוך האפליקציה בלבד.
// הקבצים נמצאים ב-img/ex/. הקובץ נטען גם ב-sw.js, כדי לשמור את האיורים לעבודה בלי אינטרנט.
(() => {
  // מזהה תרגיל באפליקציה: שם הקובץ
  const MOVES = {
    'bench-bb': 'bench-press', 'bench-db': 'db-bench-press', 'incline-bb': 'incline-bench-press', 'incline-db': 'incline-db-press',
    'decline-bb': 'decline-bench-press-barbell', 'chest-press-m': 'chest-press-machine', 'incline-press-m': 'smith-machine-incline-bench-press',
    'fly-db': 'db-fly', 'fly-cable': 'cable-fly', 'pec-deck': 'pec-deck', 'push-up': 'push-up', 'dips-chest': 'dips',
    'deadlift': 'deadlift', 'pull-up': 'pull-up', 'pull-up-w': 'weighted-pull-up', 'chin-up': 'chin-ups',
    'lat-pulldown': 'lat-pulldown', 'lat-pulldown-close': 'close-grip-lat-pulldown', 'lat-pulldown-single': 'one-arm-lat-pulldown', 'row-bb': 'barbell-row', 'row-db': 'single-arm-db-row',
    'row-cable': 'seated-cable-row', 'row-m': 'chest-supported-machine-row', 'row-tbar': 't-bar-row', 'pullover-cable': 'straight-arm-pulldown', 'pullover-cable-std': 'straight-arm-pulldown', 'pullover-db': 'db-pullover',
    'back-ext': 'back-extension', 'shrug-db': 'db-shrug',
    'ohp-bb': 'ohp', 'ohp-db': 'dumbbell-shoulder-press', 'ohp-m': 'machine-shoulder-press', 'arnold': 'arnold-press',
    'lat-raise-db': 'lateral-raise', 'lat-raise-cable': 'cable-lateral-raise', 'lat-raise-m': 'plate-loaded-lateral-raise',
    'front-raise': 'dumbbell-front-raise', 'rear-delt-db': 'dumbbell-reverse-fly', 'rear-delt-m': 'machine-reverse-fly',
    'face-pull': 'face-pull', 'upright-row': 'upright-row',
    'curl-bb': 'barbell-curl', 'curl-ez': 'ez-bar-curl', 'curl-db': 'bicep-curl', 'curl-hammer': 'hammer-curl',
    'curl-incline': 'incline-db-curl', 'curl-preacher': 'preacher-curl', 'curl-cable': 'cable-curl', 'curl-conc': 'concentration-curl',
    'pushdown': 'tricep-pushdown', 'pushdown-rope': 'tricep-pushdown', 'overhead-ext': 'cable-overhead-tricep-extension',
    'skullcrusher': 'skull-crusher', 'close-bench': 'close-grip-bench-press', 'dips-tri': 'dips', 'kickback': 'tricep-kickback',
    'wrist-curl': 'dumbbell-wrist-curl', 'reverse-curl': 'reverse-curl',
    'squat-bb': 'squat', 'front-squat': 'front-squat', 'squat-smith': 'smith-machine-squat', 'hack-squat': 'hack-squat',
    'leg-press': 'leg-press', 'leg-ext': 'leg-extension', 'goblet': 'goblet-squat', 'lunge-db': 'db-lunge', 'bulgarian': 'bulgarian-split-squat',
    'rdl-bb': 'romanian-deadlift', 'rdl-db': 'dumbbell-romanian-deadlift', 'leg-curl-lying': 'leg-curl', 'leg-curl-seated': 'seated-leg-curl',
    'hip-thrust': 'hip-thrust', 'glute-kickback': 'cable-kickback', 'abductor': 'hip-abduction', 'adductor': 'hip-adduction',
    'calf-standing': 'standing-calf-raise', 'calf-seated': 'seated-calf-raise', 'calf-press': 'machine-calf-raise',
    'crunch': 'crunches', 'crunch-cable': 'cable-crunch', 'crunch-m': 'machine-seated-crunch', 'leg-raise': 'hanging-leg-raise',
    'russian-twist': 'russian-twist', 'ab-wheel': 'ab-wheel-rollout', 'plank': 'plank', 'side-plank': 'side-plank',
    'treadmill': 'treadmill-running', 'bike': 'stationary-bike', 'elliptical': 'elliptical-trainer', 'rowing': 'rowing-machine',
    'jump-rope': 'jump-rope'
  };
  // תרגילים עם תמונה אחת בלבד
  const STILL = new Set(['plank', 'side-plank', 'treadmill-running', 'stationary-bike', 'elliptical-trainer', 'jump-rope']);
  const src = (name, pose) => `img/ex/${name}-${pose}.webp`;
  const DUR = 2.8; // שניות למחזור, תואם ל-.motion ב-css/glass.css

  self.EXERCISE_ART_FILES = [...new Set(Object.values(MOVES))]
    .flatMap(n => (STILL.has(n) ? [src(n, 'main')] : [src(n, 'start'), src(n, 'peak')]));

  // איור לתרגיל, או null אם אין (תרגיל מותאם אישית)
  self.exerciseFigure = (ex, { animate = false, label = '' } = {}) => {
    const name = MOVES[ex.id];
    if (!name) return null;
    const alt = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
    // תמונה קטנה בלי תנועה מציגה את תנוחת הסוף
    if (STILL.has(name) || !animate) {
      return `<span class="fig" ${alt}><img src="${src(name, STILL.has(name) ? 'main' : 'peak')}" alt=""${animate ? '' : ' loading="lazy"'} decoding="async"></span>`;
    }
    // מתחילים לפי השעון, כדי שרינדור חוזר (במסך חדר הכושר) לא יקפיץ את התנועה להתחלה
    const delay = -((Date.now() / 1000) % DUR).toFixed(2);
    return `<span class="fig motion" ${alt}><img src="${src(name, 'start')}" alt=""><img src="${src(name, 'peak')}" alt="" style="animation-delay:${delay}s"></span>`;
  };
})();
