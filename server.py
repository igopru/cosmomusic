from flask import Flask, jsonify, request, session, redirect, url_for
from werkzeug.utils import secure_filename
import os
import traceback  # Добавьте traceback
from itsdangerous import URLSafeTimedSerializer
from flask import Flask, jsonify, send_from_directory, abort
import logging
from flask_cors import CORS
import base64
import hmac
import hashlib
import mysql.connector
import re
from functools import wraps
from flask import abort
from passlib.hash import ldap_salted_sha512


# Настройка приложения Flask
app = Flask(__name__)
CORS(app)  # Разрешить CORS для всех маршрутов
app.secret_key = 'dfgu34DFDF02jpjDF3493J45m34'  # Замените на секретный ключ


# Конфигурация
MUSIC_ROOT = "/music"  # Абсолютный путь к папке с музыкой
ALLOWED_EXTENSIONS = {'mp3', 'ogg', 'wav', 'flac'}
SECRET_KEY = 'your-secret-key'  # Замените на ваш секретный ключ

# Инициализация сериализатора
serializer = URLSafeTimedSerializer(SECRET_KEY)

# Настройка логирования
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Подключение к БД 
def get_db_connection():
    return mysql.connector.connect(
        host="localhost",
        user="igopru",
        password="M_prusac0v",
        database="vmail"
    )
# Декоратор для авторизации
def login_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'username' not in session:
            abort(401)  # Неавторизованный доступ
        return f(*args, **kwargs)
    return decorated_function


# Сверка пароля
def verify_password(stored_hash, provided_password):
    # Разделяем хэш на части
    match = re.match(r'^\{SSHA512\}(.+)\.(.+)$', stored_hash)
    if not match:
        return False
    hash_part, salt_part = match.groups()

    # Декодируем соль
    salt = base64.b64decode(salt_part)

    # Вычисляем новый хэш
    hasher = hashlib.sha512()
    hasher.update(provided_password.encode('utf-8'))
    hasher.update(salt)
    new_hash = base64.b64encode(hasher.digest()).decode('utf-8')

    # Сравниваем хэши
    return hash_part == new_hash


# Генерация токена для файла
def generate_token(path):
    # Создаем HMAC-подпись для пути
    signature = hmac.new(SECRET_KEY.encode(), path.encode(), hashlib.sha256).hexdigest()
    # Кодируем путь и подпись через точку
    return f"{base64.urlsafe_b64encode(path.encode()).decode()}.{signature}"

# Проверка токена
def verify_token(token):
    try:
        # Разделяем токен на путь и подпись
        encoded_path, signature = token.split('.')
        path = base64.urlsafe_b64decode(encoded_path).decode()
        # Проверяем подпись
        expected_signature = hmac.new(SECRET_KEY.encode(), path.encode(), hashlib.sha256).hexdigest()
        if hmac.compare_digest(expected_signature, signature):
            return path
        return None
    except Exception:
        return None


# Проверка допустимых расширений файлов
def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

# Сканирование музыкальной библиотеки
def scan_music_library():
    if not os.path.exists(MUSIC_ROOT):
        logger.error(f"Directory not found: {MUSIC_ROOT}")
        return {}

    logger.info(f"Scanning directory: {MUSIC_ROOT}")
    genres = {}
    for root, dirs, files in os.walk(MUSIC_ROOT):
        genre = os.path.relpath(root, MUSIC_ROOT).split(os.sep)[0] if root != MUSIC_ROOT else "Без жанра"
        if genre not in genres:
            genres[genre] = []

        for filename in files:
            if allowed_file(filename):
                track_path = os.path.relpath(os.path.join(root, filename), MUSIC_ROOT)
                token = generate_file_token(track_path)
                if token:
                    genres[genre].append({
                        'filename': filename,
                        'path': track_path,
                        'token': token
                    })
                    logger.info(f"Found file: {track_path}")
                else:
                    logger.error(f"Failed to generate token for {track_path}")

    return genres

