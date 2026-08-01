# CosmoMusic — документация разработчика

Документация по работе с git-репозиторием, архитектуре проекта и процессу развёртывания.

## Содержание

- [Структура репозитория](#структура-репозитория)
- [Работа с git](#работа-с-git)
  - [Начало работы](#начало-работы)
  - [Ветвление](#ветвление)
  - [Правила коммитов](#правила-коммитов)
  - [Игнорируемые файлы](#игнорируемые-файлы)
- [Архитектура](#архитектура)
  - [Серверная часть](#серверная-часть)
  - [Фронтенд](#фронтенд)
  - [Хранилище пользователей](#хранилище-пользователей)
  - [Токены доступа](#токены-доступа)
- [Переменные окружения](#переменные-окружения)
- [Сборка и запуск](#сборка-и-запуск)
- [Развёртывание на сервере](#развёртывание-на-сервере)
- [Тестирование](#тестирование)
- [Типичные проблемы](#типичные-проблемы)

---

## Структура репозитория

```
cosmomusic/
├── server.py                  # Flask-приложение (точка входа)
├── requirements.txt           # Python-зависимости
├── Dockerfile                 # Сборка docker-образа
├── docker-compose.yml         # Оркестрация контейнера
├── .env.example               # Шаблон переменных окружения
├── .dockerignore
├── README.md                  # Основная документация
├── USER_GUIDE.md              # Руководство пользователя
├── build.sh                   # Скрипт сборки с --network=host
├── static/                    # Статические файлы фронтенда
│   ├── index.html / .css / .js   # Страница входа
│   ├── music.html / styles.css / script.js   # Плеер
│   └── admin.html / admin.css / admin.js     # Админ-панель
└── music_storage/             # Папка с музыкой (volume, не в git!)
```

## Работа с git

### Начало работы

Репозиторий хранит **только исходный код**. Папки с музыкой (`music_storage/`), данные (`data/`), секреты (`.env`) в git не попадают.

```bash
git init
git add .
git commit -m "feat: initial import of CosmoMusic docker setup"
git remote add origin git@github.com:USER/cosmomusic.git
git push -u origin main
```

### Ветвление

- `main` — стабильная версия. Только проверенные изменения.
- `dev` — рабочая ветка для экспериментов.
- Фиче-ветки: `feat/<name>`, `fix/<name>`.

```bash
git checkout -b fix/login-timeout
# ... правки ...
git commit -m "fix: increase login timeout"
git checkout main && git merge fix/login-timeout
```

### Правила коммитов

Сообщения коммитов — в стиле Conventional Commits:

| Префикс | Назначение | Пример |
| --- | --- | --- |
| `feat` | Новая функция | `feat: add user management to admin panel` |
| `fix` | Исправление бага | `fix: token padding in verify_token` |
| `refactor` | Рефакторинг без изменения поведения | `refactor: extract token helpers` |
| `docs` | Документация | `docs: add user guide` |
| `chore` | Служебные правки (зависимости, настройки) | `chore: bump Flask to 3.1` |
| `security` | Исправления безопасности | `security: require auth on /api/tracks` |

Требования:

- Тема — на английском, в инфинитиве, до 72 символов.
- Одна логическая правка — один коммит.
- Секреты и пути на продакшене в коммиты не попадают.

### Игнорируемые файлы

В `.gitignore` обязательно:

```
.env
data/
music_storage/
__pycache__/
*.pyc
```

## Архитектура

### Серверная часть

`server.py` — Flask-приложение (Python 3.12+). Точка входа — `app.run()`.

Компоненты:

| Компонент | Описание |
| --- | --- |
| `login_required` | Декоратор: требует сессию |
| `admin_required` | Декоратор: требует сессию + `is_admin` из файла |
| `generate_token` / `verify_token` | HMAC-SHA256 токены для доступа к файлам |
| `load_users` / `save_users` | Чтение/запись JSON-файла пользователей |
| `safe_path` | Защита от path traversal |
| `get_tracks` | Сканирование `MUSIC_ROOT`, группировка по жанрам |

### Фронтенд

Чистый HTML/CSS/JS без сборщиков. Три страницы:

1. `index.html` — вход (форма, переключение темы).
2. `music.html` — плеер: список треков, категории, медиасессия, обложка.
3. `admin.html` — админ-панель: загрузка, категории, удаление, пользователи.

Тема хранится в `localStorage` (`theme: dark|light`).

### Хранилище пользователей

JSON-файл (`USERS_FILE`, по умолчанию `/data/users.json`):

```json
{
  "admin@example.com": {
    "password": "{SSHA512}....",
    "is_admin": true
  }
}
```

- Пароли — хэши LDAP SSHA-512 (`passlib.hash.ldap_salted_sha512`).
- Файл создаётся автоматически при первом запуске (из `ADMIN_USER`/`ADMIN_PASSWORD`).
- Запись защищена мьютексом (`threading.Lock`).

### Токены доступа

Каждый файл в библиотеке получает токен: `base64url(path).HMAC_SHA256(path, TOKEN_SECRET)`.

- Файл отдаётся только по валидному токену (`/music/<token>`).
- Токены неподдельны без `TOKEN_SECRET`.
- `verify_token` восстанавливает padding base64 (`==`).

## Переменные окружения

| Переменная | Значение по умолчанию | Назначение |
| --- | --- | --- |
| `PORT` | `5000` | Порт HTTP |
| `BIND_IP` | `127.0.0.1` | IP привязки (для доступа извне — `0.0.0.0`) |
| `SECRET_KEY` | `change-me-...` | Подпись Flask-сессий |
| `TOKEN_SECRET` | `change-me-...` | Подпись HMAC-токенов файлов |
| `MUSIC_ROOT` | `/music` | Папка с музыкой в контейнере |
| `USERS_FILE` | `/data/users.json` | Файл пользователей |
| `ADMIN_USER` | — | Логин первого админа |
| `ADMIN_PASSWORD` | — | Пароль первого админа |
| `DEBUG` | `0` | Режим отладки Flask |

## Сборка и запуск

Локально (без Docker):

```bash
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
export SECRET_KEY=... TOKEN_SECRET=... ADMIN_USER=... ADMIN_PASSWORD=...
python server.py
```

Через Docker:

```bash
cd docker
cp .env.example .env   # отредактируйте
./build.sh             # docker compose build --network=host && up -d
```

Проверка: `curl http://127.0.0.1:${PORT}/`.

## Развёртывание на сервере

Сервер `mail` — Docker без прямого доступа в интернет (проблемы с DNS в сборке). Поэтому:

```bash
# 1. Скопировать проект
scp -r docker/ root@mail:/opt/cosmomusic/

# 2. На сервере
cd /opt/cosmomusic
cp .env.example .env && mcedit .env
docker compose up -d          # уже с network: host для сборки
```

Порт сервера выбирается в `.env` (`PORT=5050`), если `5000` занят.

## Тестирование

Базовые проверки перед коммитом:

```bash
python -m py_compile server.py          # синтаксис Python
node --check static/*.js                # синтаксис JS
docker compose config                   # валидность compose
```

Ручной сценарий:

1. Вход под админом (`ADMIN_USER`/`ADMIN_PASSWORD`).
2. Создание категории, загрузка трека.
3. Проигрывание в плеере, переключение категории, shuffle.
4. Удаление трека и категории.
5. Создание обычного пользователя, проверка отсутствия доступа к `/admin.html`.

## Типичные проблемы

| Проблема | Причина | Решение |
| --- | --- | --- |
| `Temporary failure in name resolution` при build | DNS в Docker-демоне | `docker compose build --network=host` |
| Порт не открывается | `BIND_IP=127.0.0.1` | Поставить `0.0.0.0` в `.env` |
| Flask пишет `5000`, а в compose `5050` | Не задан `PORT` в `.env` | Добавить `PORT=5050` |
| `Connection reset by peer` | Контейнер упал или порт не совпадает | `docker compose logs` |
| Не работает вход | Пустой `data/users.json` или забыт `ADMIN_PASSWORD` | Проверить `.env`, удалить `data/` для пересоздания |
