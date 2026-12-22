// ספריית התרגילים. פורמט: [מזהה, שם, שריר, ציוד, סוג]
// סוג: wr = משקל וחזרות, bw = חזרות בלבד, time = זמן בשניות
const MUSCLES = {
  chest: 'חזה', back: 'גב', shoulders: 'כתפיים', biceps: 'יד קדמית', triceps: 'יד אחורית',
  forearms: 'אמות', quads: 'ארבע ראשי', hamstrings: 'ירך אחורית', glutes: 'ישבן',
  calves: 'תאומים', core: 'בטן', cardio: 'אירובי', other: 'אחר'
};

const EQUIPMENT = {
  barbell: 'מוט', dumbbell: 'משקולות יד', machine: 'מכונה', cable: 'כבל',
  bodyweight: 'משקל גוף', other: 'אחר'
};

const EX_TYPES = { wr: 'משקל וחזרות', bw: 'חזרות בלבד', time: 'זמן' };

const BUILTIN_EXERCISES = [
  ['bench-bb', 'Bench Press (Barbell)', 'chest', 'barbell'],
  ['bench-db', 'Bench Press (Dumbbell)', 'chest', 'dumbbell'],
  ['incline-bb', 'Incline Bench Press (Barbell)', 'chest', 'barbell'],
  ['incline-db', 'Incline Bench Press (Dumbbell)', 'chest', 'dumbbell'],
  ['decline-bb', 'Decline Bench Press (Barbell)', 'chest', 'barbell'],
  ['chest-press-m', 'Chest Press (Machine)', 'chest', 'machine'],
  ['incline-press-m', 'Incline Chest Press (Machine)', 'chest', 'machine'],
  ['fly-db', 'Chest Fly (Dumbbell)', 'chest', 'dumbbell'],
  ['fly-cable', 'Cable Fly Crossovers', 'chest', 'cable'],
  ['pec-deck', 'Butterfly (Pec Deck)', 'chest', 'machine'],
  ['push-up', 'Push Up', 'chest', 'bodyweight', 'bw'],
  ['dips-chest', 'Chest Dip', 'chest', 'bodyweight', 'bw'],

  ['deadlift', 'Deadlift (Barbell)', 'back', 'barbell'],
  ['pull-up', 'Pull Up', 'back', 'bodyweight', 'bw'],
  ['pull-up-w', 'Pull Up (Weighted)', 'back', 'bodyweight'],
  ['chin-up', 'Chin Up', 'back', 'bodyweight', 'bw'],
  ['lat-pulldown', 'Lat Pulldown (Cable)', 'back', 'cable'],
  ['lat-pulldown-close', 'Lat Pulldown - Close Grip (Cable)', 'back', 'cable'],
  ['lat-pulldown-single', 'Single Arm Lat Pulldown (Cable)', 'back', 'cable', 'wr', 'פולדאון ביד אחת'],
  ['row-bb', 'Bent Over Row (Barbell)', 'back', 'barbell'],
  ['row-db', 'Dumbbell Row', 'back', 'dumbbell'],
  ['row-cable', 'Seated Cable Row', 'back', 'cable'],
  ['row-m', 'Seated Row (Machine)', 'back', 'machine'],
  ['row-tbar', 'T Bar Row', 'back', 'barbell'],
  ['pullover-cable', 'Straight Arm Pulldown (Cable)', 'back', 'cable'],
  ['pullover-db', 'Pullover (Dumbbell)', 'back', 'dumbbell', 'wr', 'פול אובר'],
  ['pullover-cable-std', 'Pullover (Cable)', 'back', 'cable', 'wr', 'פול אובר בכבל'],
  ['back-ext', 'Back Extension', 'back', 'bodyweight', 'bw'],
  ['shrug-db', 'Shrug (Dumbbell)', 'back', 'dumbbell'],

  ['ohp-bb', 'Overhead Press (Barbell)', 'shoulders', 'barbell'],
  ['ohp-db', 'Shoulder Press (Dumbbell)', 'shoulders', 'dumbbell'],
  ['ohp-m', 'Shoulder Press (Machine)', 'shoulders', 'machine'],
  ['arnold', 'Arnold Press (Dumbbell)', 'shoulders', 'dumbbell'],
  ['lat-raise-db', 'Lateral Raise (Dumbbell)', 'shoulders', 'dumbbell'],
  ['lat-raise-cable', 'Lateral Raise (Cable)', 'shoulders', 'cable'],
  ['lat-raise-m', 'Lateral Raise (Machine)', 'shoulders', 'machine'],
  ['front-raise', 'Front Raise (Dumbbell)', 'shoulders', 'dumbbell'],
  ['rear-delt-db', 'Rear Delt Fly (Dumbbell)', 'shoulders', 'dumbbell'],
  ['rear-delt-m', 'Rear Delt Reverse Fly (Machine)', 'shoulders', 'machine'],
  ['face-pull', 'Face Pull', 'shoulders', 'cable'],
  ['upright-row', 'Upright Row (Barbell)', 'shoulders', 'barbell'],

  ['curl-bb', 'Bicep Curl (Barbell)', 'biceps', 'barbell'],
  ['curl-ez', 'EZ Bar Curl', 'biceps', 'barbell'],
  ['curl-db', 'Bicep Curl (Dumbbell)', 'biceps', 'dumbbell'],
  ['curl-hammer', 'Hammer Curl (Dumbbell)', 'biceps', 'dumbbell'],
  ['curl-incline', 'Incline Curl (Dumbbell)', 'biceps', 'dumbbell'],
  ['curl-preacher', 'Preacher Curl', 'biceps', 'machine'],
  ['curl-cable', 'Bicep Curl (Cable)', 'biceps', 'cable'],
  ['curl-conc', 'Concentration Curl', 'biceps', 'dumbbell'],

  ['pushdown', 'Triceps Pushdown', 'triceps', 'cable'],
  ['pushdown-rope', 'Triceps Rope Pushdown', 'triceps', 'cable'],
  ['overhead-ext', 'Overhead Triceps Extension (Cable)', 'triceps', 'cable'],
  ['skullcrusher', 'Skullcrusher (Barbell)', 'triceps', 'barbell'],
  ['close-bench', 'Close Grip Bench Press', 'triceps', 'barbell'],
  ['dips-tri', 'Triceps Dip', 'triceps', 'bodyweight', 'bw'],
  ['kickback', 'Triceps Kickback (Dumbbell)', 'triceps', 'dumbbell'],

  ['wrist-curl', 'Wrist Curl', 'forearms', 'dumbbell'],
  ['reverse-curl', 'Reverse Curl (Barbell)', 'forearms', 'barbell'],

  ['squat-bb', 'Squat (Barbell)', 'quads', 'barbell'],
  ['front-squat', 'Front Squat', 'quads', 'barbell'],
  ['squat-smith', 'Squat (Smith Machine)', 'quads', 'machine'],
  ['hack-squat', 'Hack Squat (Machine)', 'quads', 'machine'],
  ['leg-press', 'Leg Press (Machine)', 'quads', 'machine'],
  ['leg-ext', 'Leg Extension (Machine)', 'quads', 'machine'],
  ['goblet', 'Goblet Squat', 'quads', 'dumbbell'],
  ['lunge-db', 'Lunge (Dumbbell)', 'quads', 'dumbbell'],
  ['bulgarian', 'Bulgarian Split Squat', 'quads', 'dumbbell'],

  ['rdl-bb', 'Romanian Deadlift (Barbell)', 'hamstrings', 'barbell'],
  ['rdl-db', 'Romanian Deadlift (Dumbbell)', 'hamstrings', 'dumbbell'],
  ['leg-curl-lying', 'Lying Leg Curl (Machine)', 'hamstrings', 'machine'],
  ['leg-curl-seated', 'Seated Leg Curl (Machine)', 'hamstrings', 'machine'],

  ['hip-thrust', 'Hip Thrust (Barbell)', 'glutes', 'barbell'],
  ['glute-kickback', 'Glute Kickback (Cable)', 'glutes', 'cable'],
  ['abductor', 'Hip Abduction (Machine)', 'glutes', 'machine'],
  ['adductor', 'Hip Adduction (Machine)', 'glutes', 'machine'],

  ['calf-standing', 'Standing Calf Raise', 'calves', 'machine'],
  ['calf-seated', 'Seated Calf Raise', 'calves', 'machine'],
  ['calf-press', 'Calf Press (Machine)', 'calves', 'machine'],

  ['crunch', 'Crunch', 'core', 'bodyweight', 'bw'],
  ['crunch-cable', 'Cable Crunch', 'core', 'cable'],
  ['crunch-m', 'Crunch (Machine)', 'core', 'machine'],
  ['leg-raise', 'Hanging Leg Raise', 'core', 'bodyweight', 'bw'],
  ['russian-twist', 'Russian Twist', 'core', 'bodyweight', 'bw'],
  ['ab-wheel', 'Ab Wheel', 'core', 'other', 'bw'],
  ['plank', 'Plank', 'core', 'bodyweight', 'time'],
  ['side-plank', 'Side Plank', 'core', 'bodyweight', 'time'],

  ['treadmill', 'Treadmill', 'cardio', 'machine', 'time'],
  ['bike', 'Cycling', 'cardio', 'machine', 'time'],
  ['elliptical', 'Elliptical Trainer', 'cardio', 'machine', 'time'],
  ['rowing', 'Rowing Machine', 'cardio', 'machine', 'time'],
  ['jump-rope', 'Jump Rope', 'cardio', 'other', 'time']
].map(([id, name, muscle, equipment, type = 'wr', alias = '']) => ({ id, name, muscle, equipment, type, alias }));