@app.route('/')
def index():
    return app.send_static_file('index.html')

# Маршрут для получения списка треков
@app.route('/api/tracks')
def get_tracks():
    genres = {}
    for root, dirs, files in os.walk(MUSIC_ROOT):
        genre = os.path.relpath(root, MUSIC_ROOT).split(os.sep)[0]
        if genre not in genres:
            genres[genre] = []
        for filename in files:
            ext = filename.split('.')[-1].lower()
            if ext in ALLOWED_EXTENSIONS:
                track_path = os.path.relpath(
                    os.path.join(root, filename),
                    MUSIC_ROOT
                )
                token = generate_token(track_path)  # Генерируем токен
                genres[genre].append({
                    'filename': filename,
                    'path': track_path,
                    'token': token
                })
    return jsonify(genres)


# Маршрут для получения аудиофайла по токену
@app.route('/music/<token>')
def serve_music(token):
    print(f"Получен запрос с токеном: {token}")  # Логирование токена
    path = verify_token(token)
    if not path or not os.path.exists(os.path.join(MUSIC_ROOT, path)):
        print(f"Файл не найден для токена: {token}")  # Логирование ошибки
        return "Файл не найден", 404

    # Отправляем файл
    print(f"Отправляем файл: {path}")  # Логирование успешного запроса
    return send_from_directory(MUSIC_ROOT, path)

def verify_token(token):
    try:
        # Разделяем токен на путь и подпись
        encoded_path, signature = token.split('.')
        path = base64.urlsafe_b64decode(encoded_path).decode()
        # Проверяем подпись
        expected_signature = hmac.new(SECRET_KEY.encode(), path.encode(), hashlib.sha256).hexdigest()
        if hmac.compare_digest(expected_signature, signature):
            return path
        return None
    except Exception:
        return None


@app.route('/api/upload', methods=['POST'])
def upload_file():
    try:
        # Проверяем, что файл передан
        if 'file' not in request.files:
            return jsonify({'error': 'Файл не найден'}), 400

        file = request.files['file']
        category = request.form.get('category')

        # Проверяем, что категория указана
        if not category:
            return jsonify({'error': 'Категория не указана'}), 400

        # Проверяем, что имя файла не пустое
        if file.filename == '':
            return jsonify({'error': 'Имя файла пустое'}), 400

        # Проверяем допустимые расширения
        ALLOWED_EXTENSIONS = {'mp3', 'ogg', 'wav', 'flac'}
        if '.' not in file.filename or file.filename.rsplit('.', 1)[1].lower() not in ALLOWED_EXTENSIONS:
            return jsonify({'error': 'Недопустимый формат файла'}), 400

        # Сохраняем файл
        filename = secure_filename(file.filename)
        category_path = os.path.join(MUSIC_ROOT, category)

        # Создаем директорию категории, если она не существует
        if not os.path.exists(category_path):
            os.makedirs(category_path)

        file.save(os.path.join(category_path, filename))
        return jsonify({'message': 'Файл успешно загружен'}), 200

    except Exception as e:
        # Логируем ошибку
        print(f"Ошибка при загрузке файла: {e}")
        return jsonify({'error': 'Внутренняя ошибка сервера'}), 500

@app.route('/api/category', methods=['POST'])
def create_category():
    try:
        # Получаем данные из запроса
        data = request.get_json()
        print(f"Полученные данные: {data}")  # Логирование входных данных

        # Проверяем, что имя категории указано
        category_name = data.get('name')
        if not category_name:
            return jsonify({'error': 'Имя категории не указано'}), 400

        # Формируем путь к категории
        category_path = os.path.join(MUSIC_ROOT, category_name)
        print(f"Путь к категории: {category_path}")  # Логирование пути

        # Проверяем, существует ли категория
        if os.path.exists(category_path):
            return jsonify({'error': 'Категория уже существует'}), 400

        # Создаем директорию для категории
        os.makedirs(category_path)
        return jsonify({'message': f'Категория "{category_name}" создана'}), 201

    except Exception as e:
        # Логируем ошибку
        print(f"Ошибка: {e}")
        traceback.print_exc()  # Выводим полный стек ошибки
        return jsonify({'error': 'Внутренняя ошибка сервера'}), 500

