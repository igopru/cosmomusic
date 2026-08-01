let library = {};
let currentQueue = [];
let currentTrackIndex = -1;
let isShuffled = false;
let originalOrder = {};
let isAdmin = false;

const audioPlayer = document.getElementById('audioPlayer');
const coverImage = document.getElementById('coverImage');
const trackNameEl = document.getElementById('trackName');

document.addEventListener('DOMContentLoaded', () => {
  const themeBtn = document.getElementById('themeToggleBtn');
  const savedTheme = localStorage.getItem('theme') || 'dark';
  if (savedTheme === 'light') {
    document.body.classList.add('light-theme');
    themeBtn.textContent = '🌙';
  } else {
    document.body.classList.remove('light-theme');
    themeBtn.textContent = '☀️';
  }
  themeBtn.addEventListener('click', () => {
    document.body.classList.toggle('light-theme');
    const isLight = document.body.classList.contains('light-theme');
    localStorage.setItem('theme', isLight ? 'light' : 'dark');
    themeBtn.textContent = isLight ? '🌙' : '☀️';
  });
  loadCover();
  checkAdmin();
  loadTracks();
});

audioPlayer.addEventListener('ended', playNextTrack);
audioPlayer.addEventListener('timeupdate', () => {
  if ('mediaSession' in navigator && audioPlayer.duration) {
    navigator.mediaSession.setPositionState({
      duration: audioPlayer.duration,
      position: audioPlayer.currentTime,
      playbackRate: audioPlayer.playbackRate,
    });
  }
});
audioPlayer.addEventListener('pause', () => {
  if ('mediaSession' in navigator) {
    navigator.mediaSession.setPositionState(null);
  }
});

document.getElementById('categorySelect').addEventListener('change', (e) => {
  renderLibrary(e.target.value || null);
});

async function loadCover() {
  try {
    const res = await fetch('/api/cover');
    if (res.ok) {
      const blob = await res.blob();
      coverImage.src = URL.createObjectURL(blob);
    } else {
      coverImage.src = '';
    }
  } catch {
    coverImage.src = '';
  }
}

async function checkAdmin() {
  try {
    const res = await fetch('/api/check-admin');
    if (res.ok) {
      const data = await res.json();
      isAdmin = data.is_admin;
      const link = document.getElementById('adminLink');
      if (link) link.style.display = isAdmin ? 'flex' : 'none';
    }
  } catch {}
}

async function loadTracks() {
  try {
    const res = await fetch('/api/tracks');
    if (res.status === 401) {
      window.location.href = '/';
      return;
    }
    if (!res.ok) throw new Error('Network error');
    const data = await res.json();
    library = data;
    originalOrder = structuredClone(data);
    populateCategories();
    renderLibrary();
    document.getElementById('loading').style.display = 'none';
  } catch (err) {
    console.error('Load error:', err);
  }
}

function populateCategories() {
  const select = document.getElementById('categorySelect');
  select.innerHTML = '<option value="">Все категории</option>';
  Object.keys(library).forEach(category => {
    const option = document.createElement('option');
    option.value = category;
    option.textContent = category;
    select.appendChild(option);
  });
}

function renderLibrary(category = null) {
  const container = document.getElementById('playlist-container');
  container.innerHTML = '';
  if (category) {
    renderSingleCategory(container, category);
  } else {
    renderAllCategories(container);
  }
}

function renderSingleCategory(container, category) {
  const tracks = library[category] || [];
  if (!tracks.length) return;
  container.appendChild(createGenreElement(category, tracks));
}

function renderAllCategories(container) {
  Object.entries(library).forEach(([category, tracks]) => {
    if (tracks.length) {
      container.appendChild(createGenreElement(category, tracks));
    }
  });
}

function createGenreElement(category, tracks) {
  const genreDiv = document.createElement('div');
  genreDiv.className = 'genre';
  const header = document.createElement('h2');
  header.textContent = category;
  genreDiv.appendChild(header);
  tracks.forEach((track, index) => {
    genreDiv.appendChild(createTrackElement(category, track, index));
  });
  return genreDiv;
}

