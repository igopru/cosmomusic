# 🎵 Music Server API

A simple Flask‑based backend for serving, uploading and managing audio files.
The API provides token‑protected download links, automatic genre scanning and abasic authentication layer.

##🚀 Quick start``bash# Clone the repogit clone https://github.com/youruser/music-server.gitcd music-server# (optional) create a virtual environmentpython3 -m venv venvsource venv/bin/activate# Install dependenciespip install -r requirements.txt# Configureexport FLASK_APP=server.pyexport FLASK_ENV=development # or production# Edit the constants in server.py if needed:
MUSIC_ROOT, SECRET_KEY, app.secret_key, DB credentials, etc.

Runflask run --host=0.0.0.0 --port=5000

The server will be reachable at `http://localhost:5000/`.Static files (e.g. an `index.html` UI) must be placed in the `static/` folderor served by a reverse proxy.

---

##📂 Project structure

```text
music-server/
│├── server.py # Main Flask application├── requirements.txt # Python dependencies├── static/ # UI files (index.html, CSS, JS …)
├── music/ # Root directory for stored audio files│├── rock/
│└── pop/
└── README.md
```
---

##🔧 Configuration| Variable | Description | Default |
|-------------------|--------------------------------------------------------|---------|
| `MUSIC_ROOT` | Absolute path to the music library | `/music` |
| `ALLOWED_EXTENSIONS` | Set of allowed audio extensions (`mp3, ogg, wav, flac`) | `{mp3, ogg, wav, flac}` |
| `SECRET_KEY` | Secret for token generation & Flask sessions | `your-secret-key` |
| `app.secret_key` | Flask session secret | `dfgu34DFDF02jpjDF3493J45m34` |
| DB credentials | Host, user, password, database – used by `get_db_connection()` | edit in function |

Edit the constants directly in `server.py` or load them from environmentvariables if you prefer.

---

##📡 API Endpoints### Public| Method | URL | Description | Returns |
|--------|-----|-------------|---------|
| `GET` | `/` | Serves `static/index.html` (or any front‑end you provide). | HTML |
| `GET` | `/api/tracks` | Scans `MUSIC_ROOT`, groups files by the first sub‑folder (genre) and returns a JSON map. Each track includes a signed **token** for later download. | `application/json` |
| `GET` | `/music/<token>` | Serves the requested audio file after validating the token. | audio file (`Content‑Type` derived from extension) |
| `GET` | `/api/category` *(not implemented)* | Placeholder for future listing of categories. | – |

### Authenticated (requires `login_required` decorator)

```text
> **Note:** The current code only checks for `session['username']`. Implement a> proper login route or integrate with your existing authentication system.
```

| Method | URL | Description | Payload |
|--------|-----|-------------|---------|
| `POST` | `/api/upload` | Upload a new audio file to a chosen category. | `multipart/form-data` – fields `file` (audio) and `category` (string) |
| `POST` | `/api/category` | Create a new category (sub‑folder) under `MUSIC_ROOT`. | JSON `{ "name": "new_category" }` |

---

##🔐 Security notes* **Token generation** – HMAC‑SHA256 over the file path, base64‑URL encoded. Tokens are **single‑use** in the sense that they embed the exact path; they cannot be forged without the secret.

```text
* **Password verification** – Uses LDAP‑style SSHA‑512 hashes (`{SSHA512}hash.salt`). Ensure your LDAP / mail server stores passwords in the same format.

* **CORS** – Enabled globally via `flask_cors`. Restrict it in production if the API is not supposed to be public.

* **Session secret** – Replace the default values with strong, random strings before deployment.

* **DB credentials** – Do not hard‑code them in source. Use environment variables or a secrets manager.
```

---

##🛠️ Development & testing
```bash
bash# Run tests (if you add any)
pytest tests/
```
*Add unit tests for token handling, file upload validation and DB access.*

---

##📦 DependenciesGenerated from `requirements.txt` (Python3.8+ recommended):


Flaskflask-corsmysql-connector-pythonpasslibitsdangerous

Install with:

```bash
bashpip install -r requirements.txt`
```

##📄 LicenseMIT License – feel free to fork, modify and use it in your own projects.

##🙋�♂️ Contributing1. Fork the repository.2. Create a feature branch (git checkout -b my-feature`).3. Commit your changes and push to your fork.4. Open a Pull Request describing the changes.

All contributions are welcome!---

Happy coding and enjoy your music server!# cosmomusic
