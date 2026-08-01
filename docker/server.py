import os
import json
import hmac
import hashlib
import base64
import logging
import threading
from functools import wraps

from flask import (
    Flask, jsonify, request, session, redirect,
    send_from_directory, abort
)
from flask_cors import CORS
from werkzeug.utils import secure_filename
from passlib.hash import ldap_salted_sha512

SECRET_KEY = os.environ.get('SECRET_KEY', 'change-me-in-production')
TOKEN_SECRET = os.environ.get('TOKEN_SECRET', 'change-me-token-secret')
MUSIC_ROOT = os.environ.get('MUSIC_ROOT', '/music')
USERS_FILE = os.environ.get('USERS_FILE', '/data/users.json')
ADMIN_USER = os.environ.get('ADMIN_USER', '').strip()
ADMIN_PASSWORD = os.environ.get('ADMIN_PASSWORD', '').strip()
ALLOWED_EXTENSIONS = {'mp3', 'ogg', 'wav', 'flac'}

app = Flask(__name__, static_folder='static')
app.secret_key = SECRET_KEY
app.config.update(
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE='Lax',
)
CORS(app, supports_credentials=True)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

_users_lock = threading.Lock()


def load_users():
    if not os.path.exists(USERS_FILE):
        return {}
    try:
        with open(USERS_FILE, 'r', encoding='utf-8') as f:
            data = json.load(f)
            return data if isinstance(data, dict) else {}
    except Exception as e:
        logger.error(f"Failed to read users file: {e}")
        return {}


def save_users(users):
    os.makedirs(os.path.dirname(USERS_FILE), exist_ok=True)
    with open(USERS_FILE, 'w', encoding='utf-8') as f:
        json.dump(users, f, ensure_ascii=False, indent=2)


def get_user(username):
    users = load_users()
    return users.get(username)


def is_admin_user(username):
    user = get_user(username)
    return bool(user and user.get('is_admin'))


def ensure_admin():
    if not ADMIN_USER or not ADMIN_PASSWORD:
        return
    users = load_users()
    if ADMIN_USER not in users:
        users[ADMIN_USER] = {
            'password': ldap_salted_sha512.hash(ADMIN_PASSWORD),
            'is_admin': True,
        }
        save_users(users)
        logger.info(f"Admin account created: {ADMIN_USER}")


def login_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if 'username' not in session:
            return jsonify({'error': 'Unauthorized'}), 401
        return f(*args, **kwargs)
    return decorated


def admin_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if 'username' not in session:
            return jsonify({'error': 'Unauthorized'}), 401
        if not is_admin_user(session.get('username')):
            return jsonify({'error': 'Forbidden'}), 403
        return f(*args, **kwargs)
    return decorated


def generate_token(path):
    signature = hmac.new(TOKEN_SECRET.encode(), path.encode(), hashlib.sha256).hexdigest()
    encoded = base64.urlsafe_b64encode(path.encode()).decode().rstrip('=')
    return f"{encoded}.{signature}"


def verify_token(token):
    try:
        encoded_path, signature = token.split('.')
        padding = 4 - len(encoded_path) % 4
        if padding != 4:
            encoded_path += '=' * padding
        path = base64.urlsafe_b64decode(encoded_path).decode()
        expected = hmac.new(TOKEN_SECRET.encode(), path.encode(), hashlib.sha256).hexdigest()
        if hmac.compare_digest(expected, signature):
            return path
        return None
    except Exception:
        return None


def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


def safe_path(path):
    abs_path = os.path.abspath(os.path.join(MUSIC_ROOT, path))
    if not abs_path.startswith(os.path.abspath(MUSIC_ROOT) + os.sep):
        return None
    return abs_path


