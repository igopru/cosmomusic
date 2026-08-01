import os
from flask import Flask, jsonify, send_from_directory, abort, request
from werkzeug.middleware.proxy_fix import ProxyFix
from werkzeug.utils import secure_filename
from flask_cors import CORS

app = Flask(__name__)
CORS(app)  # Разрешаем CORS для всех маршрутов
app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)

# Конфигурация
MUSIC_ROOT = "/music"  # Путь к корневой папке с музыкой
ALLOWED_EXTENSIONS = {'mp3', 'ogg', 'wav', 'flac'}

# Проверка допустимых расширений файлов
def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def scan_music_library():
    genres = {}
    for root, dirs, files in os.walk(MUSIC_ROOT):
        # Определяем жанр
        if root == MUSIC_ROOT:
            genre = "Без жанра"  # Специальный раздел для корня
        else:
            genre = os.path.relpath(root, MUSIC_ROOT).split(os.sep)[0]
        
        # Создаем жанр, если не существует
        if genre not in genres:
            genres[genre] = []
        
        # Собираем треки
        for filename in files:
            ext = filename.split('.')[-1].lower()
            if ext in ALLOWED_EXTENSIONS:
                track_path = os.path.relpath(
                    os.path.join(root, filename),
                    MUSIC_ROOT
                )
                genres[genre].append({
                    'filename': filename,
                    'path': track_path
                })
    
    # Добавляем пустые папки
    for root, dirs, files in os.walk(MUSIC_ROOT):
        if root == MUSIC_ROOT:
            continue  # Пропускаем корневую папку
        
        genre = os.path.relpath(root, MUSIC_ROOT).split(os.sep)[0]
        if genre not in genres:
            genres[genre] = []
    
    return genres

@app.route('/api/tracks')
def list_tracks():
    """Возвращает структуру жанров и треков"""
    library = scan_music_library()
    return jsonify(library)

@app.route('/music/<path:file_path>')
def serve_music(file_path):
    """Отдает музыкальный файл с проверкой безопасности"""
    # Защита от выхода за пределы директории
    abs_path = os.path.abspath(os.path.join(MUSIC_ROOT, file_path))
    common_path = os.path.commonpath([MUSIC_ROOT, abs_path])
    
    if os.path.dirname(common_path) != os.path.dirname(MUSIC_ROOT):
        abort(403)  # Запрещаем доступ вне MUSIC_ROOT
    
    if not os.path.exists(abs_path) or not os.path.isfile(abs_path):
        abort(404)
    
    return send_from_directory(MUSIC_ROOT, file_path)

@app.route('/api/upload', methods=['POST'])
def upload_file():
    """Загрузка файла на сервер"""
    # Проверяем, что файл и категория переданы
    if 'file' not in request.files or 'category' not in request.form:
        return jsonify(error="Файл и категория обязательны"), 400
    
    file = request.files['file']
    category = request.form['category']
    
    # Проверяем, что файл имеет допустимое расширение
    if file.filename == '' or not allowed_file(file.filename):
        return jsonify(error="Недопустимый тип файла"), 400
    
    # Создаем папку категории, если её нет
    category_dir = os.path.join(MUSIC_ROOT, category)
    if not os.path.exists(category_dir):
        os.makedirs(category_dir)
    
    # Сохраняем файл
    filename = secure_filename(file.filename)
    file_path = os.path.join(category_dir, filename)
    file.save(file_path)
    
    return jsonify(message="Файл успешно загружен", path=file_path)

@app.errorhandler(404)
def not_found(error):
    return jsonify(error="File not found"), 404

@app.errorhandler(403)
def forbidden(error):
    return jsonify(error="Access denied"), 403

if __name__ == '__main__':
    app.run(host='127.0.0.1', port=5000, debug=False)