function createTrackElement(category, track, index) {
  const trackDiv = document.createElement('div');
  trackDiv.className = 'track-item';
  const num = extractNumber(track.filename);
  const displayName = num !== Infinity ? `${num}. ${track.filename.replace(/^\d+[\s._-]*/, '')}` : track.filename;
  trackDiv.textContent = displayName;
  trackDiv.dataset.token = track.token;
  trackDiv.onclick = () => playTrack(category, index);
  return trackDiv;
}

function playCategory() {
  const category = document.getElementById('categorySelect').value;
  if (!category || !library[category]) return;
  currentQueue = [...library[category]];
  currentTrackIndex = 0;
  isShuffled = false;
  document.getElementById('shuffleBtn').textContent = '🔀';
  playCurrentTrack(category);
}

function toggleShuffle() {
  const category = document.getElementById('categorySelect').value;
  if (!category || !library[category]) return;
  isShuffled = !isShuffled;
  library[category] = isShuffled
    ? shuffleArray([...library[category]])
    : [...originalOrder[category]];
  if (currentTrackIndex !== -1) {
    currentTrackIndex = library[category].findIndex(
      track => track.token === currentQueue[currentTrackIndex]?.token
    );
  }
  currentQueue = [...library[category]];
  renderLibrary(category);
  document.getElementById('shuffleBtn').textContent = isShuffled ? '🔀✓' : '🔀';
}

function sortTracks() {
  const category = document.getElementById('categorySelect').value;
  if (!category || !library[category]) return;
  library[category] = [...library[category]].sort((a, b) => {
    const numA = extractNumber(a.filename);
    const numB = extractNumber(b.filename);
    return numA - numB;
  });
  if (currentTrackIndex !== -1) {
    currentTrackIndex = library[category].findIndex(
      track => track.token === currentQueue[currentTrackIndex]?.token
    );
  }
  currentQueue = [...library[category]];
  renderLibrary(category);
}

function playTrack(category, index) {
  currentQueue = [...library[category]];
  currentTrackIndex = index;
  playCurrentTrack(category);
}

function playCurrentTrack(category) {
  if (currentTrackIndex < 0 || currentTrackIndex >= currentQueue.length) return;
  const track = currentQueue[currentTrackIndex];
  const activeTrack = document.querySelector(`.track-item[data-token="${track.token}"]`);
  document.querySelectorAll('.track-item').forEach(item => item.classList.remove('active'));
  if (activeTrack) {
    activeTrack.classList.add('active');
    activeTrack.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  const encodedToken = encodeURIComponent(track.token);
  audioPlayer.src = `/music/${encodedToken}`;
  audioPlayer.play().catch(err => console.error('Play error:', err));
  trackNameEl.textContent = track.filename;
  updateMediaSession(track, category);
}

function playNextTrack() {
  if (currentTrackIndex === -1 || currentQueue.length === 0) return;
  currentTrackIndex++;
  if (currentTrackIndex >= currentQueue.length) {
    currentTrackIndex = 0;
  }
  const category = document.getElementById('categorySelect').value;
  playCurrentTrack(category);
}

function playPreviousTrack() {
  if (currentTrackIndex === -1) return;
  currentTrackIndex--;
  if (currentTrackIndex < 0) {
    currentTrackIndex = currentQueue.length - 1;
  }
  const category = document.getElementById('categorySelect').value;
  playCurrentTrack(category);
}

function shuffleArray(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

function extractNumber(filename) {
  const match = filename.match(/(\d+)/);
  return match ? parseInt(match[0], 10) : Infinity;
}

function updateMediaSession(track, category) {
  if (!('mediaSession' in navigator)) return;
  const artwork = [];
  if (coverImage.src) {
    artwork.push({ src: coverImage.src, sizes: '512x512', type: 'image/jpeg' });
  }
  navigator.mediaSession.metadata = new MediaMetadata({
    title: track.filename,
    artist: category,
    album: 'CosmoMusic',
    artwork: artwork,
  });
}

if ('mediaSession' in navigator) {
  navigator.mediaSession.setActionHandler('play', () => audioPlayer.play());
  navigator.mediaSession.setActionHandler('pause', () => audioPlayer.pause());
  navigator.mediaSession.setActionHandler('nexttrack', () => playNextTrack());
  navigator.mediaSession.setActionHandler('previoustrack', () => playPreviousTrack());
}
