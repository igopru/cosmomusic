document.addEventListener('DOMContentLoaded', () => {
  const themeSelect = document.getElementById('themeSelect');
  const changePasswordBtn = document.getElementById('changePasswordBtn');
  const revokeSessionsBtn = document.getElementById('revokeSessionsBtn');

  // Загружаем сохранённую тему при открытии страницы
  fetch('/api/theme')
    .then(res => res.json())
    .then(data => {
      if (data.theme) {
        themeSelect.value = data.theme;
        applyTheme(data.theme);
      }
    });

  // Сохраняем тему
  themeSelect.addEventListener('change', async () => {
    const selectedTheme = themeSelect.value;

    const response = await fetch('/api/theme', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ theme: selectedTheme })
    });

    const result = await response.json();
    if (response.ok) {
      applyTheme(selectedTheme);
      alert(result.message);
    } else {
      alert("Ошибка: " + result.message);
    }
  });

  // Смена пароля
  changePasswordBtn.addEventListener('click', async () => {
    const oldPass = prompt("Введите старый пароль:");
    const newPass = prompt("Введите новый пароль:");
    const confirmPass = prompt("Подтвердите новый пароль:");

    if (!oldPass || !newPass || !confirmPass) return;

    if (newPass !== confirmPass) {
      alert("Пароли не совпадают");
      return;
    }

    const response = await fetch('/api/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ old_password: oldPass, new_password: newPass })
    });

    const result = await response.json();
    if (response.ok) {
      alert("Пароль изменён");
      window.location.href = '/login';
    } else {
      alert("Ошибка: " + result.message);
    }
  });

  // Отзыв всех сессий
  revokeSessionsBtn.addEventListener('click', async () => {
    if (!confirm("Вы уверены, что хотите разлогинить все устройства?")) return;

    const response = await fetch('/api/revoke-sessions', {
      method: 'POST'
    });

    const result = await response.json();
    if (response.ok) {
      alert("Все сессии отозваны");
      window.location.href = '/login';
    } else {
      alert("Ошибка: " + result.message);
    }
  });
});

// Применение темы на лету
function applyTheme(theme) {
  document.body.classList.remove('light-theme', 'dark-theme');
  if (theme === 'light') {
    document.body.classList.add('light-theme');
  } else {
    document.body.classList.add('dark-theme');
  }
}