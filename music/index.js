document.addEventListener('DOMContentLoaded', () => {
  const themeBtn = document.getElementById('themeToggleBtn');
  const body = document.body;

  // Загружаем сохранённую тему из localStorage
  const savedTheme = localStorage.getItem('theme') || 'dark';
  if (savedTheme === 'light') {
    body.classList.add('light-theme');
    themeBtn.textContent = '🌙'; // Можно использовать SVG или текст
  } else {
    body.classList.remove('light-theme');
    themeBtn.textContent = '☀️';
  }

  // Переключение темы по клику
  themeBtn.addEventListener('click', () => {
    body.classList.toggle('light-theme');

    if (body.classList.contains('light-theme')) {
      localStorage.setItem('theme', 'light');
      themeBtn.textContent = '🌙';
    } else {
      localStorage.setItem('theme', 'dark');
      themeBtn.textContent = '☀️';
    }
  });

  // Авторизация
  document.getElementById('loginForm').addEventListener('submit', async function (e) {
    e.preventDefault();

    const formData = new FormData(this);

    const response = await fetch('/login', {
      method: 'POST',
      body: formData
    });

    if (!response.ok) {
      const text = await response.text();
      alert(text);
      return;
    }

    window.location.href = '/music.html';
  });
});