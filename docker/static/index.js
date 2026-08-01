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
  document.getElementById('loginForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    const errorEl = document.getElementById('loginError');
    errorEl.style.display = 'none';
    const formData = new FormData(this);
    const response = await fetch('/login', { method: 'POST', body: formData });
    if (!response.ok) {
      const data = await response.json().catch(() => ({ error: 'Ошибка входа' }));
      errorEl.textContent = data.error || 'Ошибка входа';
      errorEl.style.display = 'block';
      return;
    }
    window.location.href = '/music.html';
  });
});