@app.route('/api/category/<category>', methods=['DELETE'])
def delete_category(category):
    category_path = os.path.join(MUSIC_ROOT, category)
    
    if not os.path.exists(category_path):
        return jsonify({'error': 'Категория не найдена'}), 404
    
    # Удаляем категорию и все файлы внутри
    for root, dirs, files in os.walk(category_path, topdown=False):
        for name in files:
            os.remove(os.path.join(root, name))
        for name in dirs:
            os.rmdir(os.path.join(root, name))
    os.rmdir(category_path)
    
    return jsonify({'message': f'Категория "{category}" удалена'}), 200

@app.route('/music.html')
@login_required
def music_html():
    path = '/var/www/music/music.html'
    if not os.path.exists(path):
        print(f"Файл {path} НЕ НАЙДЕН!")
        abort(500)
    print(f"Отдаём файл {path}")
    return send_from_directory('/var/www/music', 'music.html')

@app.route('/settings.html')
@login_required
def settings_html():
    return app.send_static_file('settings.html')

@app.route('/<path:filename>')
def protected_static(filename):
    # Разрешенные файлы для неавторизованных
    allowed_files = {
        'login.css', 'login.js',
        'index.html', 'login.html'
    }

    if filename in allowed_files:
        return send_from_directory('/var/www/music', filename)

    # Остальные файлы доступны только авторизованным
    if 'username' not in session:
        return jsonify({'error': 'Unauthorized'}), 401

    if filename.endswith(('.html', '.js', '.css', '.ico')):
        return send_from_directory('/var/www/music', filename)

    abort(403)

@app.route('/api/delete/<token>', methods=['DELETE'])
def delete_file(token):
    file_path = verify_file_token(token)
    if not file_path:
        return jsonify({'error': 'Неверный токен'}), 403
    
    abs_path = os.path.abspath(os.path.join(MUSIC_ROOT, file_path))
    
    if not abs_path.startswith(os.path.abspath(MUSIC_ROOT) + os.sep):
        return jsonify({'error': 'Запрещенный путь'}), 403
    
    if not os.path.exists(abs_path) or not os.path.isfile(abs_path):
        return jsonify({'error': 'Файл не найден'}), 404
    
    os.remove(abs_path)
    return jsonify({'message': 'Файл удален'}), 200

@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        email = request.form.get('email', '').strip()
        password = request.form.get('password', '').strip()
        print("Email:", repr(email))
        print("Password:", repr(password))
        if not email or not password:
            return "Email и пароль обязательны", 400
        connection = None
        cursor = None
        try:
            connection = get_db_connection()
            cursor = connection.cursor(dictionary=True)
            cursor.execute("SELECT password, username FROM mailbox WHERE username = %s", (email,))
            result = cursor.fetchone()
            if not result:
                print("❌ Пользователь не найден")
                return "Неверный логин или пароль", 401
            stored_hash = result['password'].strip()
            print("Stored hash:", repr(stored_hash))
            if ldap_salted_sha512.verify(password, stored_hash):
                session['username'] = result['username']
                # ✅ Редирект вместо JS
                return redirect(f"/music.html?username={result['username']}")
            else:
                print("🔴 Пароль неверный!")
                return "Неверный логин или пароль", 401
        except Exception as e:
            print("❌ Ошибка при входе:", str(e))
            traceback.print_exc()
            return "Ошибка сервера", 500
        finally:
            if cursor:
                cursor.close()
            if connection:
                connection.close()
    return app.send_static_file('login.html')

# Запуск приложения
if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
