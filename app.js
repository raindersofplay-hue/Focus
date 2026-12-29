// Paste your Firebase Realtime Database URL between the quotes (no slash at the end).
const DB_URL = 'https://focus-68efc-default-rtdb.europe-west1.firebasedatabase.app';

const form = document.querySelector('#video-form');
const input = document.querySelector('#youtube-url');
const message = document.querySelector('#message');
const emptyState = document.querySelector('#empty-state');
const playerFrame = document.querySelector('#player-frame');
const player = document.querySelector('#youtube-player');

function getVideoId(raw) {
  let url;
  try { url = new URL(raw.trim()); } catch { return null; }
  const host = url.hostname.replace(/^www\./, '').replace(/^m\./, '').toLowerCase();
  let id = null;
  if (host === 'youtu.be') {
    id = url.pathname.split('/').filter(Boolean)[0];
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (url.pathname === '/watch') id = url.searchParams.get('v');
    else {
      const parts = url.pathname.split('/').filter(Boolean);
      if (['embed', 'shorts', 'live', 'v'].includes(parts[0])) id = parts[1];
    }
  }
  return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
}

const sendBtn = document.querySelector('#send');
const codeForm = document.querySelector('#code-form');
const codeInput = document.querySelector('#code');
const list = document.querySelector('#list');
const listStatus = document.querySelector('#list-status');
let code = '';
let stream;
try { code = localStorage.getItem('focus-code') || ''; } catch {}

function say(text, isError) {
  message.textContent = text;
  message.classList.toggle('error', Boolean(isError));
}

function readLink() {
  const id = getVideoId(input.value);
  if (!id) { say('Please enter a valid YouTube video link.', true); input.focus(); }
  return id;
}

// أداة يوتيوب الرسمية: يتبدل الفيديو دون إعادة تحميل المشغل كله
const api = document.createElement('script');
api.src = 'https://www.youtube.com/iframe_api';
document.head.append(api);
let widget, ready;

function play(id) {
  if (ready) ready.loadVideoById(id);
  else {
    player.src = `https://www.youtube.com/embed/${id}?rel=0&playsinline=1&autoplay=1&enablejsapi=1`;
    if (!widget && window.YT && YT.Player) widget = new YT.Player(player, { events: { onReady: (e) => { ready = e.target; } } });
  }
  emptyState.hidden = true;
  playerFrame.hidden = false;
  document.querySelector('#player-section').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

const dbPath = (id) => `${DB_URL}/rooms/${code}${id ? '/' + id : ''}.json`;

async function request(id, options) {
  const res = await fetch(dbPath(id), options);
  if (!res.ok) throw new Error(res.status);
  return res.json();
}

function button(className, text, onClick) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = className;
  el.textContent = text;
  el.onclick = onClick;
  return el;
}

function card(id) {
  const item = document.createElement('li');
  const thumb = button('thumb', '', () => play(id));
  thumb.setAttribute('aria-label', 'Play video');
  const img = document.createElement('img');
  img.src = `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
  img.alt = '';
  thumb.append(img);
  item.append(thumb, button('remove', 'Remove', async () => {
    const old = videos[id];
    setVideo(id); // يختفي فوراً
    try { await request(id, { method: 'DELETE' }); }
    catch { setVideo(id, old); listStatus.textContent = 'Could not remove the video.'; }
  }));
  return item;
}

let videos = {};

function render() {
  const ids = Object.entries(videos).sort((a, b) => b[1] - a[1])
    .map(([id]) => id).filter((id) => /^[\w-]{11}$/.test(id));
  list.replaceChildren(...ids.map(card));
  try { localStorage.setItem('focus-list-' + code, JSON.stringify(videos)); } catch {}
  listStatus.textContent = ids.length ? '' : 'No videos yet. Send one from your phone.';
}

function setVideo(id, value) {
  if (value === undefined || value === null) delete videos[id];
  else videos[id] = value;
  render();
}

// يستعمل البيانات القادمة مع الحدث مباشرة، دون طلب ثانٍ
function onChange(event) {
  const { path, data } = JSON.parse(event.data);
  const id = path.slice(1);
  if (id) return setVideo(id, data);
  if (event.type === 'patch') Object.entries(data).forEach(([key, value]) => setVideo(key, value));
  else videos = data || {};
  render();
}

function connect() {
  if (stream) stream.close();
  videos = {};
  list.replaceChildren();
  if (!DB_URL) { listStatus.textContent = 'Setup needed: add your database URL in app.js.'; return; }
  if (!code) { listStatus.textContent = 'Save the same code on all your devices.'; return; }
  listStatus.textContent = 'Loading…';
  // آخر قائمة محفوظة تظهر فوراً قبل رد الخادم
  try { videos = JSON.parse(localStorage.getItem('focus-list-' + code)) || {}; } catch {}
  if (Object.keys(videos).length) render();
  stream = new EventSource(dbPath());
  stream.addEventListener('put', onChange);
  stream.addEventListener('patch', onChange);
  stream.onerror = () => {
    if (stream.readyState === EventSource.CLOSED) listStatus.textContent = 'Could not load videos. Check the database URL and rules.';
  };
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const id = readLink();
  if (!id) return;
  say('Enjoy your video.');
  play(id);
});

sendBtn.addEventListener('click', async () => {
  const id = readLink();
  if (!id) return;
  if (!DB_URL || !code) { say(DB_URL ? 'Save a device code below first.' : 'Setup needed: add your database URL in app.js.', true); return; }
  const old = videos[id];
  input.value = '';
  say('Sending…');
  setVideo(id, Date.now()); // يظهر فوراً
  try {
    await request(id, { method: 'PUT', body: JSON.stringify(Date.now()) });
    say('Sent to your devices.');
  } catch {
    setVideo(id, old);
    input.value = `https://youtu.be/${id}`;
    say('Could not send. Check your connection and database rules.', true);
  }
});

codeForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const value = codeInput.value.trim();
  if (!/^[\w-]{8,40}$/.test(value)) { listStatus.textContent = 'Use 8 to 40 English letters, numbers, - or _.'; return; }
  code = value;
  try { localStorage.setItem('focus-code', code); } catch {}
  connect();
});

input.addEventListener('input', () => say('Works with youtube.com and youtu.be links.'));
codeInput.value = code;
connect();

// A video shared from the YouTube app arrives as ?url= or ?text=. Send it right away.
const params = new URLSearchParams(location.search);
const links = [params.get('url'), params.get('text'), params.get('title')].join(' ').match(/https?:\/\/\S+/g) || [];
const sharedId = links.map(getVideoId).find(Boolean);
if (location.search) history.replaceState(null, '', location.pathname);
if (sharedId) {
  input.value = `https://youtu.be/${sharedId}`;
  sendBtn.click();
}
// هذه الخدمة لازمة للأندرويد فقط، وتبطئ فتح الصفحة على ويندوز
if ('serviceWorker' in navigator) {
  if (navigator.userAgent.includes('Windows')) navigator.serviceWorker.getRegistrations().then((all) => all.forEach((r) => r.unregister()));
  else navigator.serviceWorker.register('sw.js').catch(() => {});
}
