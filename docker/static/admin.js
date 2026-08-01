let library = {};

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

  document.getElementById('uploadForm').addEventListener('submit', uploadFile);
  document.getElementById('createCategoryForm').addEventListener('submit', createCategory);
  document.getElementById('createUserForm').addEventListener('submit', createUser);
  loadData();
  loadUsers();
});

async function loadData() {
  try {
    const res = await fetch('/api/check-admin');
    if (!res.ok || !(await res.json()).is_admin) {
      window.location.href = '/music.html';
      return;
    }
  } catch {
    window.location.href = '/music.html';
    return;
  }
  try {
    const res = await fetch('/api/tracks');
    library = await res.json();
    populateCategories();
    renderTrackList();
    document.getElementById('loading').style.display = 'none';
  } catch (err) {
    console.error('Load error:', err);
  }
}

function populateCategories() {
  const select = document.getElementById('uploadCategory');
  select.innerHTML = '<option value="">Выберите категорию...</option>';
  Object.keys(library).forEach(cat => {
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = cat;
    select.appendChild(opt);
  });
}

async function uploadFile(e) {
  e.preventDefault();
  const formData = new FormData();
  const fileInput = document.getElementById('fileInput');
  const category = document.getElementById('uploadCategory').value;
  if (!category || !fileInput.files[0]) return;
  formData.append('file', fileInput.files[0]);
  formData.append('category', category);
  const status = document.getElementById('uploadStatus');
  status.textContent = 'Загрузка...';
  status.className = 'status-msg';
  try {
    const res = await fetch('/api/upload', { method: 'POST', body: formData });
    const data = await res.json();
    if (res.ok) {
      status.textContent = data.message || 'Загружено';
      status.className = 'status-msg success';
      fileInput.value = '';
      loadData();
    } else {
      status.textContent = data.error || 'Ошибка';
      status.className = 'status-msg error';
    }
  } catch {
    status.textContent = 'Ошибка сети';
    status.className = 'status-msg error';
  }
}

async function createCategory(e) {
  e.preventDefault();
  const name = document.getElementById('newCategoryName').value.trim();
  if (!name) return;
  const status = document.getElementById('createStatus');
  try {
    const res = await fetch('/api/category', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    if (res.ok) {
      status.textContent = data.message || 'Создана';
      status.className = 'status-msg success';
      document.getElementById('newCategoryName').value = '';
      loadData();
    } else {
      status.textContent = data.error || 'Ошибка';
      status.className = 'status-msg error';
    }
  } catch {
    status.textContent = 'Ошибка сети';
    status.className = 'status-msg error';
  }
}

async function deleteTrack(token) {
  if (!confirm('Удалить этот трек?')) return;
  const status = document.getElementById('deleteStatus');
  try {
    const res = await fetch(`/api/delete/${encodeURIComponent(token)}`, { method: 'DELETE' });
    const data = await res.json();
    if (res.ok) {
      status.textContent = data.message || 'Удалено';
      status.className = 'status-msg success';
      loadData();
    } else {
      status.textContent = data.error || 'Ошибка';
      status.className = 'status-msg error';
    }
  } catch {
    status.textContent = 'Ошибка сети';
    status.className = 'status-msg error';
  }
}

async function deleteCategory(name) {
  if (!confirm(`Удалить категорию "${name}" со всеми треками?`)) return;
  const status = document.getElementById('deleteStatus');
  try {
    const res = await fetch(`/api/category/${encodeURIComponent(name)}`, { method: 'DELETE' });
    const data = await res.json();
    if (res.ok) {
      status.textContent = data.message || 'Удалена';
      status.className = 'status-msg success';
      loadData();
    } else {
      status.textContent = data.error || 'Ошибка';
      status.className = 'status-msg error';
    }
  } catch {
    status.textContent = 'Ошибка сети';
    status.className = 'status-msg error';
  }
}

function renderTrackList() {
  const container = document.getElementById('adminTrackList');
  container.innerHTML = '';
  Object.entries(library).forEach(([category, tracks]) => {
    const catHeader = document.createElement('div');
    catHeader.className = 'admin-category-header';
    catHeader.innerHTML = `${category} <button class="delete-btn" onclick="deleteCategory('${category}')" style="font-size:12px;padding:4px 8px;margin-left:8px;">Удалить категорию</button>`;
    container.appendChild(catHeader);
    tracks.forEach(track => {
      const item = document.createElement('div');
      item.className = 'admin-track-item';
      const info = document.createElement('span');
      info.className = 'track-info';
      info.textContent = track.filename;
      const delBtn = document.createElement('button');
      delBtn.className = 'delete-btn';
      delBtn.textContent = '✕';
      delBtn.onclick = () => deleteTrack(track.token);
      item.appendChild(info);
      item.appendChild(delBtn);
      container.appendChild(item);
    });
  });
}

async function loadUsers() {
  try {
    const res = await fetch('/api/users');
    if (!res.ok) return;
    const users = await res.json();
    const container = document.getElementById('userList');
    container.innerHTML = '';
    users.forEach(user => {
      const item = document.createElement('div');
      item.className = 'user-item';
      const info = document.createElement('span');
      info.className = 'user-info';
      info.textContent = user.username;
      if (user.is_admin) {
        const badge = document.createElement('span');
        badge.className = 'user-badge';
        badge.textContent = 'admin';
        info.appendChild(badge);
      }
      const delBtn = document.createElement('button');
      delBtn.className = 'delete-btn';
      delBtn.textContent = '✕';
      delBtn.onclick = () => deleteUser(user.username);
      item.appendChild(info);
      item.appendChild(delBtn);
      container.appendChild(item);
    });
  } catch {}
}

async function createUser(e) {
  e.preventDefault();
  const username = document.getElementById('newUsername').value.trim();
  const password = document.getElementById('newUserPassword').value;
  const isAdmin = document.getElementById('newUserAdmin').checked;
  if (!username || !password) return;
  const status = document.getElementById('userStatus');
  try {
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, is_admin: isAdmin }),
    });
    const data = await res.json();
    if (res.ok) {
      status.textContent = data.message || 'Создан';
      status.className = 'status-msg success';
      document.getElementById('newUsername').value = '';
      document.getElementById('newUserPassword').value = '';
      document.getElementById('newUserAdmin').checked = false;
      loadUsers();
    } else {
      status.textContent = data.error || 'Ошибка';
      status.className = 'status-msg error';
    }
  } catch {
    status.textContent = 'Ошибка сети';
    status.className = 'status-msg error';
  }
}

async function deleteUser(username) {
  if (!confirm(`Удалить пользователя "${username}"?`)) return;
  const status = document.getElementById('userStatus');
  try {
    const res = await fetch(`/api/users/${encodeURIComponent(username)}`, { method: 'DELETE' });
    const data = await res.json();
    if (res.ok) {
      status.textContent = data.message || 'Удалён';
      status.className = 'status-msg success';
      loadUsers();
    } else {
      status.textContent = data.error || 'Ошибка';
      status.className = 'status-msg error';
    }
  } catch {
    status.textContent = 'Ошибка сети';
    status.className = 'status-msg error';
  }
}