@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        username = request.form.get('email', '').strip()
        password = request.form.get('password', '').strip()
        if not username or not password:
            return jsonify({'error': 'Email и пароль обязательны'}), 400
        user = get_user(username)
        if not user:
            return jsonify({'error': 'Неверный логин или пароль'}), 401
        try:
            if ldap_salted_sha512.verify(password, user['password']):
                session['username'] = username
                return jsonify({'username': username})
            else:
                return jsonify({'error': 'Неверный логин или пароль'}), 401
        except Exception as e:
            logger.error(f"Login error: {e}")
            return jsonify({'error': 'Ошибка сервера'}), 500
    return send_from_directory(app.static_folder, 'index.html')


@app.route('/logout')
def logout():
    session.clear()
    return redirect('/')


@app.route('/api/change-password', methods=['POST'])
@login_required
def change_password():
    data = request.get_json()
    old_password = data.get('old_password', '')
    new_password = data.get('new_password', '')
    if not old_password or not new_password:
        return jsonify({'error': 'Заполните все поля'}), 400
    if len(new_password) < 6:
        return jsonify({'error': 'Новый пароль слишком короткий'}), 400
    username = session['username']
    user = get_user(username)
    if not user:
        return jsonify({'error': 'Пользователь не найден'}), 404
    if not ldap_salted_sha512.verify(old_password, user['password']):
        return jsonify({'error': 'Старый пароль неверен'}), 403
    users = load_users()
    users[username]['password'] = ldap_salted_sha512.hash(new_password)
    save_users(users)
    return jsonify({'message': 'Пароль изменён'}), 200


@app.route('/api/users', methods=['GET', 'POST'])
@admin_required
def manage_users():
    if request.method == 'POST':
        data = request.get_json()
        username = data.get('username', '').strip()
        password = data.get('password', '')
        is_admin = bool(data.get('is_admin', False))
        if not username or not password:
            return jsonify({'error': 'Имя и пароль обязательны'}), 400
        if len(password) < 6:
            return jsonify({'error': 'Пароль слишком короткий'}), 400
        users = load_users()
        if username in users:
            return jsonify({'error': 'Пользователь уже существует'}), 400
        users[username] = {
            'password': ldap_salted_sha512.hash(password),
            'is_admin': is_admin,
        }
        save_users(users)
        return jsonify({'message': f'Пользователь "{username}" создан'}), 201
    users = load_users()
    return jsonify([
        {'username': name, 'is_admin': bool(u.get('is_admin'))}
        for name, u in users.items()
    ])


@app.route('/api/users/<username>', methods=['DELETE'])
@admin_required
def delete_user(username):
    username = username.strip()
    if username == session.get('username'):
        return jsonify({'error': 'Нельзя удалить самого себя'}), 400
    users = load_users()
    if username not in users:
        return jsonify({'error': 'Пользователь не найден'}), 404
    del users[username]
    save_users(users)
    return jsonify({'message': f'Пользователь "{username}" удалён'}), 200


@app.route('/api/tracks')
@login_required
def get_tracks():
    if not os.path.exists(MUSIC_ROOT):
        return jsonify({})
    genres = {}
    for root, dirs, files in os.walk(MUSIC_ROOT):
        genre = os.path.relpath(root, MUSIC_ROOT).split(os.sep)[0] if root != MUSIC_ROOT else "Без жанра"
        if genre not in genres:
            genres[genre] = []
        for filename in files:
            if allowed_file(filename):
                track_path = os.path.relpath(os.path.join(root, filename), MUSIC_ROOT)
                token = generate_token(track_path)
                genres[genre].append({
                    'filename': filename,
                    'path': track_path,
                    'token': token
                })
    return jsonify(genres)


@app.route('/music/<token>')
def serve_music(token):
    path = verify_token(token)
    if not path:
        return jsonify({'error': 'Invalid token'}), 404
    abs_path = safe_path(path)
    if not abs_path or not os.path.isfile(abs_path):
        return jsonify({'error': 'File not found'}), 404
    return send_from_directory(MUSIC_ROOT, path)


