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

function play(id) {
  player.src = `https://www.youtube.com/embed/${id}?rel=0&playsinline=1&autoplay=1`;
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
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

// ===== تبويب الملفات: من الهاتف إلى الحاسوب بنفس رمز الجهاز =====
const MAX_MB = 20;
const CHUNK = 768 * 1024; // الملف يُرسل على أجزاء
const filesUrl = (rest = '') => `${DB_URL}/rooms/${code}-files${rest}.json`;
const chunkUrl = (rest) => `${DB_URL}/rooms/${code}-chunks/${rest}.json`;

async function db(url, method = 'GET', body) {
  const res = await fetch(url, { method, body });
  if (!res.ok) throw new Error(res.status === 401 ? 'Firebase rules blocked it' : `Error ${res.status}`);
  return method === 'GET' ? res.json() : null;
}

const toBase64 = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result.split(',')[1] || '');
  reader.onerror = reject;
  reader.readAsDataURL(blob);
});

const page = document.querySelector('main');
const videoParts = page.querySelectorAll(':scope > section');
const tabs = document.createElement('nav');
tabs.className = 'tabs';
const videosTab = button('tab', 'Videos', () => showTab(false));
const filesTab = button('tab', 'Files', () => showTab(true));
tabs.append(videosTab, filesTab);
page.querySelector('.topbar').after(tabs);

const panel = document.createElement('section');
panel.className = 'files-panel';
panel.innerHTML = '<h2>Files</h2><label class="tab on">SEND FILES<input type="file" multiple hidden></label><p class="message" role="status"></p><ul></ul>';
page.querySelector('footer').before(panel);
const picker = panel.querySelector('input');
const fileList = panel.querySelector('ul');
const note = (text) => { panel.querySelector('p').textContent = text; };

const style = document.createElement('style');
style.textContent = '.tabs{display:flex;justify-content:center;gap:8px;margin:16px 0}.tab{font:inherit;color:inherit;background:none;border:1px solid #fff3;border-radius:99px;padding:9px 24px;cursor:pointer;display:inline-block}.tab.on{background:#fff;color:#0b0d12}.files-panel{text-align:center;min-height:50vh;padding:24px 0}.files-panel ul{list-style:none;padding:0;max-width:640px;margin:16px auto}.files-panel li{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:12px 0;border-bottom:1px solid #fff2}.files-panel li span{flex:1;min-width:160px;text-align:start;overflow-wrap:anywhere}';
document.head.append(style);

function showTab(isFiles) {
  videoParts.forEach((el) => { el.style.display = isFiles ? 'none' : ''; });
  panel.style.display = isFiles ? '' : 'none';
  videosTab.classList.toggle('on', !isFiles);
  filesTab.classList.toggle('on', isFiles);
}

picker.addEventListener('change', async () => {
  const chosen = [...picker.files];
  picker.value = '';
  if (!code) return note('Save a device code in the Videos tab first.');
  for (const file of chosen) {
    if (file.size > MAX_MB * 1048576) { note(`${file.name}: too big (max ${MAX_MB} MB).`); continue; }
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const parts = Math.ceil(file.size / CHUNK);
    try {
      for (let i = 0; i < parts; i++) {
        note(`Sending ${file.name}… ${Math.round((i / parts) * 100)}%`);
        const data = await toBase64(file.slice(i * CHUNK, (i + 1) * CHUNK));
        await db(`${chunkUrl(`${id}/${i}`)}?print=silent`, 'PUT', JSON.stringify(data));
      }
      const info = { name: file.name, size: file.size, type: file.type, parts, time: Date.now() };
      await db(`${filesUrl('/' + id)}?print=silent`, 'PUT', JSON.stringify(info));
      note(`Sent ${file.name}.`);
    } catch (error) {
      note(`Could not send ${file.name}: ${error.message}`);
      db(chunkUrl(id), 'DELETE').catch(() => {});
    }
  }
});

async function saveFile(id, f) {
  const pieces = [];
  for (let i = 0; i < f.parts; i++) {
    note(`Downloading ${f.name}… ${Math.round((i / f.parts) * 100)}%`);
    const text = atob(await db(chunkUrl(`${id}/${i}`)));
    pieces.push(Uint8Array.from(text, (c) => c.charCodeAt(0)));
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob(pieces, { type: f.type || 'application/octet-stream' }));
  link.download = f.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 600000);
  note(`${f.name} is ready.`);
}

async function deleteFile(id) {
  await db(filesUrl('/' + id), 'DELETE');
  await db(chunkUrl(id), 'DELETE');
}

let files = {};
let fileStream;

function renderFiles() {
  const ids = Object.keys(files).sort((a, b) => files[b].time - files[a].time);
  filesTab.textContent = ids.length ? `Files (${ids.length})` : 'Files';
  fileList.replaceChildren(...ids.map((id) => {
    const f = files[id];
    const row = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = `${f.name} · ${(f.size / 1048576).toFixed(1)} MB`;
    const fail = (error) => note(`Failed: ${error.message}`);
    row.append(name,
      button('remove', 'Download', () => saveFile(id, f).catch(fail)),
      button('remove', 'Delete', () => deleteFile(id).catch(fail)));
    return row;
  }));
}

function connectFiles() {
  if (fileStream) fileStream.close();
  files = {};
  renderFiles();
  note(code ? '' : 'Save a device code in the Videos tab first.');
  if (!code) return;
  fileStream = new EventSource(filesUrl());
  fileStream.addEventListener('put', (event) => {
    const { path, data } = JSON.parse(event.data);
    const id = path.slice(1);
    if (!id) files = data || {};
    else if (data) files[id] = data;
    else delete files[id];
    renderFiles();
  });
}

codeForm.addEventListener('submit', connectFiles);
showTab(false);
connectFiles();
