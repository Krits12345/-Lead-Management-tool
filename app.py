import os
import sqlite3
from datetime import datetime, timezone, timedelta
from functools import wraps
from flask import Flask, g, jsonify, request, render_template
from werkzeug.security import check_password_hash, generate_password_hash
import jwt

DATABASE = os.environ.get('DATABASE', 'leads.db')
SECRET_KEY = os.environ.get('JWT_SECRET', 'supersecretkey123')
JWT_ALGORITHM = 'HS256'
TOKEN_EXPIRE_HOURS = 24

app = Flask(__name__)

STATUS_OPTIONS = ['New', 'Contacted', 'Qualified', 'Proposal Sent', 'Won', 'Lost']


def get_db():
    db = getattr(g, '_database', None)
    if db is None:
        db = g._database = sqlite3.connect(DATABASE)
        db.row_factory = sqlite3.Row
    return db


@app.teardown_appcontext
def close_connection(exception):
    db = getattr(g, '_database', None)
    if db is not None:
        db.close()


def init_db():
    db = get_db()
    db.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            full_name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
    ''')
    db.execute('''
        CREATE TABLE IF NOT EXISTS leads (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            company TEXT,
            phone TEXT,
            status TEXT NOT NULL DEFAULT 'New',
            followup_at TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        )
    ''')
    db.execute('''
        CREATE TABLE IF NOT EXISTS notes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            lead_id INTEGER NOT NULL,
            content TEXT NOT NULL,
            created_at TEXT NOT NULL,
            followup_at TEXT,
            FOREIGN KEY (lead_id) REFERENCES leads(id)
        )
    ''')
    db.commit()


def row_to_dict(row):
    return {key: row[key] for key in row.keys()}


def get_lead_last_note(lead_id):
    db = get_db()
    row = db.execute(
        'SELECT * FROM notes WHERE lead_id = ? ORDER BY created_at DESC LIMIT 1',
        (lead_id,),
    ).fetchone()
    return row_to_dict(row) if row else None


def get_user_by_email(email):
    db = get_db()
    row = db.execute('SELECT * FROM users WHERE email = ?', (email,)).fetchone()
    return row_to_dict(row) if row else None


def get_user_by_id(user_id):
    db = get_db()
    row = db.execute('SELECT * FROM users WHERE id = ?', (user_id,)).fetchone()
    return row_to_dict(row) if row else None


def create_token(user):
    payload = {
        'user_id': user['id'],
        'email': user['email'],
        'full_name': user['full_name'],
        'exp': datetime.now(timezone.utc) + timedelta(hours=TOKEN_EXPIRE_HOURS),
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=JWT_ALGORITHM)


def token_required(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        auth_header = request.headers.get('Authorization', '')
        if not auth_header.startswith('Bearer '):
            return jsonify({'error': 'Authorization required'}), 401
        token = auth_header.split(' ', 1)[1]
        try:
            payload = jwt.decode(token, SECRET_KEY, algorithms=[JWT_ALGORITHM])
            user = get_user_by_id(payload['user_id'])
            if user is None:
                return jsonify({'error': 'Invalid token'}), 401
            g.current_user = user
        except jwt.ExpiredSignatureError:
            return jsonify({'error': 'Token expired'}), 401
        except jwt.PyJWTError:
            return jsonify({'error': 'Invalid token'}), 401
        return func(*args, **kwargs)
    return wrapper


@app.route('/')
def login_page():
    return render_template('login.html')


@app.route('/signup')
def signup_page():
    return render_template('signup.html')


@app.route('/dashboard')
def dashboard_page():
    return render_template('index.html')


@app.route('/api/auth/me', methods=['GET'])
@token_required
def auth_me():
    return jsonify({
        'email': g.current_user['email'],
        'full_name': g.current_user['full_name'],
    })


@app.route('/api/auth/login', methods=['POST'])
def auth_login():
    data = request.get_json() or {}
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')

    if not email or not password:
        return jsonify({'error': 'Email and password are required'}), 400

    user = get_user_by_email(email)
    if user is None or not check_password_hash(user['password_hash'], password):
        return jsonify({'error': 'Invalid email or password'}), 401

    token = create_token(user)
    return jsonify({'token': token, 'full_name': user['full_name']})


@app.route('/api/auth/signup', methods=['POST'])
def auth_signup():
    data = request.get_json() or {}
    full_name = data.get('full_name', '').strip()
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')
    confirm_password = data.get('confirm_password', '')

    if not full_name or not email or not password or not confirm_password:
        return jsonify({'error': 'All fields are required'}), 400
    if password != confirm_password:
        return jsonify({'error': 'Passwords do not match'}), 400
    if len(password) < 6:
        return jsonify({'error': 'Password must be at least 6 characters'}), 400

    if get_user_by_email(email) is not None:
        return jsonify({'error': 'Email already registered'}), 400

    password_hash = generate_password_hash(password)
    now = datetime.now(timezone.utc).isoformat()
    db = get_db()
    cursor = db.execute(
        'INSERT INTO users (full_name, email, password_hash, created_at) VALUES (?, ?, ?, ?)',
        (full_name, email, password_hash, now),
    )
    db.commit()
    user_id = cursor.lastrowid
    user = get_user_by_id(user_id)
    token = create_token(user)
    return jsonify({'token': token, 'full_name': user['full_name']}), 201


@app.route('/api/auth/demo', methods=['POST'])
def auth_demo():
    demo_email = 'demo@leadflow.test'
    demo_name = 'Demo User'
    demo_password = 'DemoPass123!'
    user = get_user_by_email(demo_email)
    db = get_db()
    if user is None:
        now = datetime.now(timezone.utc).isoformat()
        password_hash = generate_password_hash(demo_password)
        cursor = db.execute(
            'INSERT INTO users (full_name, email, password_hash, created_at) VALUES (?, ?, ?, ?)',
            (demo_name, demo_email, password_hash, now),
        )
        db.commit()
        user = get_user_by_id(cursor.lastrowid)
    token = create_token(user)
    return jsonify({'token': token, 'full_name': user['full_name']})


@app.route('/api/leads', methods=['GET'])
@token_required
def list_leads():
    status_filter = request.args.get('status')
    search = request.args.get('search', '').strip()
    db = get_db()
    query = 'SELECT * FROM leads'
    params = []
    conditions = []
    if status_filter:
        conditions.append('status = ?')
        params.append(status_filter)
    if search:
        conditions.append('LOWER(name) LIKE ?')
        params.append(f'%{search.lower()}%')
    if conditions:
        query += ' WHERE ' + ' AND '.join(conditions)
    query += ' ORDER BY followup_at IS NULL, followup_at ASC, updated_at DESC'
    leads = [row_to_dict(row) for row in db.execute(query, params).fetchall()]

    for lead in leads:
        note = get_lead_last_note(lead['id'])
        lead['last_note'] = note['content'] if note else ''
        lead['last_note_at'] = note['created_at'] if note else None
    return jsonify(leads)


@app.route('/api/leads/<int:lead_id>', methods=['GET'])
@token_required
def get_lead(lead_id):
    db = get_db()
    lead = db.execute('SELECT * FROM leads WHERE id = ?', (lead_id,)).fetchone()
    if lead is None:
        return jsonify({'error': 'Lead not found'}), 404
    notes = [row_to_dict(row) for row in db.execute(
        'SELECT * FROM notes WHERE lead_id = ? ORDER BY created_at DESC',
        (lead_id,),
    ).fetchall()]
    lead_data = row_to_dict(lead)
    lead_data['notes'] = notes
    return jsonify(lead_data)


@app.route('/api/leads', methods=['POST'])
@token_required
def add_lead():
    data = request.get_json() or {}
    name = data.get('name', '').strip()
    if not name:
        return jsonify({'error': 'Name is required'}), 400
    company = data.get('company', '').strip()
    phone = data.get('phone', '').strip()
    status = data.get('status', 'New')
    if status not in STATUS_OPTIONS:
        return jsonify({'error': 'Invalid status'}), 400

    now = datetime.now(timezone.utc).isoformat()
    db = get_db()
    cursor = db.execute(
        'INSERT INTO leads (name, company, phone, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
        (name, company, phone, status, now, now),
    )
    db.commit()
    lead_id = cursor.lastrowid
    lead = db.execute('SELECT * FROM leads WHERE id = ?', (lead_id,)).fetchone()
    return jsonify(row_to_dict(lead)), 201


@app.route('/api/leads/<int:lead_id>', methods=['PUT'])
@token_required
def update_lead(lead_id):
    data = request.get_json() or {}
    status = data.get('status')
    followup_at = data.get('followup_at')
    if status and status not in STATUS_OPTIONS:
        return jsonify({'error': 'Invalid status'}), 400
    if not status and not followup_at:
        return jsonify({'error': 'No changes provided'}), 400

    db = get_db()
    lead = db.execute('SELECT * FROM leads WHERE id = ?', (lead_id,)).fetchone()
    if lead is None:
        return jsonify({'error': 'Lead not found'}), 404

    now = datetime.now(timezone.utc).isoformat()
    updated_status = status if status else lead['status']
    updated_followup = followup_at if followup_at is not None else lead['followup_at']
    db.execute(
        'UPDATE leads SET status = ?, followup_at = ?, updated_at = ? WHERE id = ?',
        (updated_status, updated_followup, now, lead_id),
    )
    db.commit()
    lead = db.execute('SELECT * FROM leads WHERE id = ?', (lead_id,)).fetchone()
    return jsonify(row_to_dict(lead))


@app.route('/api/leads/<int:lead_id>/notes', methods=['POST'])
@token_required
def add_note(lead_id):
    data = request.get_json() or {}
    content = data.get('content', '').strip()
    followup_at = data.get('followup_at')
    status = data.get('status')

    if not content:
        return jsonify({'error': 'Note content is required'}), 400
    if status and status not in STATUS_OPTIONS:
        return jsonify({'error': 'Invalid status'}), 400

    db = get_db()
    lead = db.execute('SELECT * FROM leads WHERE id = ?', (lead_id,)).fetchone()
    if lead is None:
        return jsonify({'error': 'Lead not found'}), 404

    now = datetime.now(timezone.utc).isoformat()
    db.execute(
        'INSERT INTO notes (lead_id, content, created_at, followup_at) VALUES (?, ?, ?, ?)',
        (lead_id, content, now, followup_at),
    )
    updated_status = status if status else lead['status']
    updated_followup = followup_at if followup_at else lead['followup_at']
    db.execute(
        'UPDATE leads SET status = ?, followup_at = ?, updated_at = ? WHERE id = ?',
        (updated_status, updated_followup, now, lead_id),
    )
    db.commit()
    return jsonify({'message': 'Note added'}), 201


def seed_data():
    db = get_db()
    lead_count = db.execute('SELECT COUNT(*) FROM leads').fetchone()[0]
    if lead_count > 0:
        return

    now = datetime.now(timezone.utc).isoformat()
    leads = [
        ('Sarah Connor', 'Acme Corp', '555-0199', 'Proposal Sent', '2026-05-10T14:00:00'),
        ('Hank Scorpio', 'Globex', '555-0211', 'New', None),
        ('Bill Lumbergh', 'Initech', '555-0188', 'Contacted', None),
        ('Bruce Wayne', 'Wayne Ent', '555-0107', 'Won', None),
        ('Diana Prince', 'Themyscira Labs', '555-0145', 'Qualified', '2026-05-09T09:00:00'),
    ]
    for name, company, phone, status, followup in leads:
        cursor = db.execute(
            'INSERT INTO leads (name, company, phone, status, followup_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
            (name, company, phone, status, followup, now, now),
        )
        lead_id = cursor.lastrowid
        note_text = 'Lead created and added to the system.'
        if status == 'Proposal Sent':
            note_text = 'Sent pricing tier PDF. Said she would review with her boss.'
        elif status == 'Contacted':
            note_text = 'Left a voicemail with assistant.'
        elif status == 'Won':
            note_text = 'Contract signed! Sending welcome package.'
        elif status == 'Qualified':
            note_text = 'Good fit for a CRM with follow-up reminders.'
        db.execute(
            'INSERT INTO notes (lead_id, content, created_at, followup_at) VALUES (?, ?, ?, ?)',
            (lead_id, note_text, now, followup),
        )
    db.commit()


if __name__ == '__main__':
    with app.app_context():
        init_db()
        seed_data()
    app.run(host='0.0.0.0', port=5000, debug=True)
