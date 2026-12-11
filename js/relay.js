// ערוץ בין הטלפון למסך חדר הכושר, דרך שרתי הודעות ציבוריים (MQTT מעל WebSocket).
// עובד מכל רשת (Wi-Fi או סלולרי), כי שני הצדדים רק מתחברים החוצה לשרת.
// משתמשים בשני שרתים במקביל: אם אחד נופל, השני ממשיך. ההודעות מוצפנות לפי קוד החיבור.
const RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];

const utf8 = new TextEncoder();
const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');

// מקוד החיבור גוזרים את שם הערוץ ואת מפתח ההצפנה
async function relayKeys(code) {
  const base = await crypto.subtle.importKey('raw', utf8.encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: utf8.encode('pump-relay-v1'), iterations: 100000 }, base, 384));
  return {
    topic: 'pump-app/' + Array.from(bits.slice(0, 16), b => b.toString(16).padStart(2, '0')).join(''),
    key: await crypto.subtle.importKey('raw', bits.slice(16), 'AES-GCM', false, ['encrypt', 'decrypt'])
  };
}

// חבילות MQTT: רק מה שצריך (התחברות, הרשמה לערוץ, שליחה ו"דופק")
function mqttPacket(type, body) {
  const head = [type];
  let n = body.length;
  do { head.push((n % 128) | (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n);
  const out = new Uint8Array(head.length + body.length);
  out.set(head);
  out.set(body, head.length);
  return out;
}
const mqttString = s => { const b = utf8.encode(s); return [b.length >> 8, b.length & 255, ...b]; };

function brokerSocket(url, topic, onPayload, onChange) {
  let ws, timer, ping, retry = 0, lastData = 0, closed = false;
  const me = { ready: false };
  const setReady = v => { if (me.ready !== v) { me.ready = v; onChange(); } };

  function drop(delay) {
    clearTimeout(timer);
    clearInterval(ping);
    if (ws) { ws.onmessage = ws.onclose = ws.onerror = ws.onopen = null; ws.close(); ws = null; }
    setReady(false);
    if (!closed) timer = setTimeout(open, delay ?? Math.min(10000, 1000 * 2 ** retry++));
  }

  function open() {
    let buf = new Uint8Array(0);
    ws = new WebSocket(url, 'mqtt');
    ws.binaryType = 'arraybuffer';
    timer = setTimeout(() => drop(), 10000);
    ws.onopen = () => ws.send(mqttPacket(0x10, [...mqttString('MQTT'), 4, 2, 0, 30, ...mqttString('pump-' + randomId())]));
    ws.onclose = ws.onerror = () => drop();
    ws.onmessage = e => {
      lastData = Date.now();
      const chunk = new Uint8Array(e.data), joined = new Uint8Array(buf.length + chunk.length);
      joined.set(buf);
      joined.set(chunk, buf.length);
      buf = joined;
      // הודעה אחת יכולה להגיע בחלקים, וגם כמה הודעות יחד
      while (buf.length >= 2) {
        let len = 0, mult = 1, i = 1, byte;
        do {
          if (i >= buf.length) return;
          byte = buf[i++];
          len += (byte & 127) * mult;
          mult *= 128;
        } while (byte & 128);
        if (buf.length < i + len) return;
        const type = buf[0] >> 4, body = buf.slice(i, i + len);
        buf = buf.slice(i + len);
        if (type === 2) { // אישור התחברות
          if (body[1] !== 0) return drop();
          ws.send(mqttPacket(0x82, [0, 1, ...mqttString(topic), 0]));
        } else if (type === 9) { // אישור הרשמה לערוץ
          clearTimeout(timer);
          retry = 0;
          clearInterval(ping);
          ping = setInterval(() => {
            if (Date.now() - lastData > 40000) return drop(0); // חיבור מת שלא דיווח על זה
            ws.send(new Uint8Array([0xc0, 0]));
          }, 15000);
          setReady(true);
        } else if (type === 3) { // הודעה
          onPayload(body.slice(2 + (body[0] << 8 | body[1])));
        }
      }
    };
  }

  me.publish = (to, payload) => { if (me.ready) ws.send(mqttPacket(0x30, [...mqttString(to), ...payload])); };
  me.restart = () => { retry = 0; drop(0); };
  me.close = () => { closed = true; drop(); };
  open();
  return me;
}

// listen / send: הכיוון ('up' מהטלפון למסך, 'down' מהמסך לטלפון)
function openRelay({ code, listen, send, onMessage, onState }) {
  let sockets = [], keys, closed = false;
  const seen = []; // אותה הודעה מגיעה משני השרתים; מטפלים בה פעם אחת
  let chain = relayKeys(code).then(k => {
    if (closed) return;
    keys = k;
    sockets = RELAYS.map(url => brokerSocket(url, `${k.topic}/${listen}`, receive, () => onState?.(isOpen())));
  });
  const isOpen = () => sockets.some(s => s.ready);

  async function receive(payload) {
    try {
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: payload.slice(0, 12) }, keys.key, payload.slice(12));
      const { mid, msg } = JSON.parse(new TextDecoder().decode(plain));
      if (closed || seen.includes(mid)) return;
      seen.push(mid);
      if (seen.length > 200) seen.shift();
      onMessage(msg);
    } catch (_) { /* הודעה שלא הוצפנה בקוד שלנו */ }
  }

  return {
    isOpen,
    send(msg) {
      // בשרשרת, כדי שההודעות יישלחו לפי הסדר
      chain = chain.then(async () => {
        if (!isOpen()) return;
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, keys.key,
          utf8.encode(JSON.stringify({ mid: randomId(), msg }))));
        const payload = new Uint8Array(12 + data.length);
        payload.set(iv);
        payload.set(data, 12);
        sockets.forEach(s => s.publish(`${keys.topic}/${send}`, payload));
      }).catch(() => {});
    },
    // אחרי שהטלפון ישן: לא סומכים על החיבורים הישנים
    wake() { sockets.forEach(s => s.restart()); },
    close() {
      chain = chain.then(() => { closed = true; sockets.forEach(s => s.close()); });
    }
  };
}