@app.route('/api/cover')
@login_required
def get_cover():
    cover_path = os.path.join(MUSIC_ROOT, 'cover.jpg')
    if os.path.exists(cover_path):
        return send_from_directory(MUSIC_ROOT, 'cover.jpg')
    return jsonify({'error': 'No cover'}), 404


@app.route('/api/upload', methods=['POST'])
@admin_required
def upload_file():
    if 'file' not in request.files:
        return jsonify({'error': 'No file'}), 400
    file = request.files['file']
    category = request.form.get('category', '').strip()
    if not category:
        return jsonify({'error': 'Category required'}), 400
    if not file.filename:
        return jsonify({'error': 'Empty filename'}), 400
    if not allowed_file(file.filename):
        return jsonify({'error': 'Invalid format'}), 400
    filename = secure_filename(file.filename)
    if not filename:
        return jsonify({'error': 'Invalid filename'}), 400
    category_path = os.path.join(MUSIC_ROOT, secure_filename(category))
    os.makedirs(category_path, exist_ok=True)
    file.save(os.path.join(category_path, filename))
    return jsonify({'message': 'File uploaded successfully'}), 200


@app.route('/api/category', methods=['POST'])
@admin_required
def create_category():
    data = request.get_json()
    name = data.get('name', '').strip()
    if not name:
        return jsonify({'error': 'Name required'}), 400
    safe_name = secure_filename(name)
    if not safe_name:
        return jsonify({'error': 'Invalid name'}), 400
    path = os.path.join(MUSIC_ROOT, safe_name)
    if os.path.exists(path):
        return jsonify({'error': 'Category already exists'}), 400
    os.makedirs(path)
    return jsonify({'message': f'Category "{safe_name}" created'}), 201


@app.route('/api/category/<category>', methods=['DELETE'])
@admin_required
def delete_category(category):
    safe_name = secure_filename(category)
    path = os.path.join(MUSIC_ROOT, safe_name)
    if not safe_name or not os.path.exists(path):
        return jsonify({'error': 'Category not found'}), 404
    for root, dirs, files in os.walk(path, topdown=False):
        for name in files:
            os.remove(os.path.join(root, name))
        for name in dirs:
            os.rmdir(os.path.join(root, name))
    os.rmdir(path)
    return jsonify({'message': f'Category "{safe_name}" deleted'}), 200


@app.route('/api/delete/<token>', methods=['DELETE'])
@admin_required
def delete_file(token):
    file_path = verify_token(token)
    if not file_path:
        return jsonify({'error': 'Invalid token'}), 403
    abs_path = safe_path(file_path)
    if not abs_path or not os.path.isfile(abs_path):
        return jsonify({'error': 'File not found'}), 404
    os.remove(abs_path)
    return jsonify({'message': 'File deleted'}), 200


@app.route('/api/check-admin')
@login_required
def check_admin():
    return jsonify({
        'is_admin': is_admin_user(session.get('username')),
        'username': session.get('username', '')
    })


@app.route('/')
def index():
    return send_from_directory(app.static_folder, 'index.html')


@app.route('/music.html')
@login_required
def music_html():
    return send_from_directory(app.static_folder, 'music.html')


@app.route('/admin.html')
@login_required
def admin_html():
    return send_from_directory(app.static_folder, 'admin.html')


@app.route('/<path:filename>')
def static_files(filename):
    public_files = {
        'index.html', 'index.css', 'index.js',
        'login.html', 'login.css', 'login.js',
    }
    if filename in public_files:
        return send_from_directory(app.static_folder, filename)
    if 'username' in session:
        if filename.endswith(('.html', '.js', '.css', '.ico', '.jpg', '.png', '.svg')):
            return send_from_directory(app.static_folder, filename)
    return jsonify({'error': 'Unauthorized'}), 401


if __name__ == '__main__':
    ensure_admin()
    port = int(os.environ.get('PORT', 5000))
    debug = os.environ.get('DEBUG', '0') == '1'
    app.run(host='0.0.0.0', port=port, debug=debug)
