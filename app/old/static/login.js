document.addEventListener('DOMContentLoaded', () => {
  const themeToggle = document.getElementById('themeToggle');
  const body = document.body;

  // Тема
  const savedTheme = localStorage.getItem('theme');
  if (savedTheme === 'light') {
    body.classList.add('light-theme');
    themeToggle.textContent = 'Тёмкая тема';
  } else {
    body.classList.remove('light-theme');
    themeToggle.textContent = 'Светлая тема';
  }

  themeToggle.addEventListener('click', () => {
    body.classList.toggle('light-theme');
    if (body.classList.contains('light-theme')) {
      localStorage.setItem('theme', 'light');
      themeToggle.textContent = 'Тёмкая тема';
    } else {
      localStorage.setItem('theme', 'dark');
      themeToggle.textContent = 'Светлая тема';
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