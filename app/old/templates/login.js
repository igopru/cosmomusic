// script.js
document.getElementById('loginForm').addEventListener('submit', function (e) {
  e.preventDefault();

  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;

  // Пример отправки данных на сервер
  fetch('/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ email, password })
  })
  .then(response => {
    if (response.redirected) {
      window.location.href = response.url; // например, редирект на /profile
    } else {
      return response.text().then(text => {
        alert(text); // показываем ошибку
      });
    }
  })
  .catch(error => {
    console.error('Ошибка:', error);
    alert('Не удалось выполнить вход');
  });
});
// login.js

document.addEventListener('DOMContentLoaded', () => {
  const themeToggle = document.getElementById('themeToggle');
  const body = document.body;

  // Проверяем сохранённую тему в localStorage
  const savedTheme = localStorage.getItem('theme');

  if (savedTheme === 'light') {
    body.classList.add('light-theme');
    themeToggle.textContent = 'Тёмная тема';
  } else {
    // По умолчанию тёмная тема
    body.classList.remove('light-theme');
    themeToggle.textContent = 'Светлая тема';
  }

  themeToggle.addEventListener('click', () => {
    body.classList.toggle('light-theme');

    if (body.classList.contains('light-theme')) {
      localStorage.setItem('theme', 'light');
      themeToggle.textContent = 'Тёмная тема';
    } else {
      localStorage.setItem('theme', 'dark');
      themeToggle.textContent = 'Светлая тема';
    }
  });
});

document.getElementById('loginForm').addEventListener('submit', async function (e) {
    e.preventDefault();

    const formData = new FormData(this);
    const data = {};
    for (const [key, value] of formData.entries()) {
        data[key] = value;
    }

    const response = await fetch('/login', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: new URLSearchParams(data).toString()
    });

    if (!response.ok) {
        const text = await response.text();
        alert(text);
        return;
    }

    window.location.href = '/music.html?' + new URLSearchParams({
        username: data.email
    }).toString();
});
