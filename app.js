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

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const videoId = getVideoId(input.value);
  if (!videoId) {
    message.textContent = 'Please enter a valid YouTube video link.';
    message.classList.add('error');
    input.focus();
    return;
  }
  message.textContent = 'Enjoy your video.';
  message.classList.remove('error');
  player.src = `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&playsinline=1`;
  emptyState.hidden = true;
  playerFrame.hidden = false;
  document.querySelector('#player-section').scrollIntoView({ behavior: 'smooth', block: 'center' });
});

input.addEventListener('input', () => {
  message.classList.remove('error');
  message.textContent = 'Works with youtube.com and youtu.be links.';
});
