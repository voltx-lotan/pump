// פירוק קישור יוטיוב, משותף לטלפון ולמסך חדר הכושר.
// מזהה את כל הצורות הנפוצות (watch, youtu.be, shorts, live, embed, רשימת השמעה), גם באמצע טקסט.
function youtubeRef(text) {
  const s = String(text ?? '');
  const m = s.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:\S*?&)?v=|shorts\/|live\/|embed\/(?!videoseries)))([\w-]{11})/);
  const l = s.match(/youtu(?:\.be|be(?:-nocookie)?\.com)\/\S*?[?&]list=([\w-]+)/);
  const id = m ? m[1] : '';
  // "לצפייה בהמשך" ו"סרטונים שאהבתי" פרטיים ולא נפתחים במסך: מציגים רק את הסרטון עצמו
  const list = l && !/^(WL|LL)$/.test(l[1]) ? l[1] : '';
  if (!id && !list) return null;
  const url = id
    ? `https://www.youtube.com/watch?v=${id}${list ? `&list=${list}` : ''}`
    : `https://www.youtube.com/playlist?list=${list}`;
  return { id, list, url };
}
