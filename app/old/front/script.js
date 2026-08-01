// Глобальные переменные
let library = {};
let currentQueue = [];
let currentTrackIndex = -1;
let isShuffled = false;
let originalOrder = {};
const audioPlayer = document.getElementById('audioPlayer');

document.addEventListener('DOMContentLoaded', () => {
  const themeBtn = document.getElementById('themeToggleBtn');

  // Загружаем сохранённую тему из localStorage
  const savedTheme = localStorage.getItem('theme') || 'dark';
  if (savedTheme === 'light') {
    document.body.classList.add('light-theme');
    themeBtn.textContent = '🌙'; // Или используйте SVG-иконку
  } else {
    document.body.classList.add('dark-theme');
    themeBtn.textContent = '☀️';
  }

  // Переключение темы по клику
  themeBtn.addEventListener('click', () => {
    const isDark = document.body.classList.contains('dark-theme');
    document.body.classList.remove('dark-theme', 'light-theme');

    if (isDark) {
      document.body.classList.add('light-theme');
      localStorage.setItem('theme', 'light');
      themeBtn.textContent = '🌙';
    } else {
      document.body.classList.add('dark-theme');
      localStorage.setItem('theme', 'dark');
      themeBtn.textContent = '☀️';
    }
  });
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


// Инициализация
document.addEventListener('DOMContentLoaded', () => {
    fetch('/api/tracks')
        .then(response => response.json())
        .then(data => {
            library = data;
            originalOrder = structuredClone(data);
            populateCategories();
            renderLibrary();
            document.getElementById('loading').style.display = 'none';
        });
});

// Обработчик выбора категории
document.getElementById('categorySelect').addEventListener('change', (e) => {
    renderLibrary(e.target.value || null);
});

// Функции для работы с категориями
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

// Функции для отображения треков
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
    const genreDiv = createGenreElement(category, tracks);
    container.appendChild(genreDiv);
}

function renderAllCategories(container) {
    Object.entries(library).forEach(([category, tracks]) => {
        if (tracks.length) {
            const genreDiv = createGenreElement(category, tracks);
            container.appendChild(genreDiv);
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
        const trackDiv = createTrackElement(category, track, index);
        genreDiv.appendChild(trackDiv);
    });
    return genreDiv;
}

function createTrackElement(category, track, index) {
    const trackDiv = document.createElement('div');
    trackDiv.className = 'track-item';
    trackDiv.textContent = track.filename;
    trackDiv.dataset.token = track.token; // Используем токен вместо пути
    trackDiv.onclick = () => playTrack(category, index);
    return trackDiv;
}

// Функции воспроизведения
function playCategory() {
    const category = document.getElementById('categorySelect').value;
    if (!category || !library[category]) return;
    currentQueue = [...library[category]];
    currentTrackIndex = 0;
    isShuffled = false;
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

    // Обновляем интерфейс
    document.querySelectorAll('.track-item').forEach(item => item.classList.remove('active'));
    if (activeTrack) {
        activeTrack.classList.add('active');
        activeTrack.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    // Устанавливаем источник для аудиоплеера через токен
    const encodedToken = encodeURIComponent(track.token); // Кодируем токен
    audioPlayer.src = `/music/${encodedToken}`;

    // Пробуем воспроизвести трек
    audioPlayer.play()
        .then(() => {
            console.log('Аудио воспроизводится');
        })
        .catch(error => {
            console.error('Ошибка воспроизведения:', error);
            console.log('Путь к файлу:', audioPlayer.src);
            console.log('MIME-тип:', audioPlayer.type);
        });

    // Обновляем метаданные для Media Session API
    if ('mediaSession' in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({
            title: track.filename,
            artist: 'Исполнитель',
            album: category,
            artwork: [
                { src: 'https://music.rupru.ru/static/cover.jpg', sizes: '256x256' },
                { src: 'https://via.placeholder.com/256', sizes: '256x256' } // Заглушка
            ]
        });
    }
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

// Вспомогательные функции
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

// Media Session API
if ('mediaSession' in navigator) {
    navigator.mediaSession.setActionHandler('play', () => {
        audioPlayer.play();
        console.log('Play через Bluetooth');
    });
    navigator.mediaSession.setActionHandler('pause', () => {
        audioPlayer.pause();
        console.log('Pause через Bluetooth');
    });
    navigator.mediaSession.setActionHandler('nexttrack', () => {
        playNextTrack();
        console.log('Next через Bluetooth');
    });
    navigator.mediaSession.setActionHandler('previoustrack', () => {
    playPreviousTrack();
    console.log('Previous через Bluetooth');
    });
}

function login() {
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;

    fetch('/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
    })
    .then(response => {
        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }
        return response.json();
    })
    .then(data => {
        console.log('Авторизация успешна:', data);
    })
    .catch(error => {
        console.error('Ошибка авторизации:', error);
    });
}

document.getElementById('logoutBtn').addEventListener('click', function () {
    fetch('/logout', { method: 'GET' })
        .then(response => {
            if (response.redirected) {
                window.location.href = response.url; // Перенаправление на /login
            }
        });
});

if (response.redirected) {
    localStorage.removeItem('theme'); // Очистка темы
    window.location.href = response.url;
}

fetch('/api/tracks')
    .then(response => {
        if (response.status === 401) {
            window.location.href = '/login';
        } else if (!response.ok) {
            throw new Error('Ошибка сети');
        }
        return response.json();
    })
    .then(data => {
        // Обработка данных
    });