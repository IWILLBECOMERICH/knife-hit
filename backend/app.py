"""
Knife Hit Backend MVP
Flask + SQLite — Coins, Auth, Pix (Amplopay)
"""
import os
import re
import sys
import hmac as _hmac
import sqlite3
import hashlib
import secrets
import uuid
import time
import threading
import urllib.request
import urllib.error
import urllib.parse
import json as _json
from collections import defaultdict
from math import comb as _comb
from datetime import datetime, date
from flask import Flask, request, jsonify, g, send_from_directory
from flask_cors import CORS
from werkzeug.security import generate_password_hash, check_password_hash

# ─── AMPLOPAY CONFIG (apenas variáveis de ambiente — sem credenciais hardcoded) ─
AMPLO_BASE     = 'https://app.amplopay.com/api/v1'
AMPLO_PUB_KEY  = os.environ.get('AMPLO_PUB_KEY', '')
AMPLO_SEC_KEY  = os.environ.get('AMPLO_SEC_KEY', '')
WEBHOOK_SECRET = os.environ.get('WEBHOOK_SECRET', '')
if not AMPLO_PUB_KEY or not AMPLO_SEC_KEY:
    print('WARNING: AMPLO_PUB_KEY / AMPLO_SEC_KEY nao definidos — endpoints Pixirao falhar', file=sys.stderr)

def amplo_post(path, payload):
    """POST para Amplopay — retorna (status_code, dict)"""
    url  = f'{AMPLO_BASE}{path}'
    data = _json.dumps(payload).encode('utf-8')
    req  = urllib.request.Request(url, data=data, method='POST')
    req.add_header('Content-Type', 'application/json')
    req.add_header('x-public-key', AMPLO_PUB_KEY)
    req.add_header('x-secret-key', AMPLO_SEC_KEY)
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.status, _json.loads(r.read())
    except urllib.error.HTTPError as e:
        try:
            body = _json.loads(e.read())
        except Exception:
            body = {'raw': str(e)}
        return e.code, body
    except Exception as e:
        return 500, {'error': str(e)}

def amplo_get(path):
    """GET para Amplopay — retorna (status_code, dict)"""
    url = f'{AMPLO_BASE}{path}'
    req = urllib.request.Request(url, method='GET')
    req.add_header('x-public-key', AMPLO_PUB_KEY)
    req.add_header('x-secret-key', AMPLO_SEC_KEY)
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.status, _json.loads(r.read())
    except urllib.error.HTTPError as e:
        try:
            body = _json.loads(e.read())
        except Exception:
            body = {'raw': str(e)}
        return e.code, body
    except Exception as e:
        return 500, {'error': str(e)}

app = Flask(__name__)
# Em produção, restringir para o domínio real via env var ALLOWED_ORIGINS
_cors_origins = os.environ.get('ALLOWED_ORIGINS', 'http://localhost:8080,http://127.0.0.1:8080').split(',')
CORS(app, origins=_cors_origins)
# URL pública do frontend — usada para links de afiliado
FRONTEND_URL = os.environ.get('FRONTEND_URL', 'http://127.0.0.1:8080')
_secret_key = os.environ.get('SECRET_KEY')
if not _secret_key:
    import logging as _logging
    _logging.warning(
        'SECRET_KEY env var not set — using a random ephemeral key. '
        'Any future use of Flask sessions will invalidate on every server restart. '
        'Set SECRET_KEY in your environment for production.'
    )
    _secret_key = secrets.token_hex(32)
app.secret_key = _secret_key

DB = 'knifehit.db'

# ─── RATE LIMITING (in-memory, sem dependências externas) ──
class _RateLimiter:
    """Rate limiter simples em memória — thread-safe, sem dependências externas.
    Cada chamada a is_allowed() registra um hit e retorna False se o limite foi
    atingido na janela deslizante. Entradas antigas são limpas automaticamente."""

    def __init__(self):
        self._lock = threading.Lock()
        self._hits: dict[str, list[float]] = defaultdict(list)

    def is_allowed(self, key: str, max_calls: int, window_seconds: int) -> bool:
        now    = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            times = self._hits[key]
            # Remove hits fora da janela
            times[:] = [t for t in times if t > cutoff]
            if len(times) >= max_calls:
                return False
            times.append(now)
            return True

_rate_limiter = _RateLimiter()

def _rate_limit(key: str, max_calls: int, window_seconds: int):
    """Retorna resposta 429 se o limite foi atingido, None caso contrário."""
    if not _rate_limiter.is_allowed(key, max_calls, window_seconds):
        return jsonify({'error': 'Muitas tentativas — aguarde antes de tentar novamente'}), 429
    return None

# ─── GAME MATH (payout validation) ────────────────────────
_BOARD_N   = 25
_RTP_RATE  = 0.97
_MAX_MULT  = 1000.0
# Máximo de stages que o jogo Knife Hit permite atingir numa única partida.
# Qualquer stage acima desse valor vindo do cliente indica adulteração.
_MAX_STAGES = 10

def _server_max_payout(amount, stage, knives):
    """Calcula o payout máximo possível server-side para validação."""
    try:
        if stage <= 0 or knives < 1 or knives >= _BOARD_N:
            return 0
        apples = _BOARD_N - knives
        k = min(int(stage), apples)
        if k <= 0:
            return 0
        p = _comb(apples, k) / _comb(_BOARD_N, k)
        if p <= 0:
            return 0
        mult = min(_RTP_RATE / p, _MAX_MULT)
        return int(amount * mult * 1.05)  # +5% de tolerância para arredondamento
    except Exception:
        return int(amount * _MAX_MULT)

def _max_stage_from_seed(server_seed):
    """Deriva um max_stage determinístico do seed server-side.
    Impede que o cliente sempre reporte stage=10 — cada aposta tem um max
    aleatório que o cliente não pode prever.
    TODO: Full provably-fair implementation with commit-reveal."""
    if not server_seed:
        return _MAX_STAGES  # sem seed = sem validação (compatibilidade)
    h = hashlib.sha256(server_seed.encode()).digest()
    # Primeiro byte do hash módulo (_MAX_STAGES + 1): valor entre 0 e _MAX_STAGES
    return (h[0] % (_MAX_STAGES + 1))

def safe_int(val, default=0, min_val=None, max_val=None):
    """Converte para int com segurança — retorna default em caso de erro."""
    try:
        v = int(val)
        if min_val is not None and v < min_val:
            return default
        if max_val is not None and v > max_val:
            return default
        return v
    except (TypeError, ValueError):
        return default

def get_db():
    if 'db' not in g:
        g.db = sqlite3.connect(DB)
        g.db.row_factory = sqlite3.Row
        g.db.execute('PRAGMA foreign_keys = ON')
    return g.db

@app.teardown_appcontext
def close_db(error):
    db = g.pop('db', None)
    if db is not None:
        db.close()

def init_db():
    db = sqlite3.connect(DB)
    db.executescript('''
        PRAGMA journal_mode=WAL;
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            token TEXT UNIQUE,
            coins INTEGER DEFAULT 100,
            total_coins_earned INTEGER DEFAULT 0,
            referred_by TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS pix_transactions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            amount REAL NOT NULL,
            coins_amount INTEGER NOT NULL,
            status TEXT DEFAULT 'pending',
            pix_code TEXT,
            txid TEXT UNIQUE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            paid_at TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        );
        CREATE TABLE IF NOT EXISTS game_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            score INTEGER DEFAULT 0,
            coins_earned INTEGER DEFAULT 0,
            apples_hit INTEGER DEFAULT 0,
            stage INTEGER DEFAULT 1,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        );
        CREATE TABLE IF NOT EXISTS influencers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            code TEXT UNIQUE NOT NULL,
            instagram TEXT,
            commission_percent INTEGER DEFAULT 50,
            balance REAL DEFAULT 0,
            total_earned REAL DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS referrals (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            influencer_id INTEGER NOT NULL,
            user_id INTEGER NOT NULL,
            registered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (influencer_id) REFERENCES influencers(id),
            FOREIGN KEY (user_id) REFERENCES users(id)
        );
        CREATE TABLE IF NOT EXISTS commissions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            influencer_id INTEGER NOT NULL,
            transaction_id INTEGER NOT NULL,
            amount REAL NOT NULL,
            status TEXT DEFAULT 'pending',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (influencer_id) REFERENCES influencers(id),
            FOREIGN KEY (transaction_id) REFERENCES pix_transactions(id)
        );
        CREATE TABLE IF NOT EXISTS bets (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            amount INTEGER NOT NULL,
            mode TEXT DEFAULT 'normal',
            knives INTEGER DEFAULT 3,
            stage_reached INTEGER DEFAULT 0,
            multiplier REAL DEFAULT 1.0,
            payout INTEGER DEFAULT 0,
            profit INTEGER DEFAULT 0,
            status TEXT DEFAULT 'pending',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            resolved_at TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        );
        CREATE TABLE IF NOT EXISTS withdrawal_requests (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            amount REAL NOT NULL,
            coins_deducted INTEGER NOT NULL,
            pix_key TEXT NOT NULL,
            pix_key_type TEXT NOT NULL,
            status TEXT DEFAULT 'pending',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            processed_at TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        );
        CREATE TABLE IF NOT EXISTS admin_tokens (
            token TEXT PRIMARY KEY,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IF NOT EXISTS idx_users_token ON users(token);
        CREATE INDEX IF NOT EXISTS idx_pix_txid ON pix_transactions(txid);
        CREATE INDEX IF NOT EXISTS idx_bets_user ON bets(user_id, status);
        CREATE INDEX IF NOT EXISTS idx_withdrawal_user ON withdrawal_requests(user_id);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_commissions_txid ON commissions(transaction_id);
        -- Índices para dashboards admin/influencer (H6)
        CREATE INDEX IF NOT EXISTS idx_commissions_influencer ON commissions(influencer_id);
        CREATE INDEX IF NOT EXISTS idx_referrals_influencer ON referrals(influencer_id);
        CREATE INDEX IF NOT EXISTS idx_sessions_user ON game_sessions(user_id);
    ''')
    # Migrações para bancos existentes
    try:
        db.execute('ALTER TABLE bets ADD COLUMN knives INTEGER DEFAULT 3')
    except Exception:
        pass
    try:
        db.execute('ALTER TABLE bets ADD COLUMN server_seed TEXT')
    except Exception:
        pass
    # Resolve pendências antigas antes de criar índices únicos parciais (R1/R2)
    try:
        db.execute("UPDATE bets SET status='expired' WHERE status='pending'")
        db.execute("UPDATE withdrawal_requests SET status='expired' WHERE status='pending'")
        db.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_bets_one_pending ON bets(user_id) WHERE status='pending'")
        db.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_withdrawal_one_pending ON withdrawal_requests(user_id) WHERE status='pending'")
    except Exception:
        pass
    db.commit()
    db.close()

def hash_password(pw):
    return generate_password_hash(pw)

def verify_password(pw, pw_hash):
    """Verifica senha — suporta werkzeug (novo) e SHA-256 legado (migração automática)."""
    if not pw_hash:
        return False
    if pw_hash.startswith('pbkdf2:') or pw_hash.startswith('scrypt:'):
        return check_password_hash(pw_hash, pw)
    # Hash legado SHA-256 sem salt — usa compare_digest para evitar timing attack
    return _hmac.compare_digest(hashlib.sha256(pw.encode()).hexdigest(), pw_hash)

def auth_required(f):
    """Decorator: valida token de autenticação"""
    from functools import wraps
    @wraps(f)
    def decorated(*args, **kwargs):
        token = request.headers.get('Authorization', '').replace('Bearer ', '')
        if not token:
            return jsonify({'error': 'Token required'}), 401
        db = get_db()
        user = db.execute('SELECT * FROM users WHERE token = ?', (token,)).fetchone()
        if not user:
            return jsonify({'error': 'Invalid token'}), 401
        g.user = user
        return f(*args, **kwargs)
    return decorated

# ─── ADMIN AUTH ────────────────────────────────────────────
# NOTE: two-endpoint auth design — regular users authenticate via /api/auth/login
# and receive a user token (stored in users.token). Admins use /api/admin/login
# separately and receive an admin token (stored in admin_tokens table with TTL).
# A user token is NEVER accepted on /api/admin/* endpoints.
ADMIN_USERNAME = os.environ.get('ADMIN_USERNAME', 'admin')
# ADMIN_PASSWORD must be set via environment variable — no hardcoded default.
ADMIN_PASSWORD = os.environ.get('ADMIN_PASSWORD', '')
ADMIN_TOKEN_TTL_HOURS = int(os.environ.get('ADMIN_TOKEN_TTL_HOURS', '24'))

def require_admin(f):
    from functools import wraps
    @wraps(f)
    def decorated(*args, **kwargs):
        token = request.headers.get('Authorization', '').replace('Bearer ', '').strip()
        if not token:
            return jsonify({'error': 'Não autorizado'}), 401
        db = get_db()
        row = db.execute('SELECT created_at FROM admin_tokens WHERE token = ?', (token,)).fetchone()
        if not row:
            return jsonify({'error': 'Não autorizado'}), 401
        # Reject tokens older than TTL
        from datetime import timedelta
        try:
            created = datetime.fromisoformat(row['created_at'])
        except Exception:
            created = datetime.utcnow()
        if datetime.utcnow() - created > timedelta(hours=ADMIN_TOKEN_TTL_HOURS):
            db.execute('DELETE FROM admin_tokens WHERE token = ?', (token,))
            db.commit()
            return jsonify({'error': 'Token expirado — faça login novamente'}), 401
        return f(*args, **kwargs)
    return decorated

@app.route('/api/admin/login', methods=['POST'])
def admin_login():
    """Admin login — endpoint separado do auth de usuário comum (ver NOTE acima)."""
    # Rate limit: 5 tentativas por IP a cada 5 minutos
    _rl = _rate_limit(f'admin_login:{request.remote_addr}', 5, 300)
    if _rl: return _rl
    if not ADMIN_PASSWORD:
        return jsonify({'error': 'Admin auth não configurado no servidor'}), 503
    data = request.json or {}
    if (_hmac.compare_digest(str(data.get('username', '')), str(ADMIN_USERNAME)) and
            _hmac.compare_digest(str(data.get('password', '')), str(ADMIN_PASSWORD))):
        token = secrets.token_hex(32)
        db = get_db()
        db.execute('INSERT INTO admin_tokens (token) VALUES (?)', (token,))
        db.commit()
        return jsonify({'token': token})
    return jsonify({'error': 'Usuário ou senha inválidos'}), 401

@app.route('/api/admin/logout', methods=['POST'])
@require_admin
def admin_logout():
    token = request.headers.get('Authorization', '').replace('Bearer ', '').strip()
    db = get_db()
    db.execute('DELETE FROM admin_tokens WHERE token = ?', (token,))
    db.commit()
    return jsonify({'ok': True})

# ─── AUTH ─────────────────────────────────────────────────
@app.route('/api/auth/register', methods=['POST'])
def register():
    # Rate limit: 5 cadastros por minuto por IP
    _rl = _rate_limit(f'register:{request.remote_addr}', 5, 60)
    if _rl:
        return _rl
    data = request.json or {}
    username = (data.get('username') or '').strip()
    password = (data.get('password') or '').strip()
    ref_code = request.args.get('ref', '').strip()
    if not username or not password:
        return jsonify({'error': 'Username and password required'}), 400
    if len(username) < 3 or len(username) > 32:
        return jsonify({'error': 'Username deve ter 3-32 caracteres'}), 400
    if not re.match(r'^[a-zA-Z0-9_.\-]+$', username):
        return jsonify({'error': 'Username inválido (use letras, números, _ . -)'}), 400
    if len(password) < 8:
        return jsonify({'error': 'Senha muito curta (mín. 8 caracteres)'}), 400
    db = get_db()
    existing = db.execute('SELECT id FROM users WHERE username = ?', (username,)).fetchone()
    if existing:
        return jsonify({'error': 'Username taken'}), 409
    token = secrets.token_urlsafe(32)
    db.execute('INSERT INTO users (username, password_hash, token, referred_by) VALUES (?, ?, ?, ?)',
               (username, hash_password(password), token, ref_code or None))
    user_id = db.execute('SELECT last_insert_rowid()').fetchone()[0]
    # Vincula ao influencer se veio com ref
    if ref_code:
        influencer = db.execute('SELECT id FROM influencers WHERE code = ?', (ref_code,)).fetchone()
        if influencer:
            db.execute('INSERT INTO referrals (influencer_id, user_id) VALUES (?, ?)',
                       (influencer['id'], user_id))
        # Credita 50 coins ao usuário que indicou (ref de usuário comum)
        # Limite: máx 5 bônus de referral por conta por dia (anti-farm V4)
        referrer = db.execute('SELECT id FROM users WHERE username = ?', (ref_code,)).fetchone()
        if referrer:
            today = date.today().isoformat()
            bonus_count = db.execute(
                'SELECT COUNT(*) as c FROM referrals WHERE influencer_id IS NULL AND user_id IN '
                '(SELECT id FROM users WHERE referred_by = ?) AND registered_at >= ?',
                (ref_code, today)
            ).fetchone()['c']
            if bonus_count < 5:
                db.execute('UPDATE users SET coins = coins + 50, total_coins_earned = total_coins_earned + 50 WHERE id = ?',
                           (referrer['id'],))
    db.commit()
    return jsonify({'token': token, 'username': username, 'coins': 100})

@app.route('/api/auth/login', methods=['POST'])
def login():
    # Rate limit: 5 tentativas por minuto por IP
    _rl = _rate_limit(f'login:{request.remote_addr}', 5, 60)
    if _rl:
        return _rl
    data = request.json or {}
    username = (data.get('username') or '').strip()
    password = (data.get('password') or '').strip()
    if not username or not password:
        return jsonify({'error': 'Username and password required'}), 400
    db = get_db()
    user = db.execute('SELECT * FROM users WHERE username = ?', (username,)).fetchone()
    # Evitar timing attack: sempre executar verify_password mesmo quando usuário não existe
    dummy_hash = hash_password('__dummy_constant__')
    user_exists = user is not None
    password_valid = verify_password(password, user['password_hash'] if user_exists else dummy_hash)
    if not user_exists or not password_valid:
        return jsonify({'error': 'Invalid credentials'}), 401
    # Migra hash legado SHA-256 para werkzeug na próxima vez que o usuário logar
    if user['password_hash'] and not user['password_hash'].startswith(('pbkdf2:', 'scrypt:')):
        db.execute('UPDATE users SET password_hash = ? WHERE id = ?', (hash_password(password), user['id']))
    token = secrets.token_urlsafe(32)
    db.execute('UPDATE users SET token = ? WHERE id = ?', (token, user['id']))
    db.commit()
    return jsonify({'token': token, 'username': user['username'], 'coins': user['coins']})

@app.route('/api/auth/guest', methods=['POST'])
def guest_login():
    """Login rápido como guest — só precisa de um nome"""
    _rl = _rate_limit(f'guest:{request.remote_addr}', 10, 60)
    if _rl:
        return _rl
    data = request.json or {}
    ref_code = request.args.get('ref', '').strip()
    username = (data.get('username') or f"guest_{secrets.token_hex(4)}").strip()
    if len(username) > 32:
        username = username[:32]
    db = get_db()
    token = secrets.token_urlsafe(32)
    try:
        db.execute('INSERT INTO users (username, password_hash, token, referred_by) VALUES (?, ?, ?, ?)',
                   (username, hash_password(token), token, ref_code or None))
        db.commit()
    except sqlite3.IntegrityError:
        username = f"{username}_{secrets.token_hex(2)}"
        try:
            db.execute('INSERT INTO users (username, password_hash, token, referred_by) VALUES (?, ?, ?, ?)',
                       (username, hash_password(token), token, ref_code or None))
            db.commit()
        except sqlite3.IntegrityError:
            return jsonify({'error': 'Erro ao criar conta — tente novamente'}), 500
    user_id = db.execute('SELECT last_insert_rowid()').fetchone()[0]
    if ref_code:
        influencer = db.execute('SELECT id FROM influencers WHERE code = ?', (ref_code,)).fetchone()
        if influencer:
            db.execute('INSERT INTO referrals (influencer_id, user_id) VALUES (?, ?)',
                       (influencer['id'], user_id))
            db.commit()
    return jsonify({'token': token, 'username': username, 'coins': 100})

# ─── USER / COINS ─────────────────────────────────────────
@app.route('/api/user/profile', methods=['GET'])
@auth_required
def profile():
    return jsonify({
        'id': g.user['id'],
        'username': g.user['username'],
        'coins': g.user['coins'],
        'total_coins_earned': g.user['total_coins_earned'],
        'created_at': g.user['created_at']
    })

@app.route('/api/user/coins/add', methods=['POST'])
@require_admin
def add_coins():
    """Adiciona coins a um usuário — restrito a admin (debug/suporte).
    Coins de jogo são creditadas exclusivamente via resolve_bet ou pagamento Pix confirmado."""
    data    = request.json or {}
    user_id = safe_int(data.get('user_id', 0), default=0, min_val=1)
    amount  = safe_int(data.get('amount', 0),  default=0, min_val=1)
    if user_id <= 0:
        return jsonify({'error': 'user_id obrigatório'}), 400
    if amount <= 0:
        return jsonify({'error': 'Amount must be positive'}), 400
    db = get_db()
    target = db.execute('SELECT id FROM users WHERE id = ?', (user_id,)).fetchone()
    if not target:
        return jsonify({'error': 'Usuário não encontrado'}), 404
    db.execute('UPDATE users SET coins = coins + ?, total_coins_earned = total_coins_earned + ? WHERE id = ?',
               (amount, amount, user_id))
    db.commit()
    user = db.execute('SELECT coins FROM users WHERE id = ?', (user_id,)).fetchone()
    return jsonify({'coins': user['coins'], 'added': amount})

@app.route('/api/user/coins/spend', methods=['POST'])
@auth_required
def spend_coins():
    """Gasta coins (ex: comprar skin de faca)"""
    data = request.json or {}
    amount = safe_int(data.get('amount', 0), default=0, min_val=1)
    if amount <= 0:
        return jsonify({'error': 'Amount must be positive'}), 400
    db = get_db()
    # UPDATE atômico — evita race condition de saldo negativo entre requisições simultâneas
    res = db.execute(
        'UPDATE users SET coins = coins - ? WHERE id = ? AND coins >= ?',
        (amount, g.user['id'], amount)
    )
    if res.rowcount == 0:
        return jsonify({'error': 'Insufficient coins'}), 402
    db.commit()
    updated = db.execute('SELECT coins FROM users WHERE id = ?', (g.user['id'],)).fetchone()
    return jsonify({'coins': updated['coins'], 'spent': amount})

# ─── USER EXTRA ENDPOINTS ─────────────────────────────────

@app.route('/api/user/transactions', methods=['GET'])
@auth_required
def user_transactions():
    """Histórico de depósitos Pix do usuário autenticado (type='deposit' apenas).
    Apostas e saques NÃO aparecem aqui — consulte GET /api/bet/history para o
    ledger completo de apostas (bet_placed / bet_won / bet_lost)."""
    db = get_db()
    page  = safe_int(request.args.get('page', 1), default=1, min_val=1)
    limit = 20
    offset = (page - 1) * limit
    rows  = db.execute(
        'SELECT id, amount, coins_amount, status, created_at, paid_at '
        'FROM pix_transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?',
        (g.user['id'], limit, offset)
    ).fetchall()
    total = db.execute('SELECT COUNT(*) as c FROM pix_transactions WHERE user_id = ?', (g.user['id'],)).fetchone()['c']
    return jsonify({'total': total, 'page': page, 'items': [dict(r) for r in rows]})

@app.route('/api/game/sessions', methods=['GET'])
@auth_required
def user_sessions():
    """Histórico de partidas do usuário autenticado"""
    db = get_db()
    page  = safe_int(request.args.get('page', 1), default=1, min_val=1)
    limit = 20
    offset = (page - 1) * limit
    rows  = db.execute(
        'SELECT id, score, coins_earned, apples_hit, stage, created_at '
        'FROM game_sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?',
        (g.user['id'], limit, offset)
    ).fetchall()
    total = db.execute('SELECT COUNT(*) as c FROM game_sessions WHERE user_id = ?', (g.user['id'],)).fetchone()['c']
    return jsonify({'total': total, 'page': page, 'items': [dict(r) for r in rows]})

@app.route('/api/user/referrals', methods=['GET'])
@auth_required
def user_referrals():
    """Código de afiliado e contagem de indicados do usuário"""
    db    = get_db()
    code  = g.user['username']
    count = db.execute('SELECT COUNT(*) as c FROM users WHERE referred_by = ?', (code,)).fetchone()['c']
    link  = FRONTEND_URL.rstrip('/') + '/?ref=' + code
    influencer = db.execute('SELECT id FROM influencers WHERE code = ?', (code,)).fetchone()
    return jsonify({'ref_code': code.upper(), 'count': count, 'link': link, 'is_influencer': influencer is not None})

@app.route('/api/pix/withdraw', methods=['POST'])
@auth_required
def request_withdraw():
    """Solicita saque via Pix — deduz coins e cria pedido pendente"""
    data = request.json or {}
    try:
        amount_reais = float(data.get('amount_reais', 0))
    except (TypeError, ValueError):
        return jsonify({'error': 'Valor inválido'}), 400
    pix_key       = (data.get('pix_key') or '').strip()
    pix_key_type  = (data.get('pix_key_type') or 'cpf').strip()
    if pix_key_type not in ('cpf', 'email', 'phone', 'random'):
        return jsonify({'error': 'Tipo de chave Pix inválido'}), 400
    if amount_reais < 10:
        return jsonify({'error': 'Valor mínimo para saque é R$ 10,00'}), 400
    if amount_reais > 5000:
        return jsonify({'error': 'Valor máximo por saque é R$ 5.000,00'}), 400
    if not pix_key:
        return jsonify({'error': 'Chave Pix obrigatória'}), 400
    coins_needed = round(amount_reais)
    db = get_db()
    # Impede múltiplos saques pendentes simultâneos
    pending_wr = db.execute(
        'SELECT COUNT(*) as c FROM withdrawal_requests WHERE user_id = ? AND status = ?',
        (g.user['id'], 'pending')
    ).fetchone()['c']
    if pending_wr > 0:
        return jsonify({'error': 'Você já tem um saque pendente — aguarde o processamento'}), 409
    # UPDATE atômico — previne race condition de saldo negativo
    res = db.execute(
        'UPDATE users SET coins = coins - ? WHERE id = ? AND coins >= ?',
        (coins_needed, g.user['id'], coins_needed)
    )
    if res.rowcount == 0:
        return jsonify({'error': 'Saldo insuficiente'}), 402
    db.execute(
        'INSERT INTO withdrawal_requests (user_id, amount, coins_deducted, pix_key, pix_key_type) VALUES (?,?,?,?,?)',
        (g.user['id'], amount_reais, coins_needed, pix_key, pix_key_type)
    )
    db.commit()
    req_id  = db.execute('SELECT last_insert_rowid()').fetchone()[0]
    updated = db.execute('SELECT coins FROM users WHERE id = ?', (g.user['id'],)).fetchone()
    return jsonify({'ok': True, 'request_id': req_id, 'coins': updated['coins'],
                    'amount': amount_reais, 'status': 'pending'})

@app.route('/api/user/password', methods=['PUT'])
@auth_required
def change_password():
    """Troca a senha do usuário autenticado"""
    data     = request.json or {}
    current  = (data.get('current_password') or '').strip()
    new_pw   = (data.get('new_password') or '').strip()
    if not current or not new_pw:
        return jsonify({'error': 'Preencha todos os campos'}), 400
    if len(new_pw) < 8:
        return jsonify({'error': 'Nova senha muito curta (mín. 8 caracteres)'}), 400
    db = get_db()
    user = db.execute('SELECT password_hash FROM users WHERE id = ?', (g.user['id'],)).fetchone()
    if not verify_password(current, user['password_hash']):
        return jsonify({'error': 'Senha atual incorreta'}), 400
    db.execute('UPDATE users SET password_hash = ? WHERE id = ?', (hash_password(new_pw), g.user['id']))
    db.commit()
    return jsonify({'ok': True})

# ─── ADMIN: SAQUES ────────────────────────────────────────
@app.route('/api/admin/withdrawals', methods=['GET'])
@require_admin
def admin_withdrawals():
    """Lista pedidos de saque (admin)"""
    db   = get_db()
    page = safe_int(request.args.get('page', 1), default=1, min_val=1)
    status_filter = request.args.get('status', '')
    limit  = 20
    offset = (page - 1) * limit
    if status_filter:
        rows  = db.execute(
            'SELECT wr.*, u.username FROM withdrawal_requests wr JOIN users u ON u.id = wr.user_id '
            'WHERE wr.status = ? ORDER BY wr.created_at DESC LIMIT ? OFFSET ?',
            (status_filter, limit, offset)
        ).fetchall()
        total = db.execute('SELECT COUNT(*) as c FROM withdrawal_requests WHERE status = ?', (status_filter,)).fetchone()['c']
    else:
        rows  = db.execute(
            'SELECT wr.*, u.username FROM withdrawal_requests wr JOIN users u ON u.id = wr.user_id '
            'ORDER BY wr.created_at DESC LIMIT ? OFFSET ?',
            (limit, offset)
        ).fetchall()
        total = db.execute('SELECT COUNT(*) as c FROM withdrawal_requests').fetchone()['c']
    return jsonify({'total': total, 'page': page, 'items': [dict(r) for r in rows]})

@app.route('/api/admin/withdrawals/<int:req_id>/approve', methods=['POST'])
@require_admin
def approve_withdrawal(req_id):
    """Marca saque como processado (admin)"""
    db = get_db()
    req = db.execute('SELECT * FROM withdrawal_requests WHERE id = ?', (req_id,)).fetchone()
    if not req:
        return jsonify({'error': 'Pedido não encontrado'}), 404
    if req['status'] != 'pending':
        return jsonify({'error': 'Pedido já processado'}), 409
    rows = db.execute(
        "UPDATE withdrawal_requests SET status='processed', processed_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'",
        (req_id,)
    ).rowcount
    if rows == 0:
        return jsonify({'error': 'Pedido já processado'}), 409
    db.commit()
    return jsonify({'ok': True})

# ─── PIX (Amplopay) ───────────────────────────────────────
@app.route('/api/pix/create', methods=['POST'])
@auth_required
def create_pix():
    """Cria cobrança Pix via Amplopay"""
    data   = request.json or {}
    try:
        amount = float(data.get('amount', 0))
    except (TypeError, ValueError):
        return jsonify({'error': 'Valor inválido'}), 400
    name   = (data.get('name') or g.user['username']).strip()
    email  = (data.get('email') or f"{g.user['username']}@knifehit.local").strip()
    cpf    = (data.get('cpf') or '00000000000').strip().replace('.','').replace('-','')

    if amount < 1:
        return jsonify({'error': 'Mínimo R$ 1,00'}), 400
    if amount > 500:
        return jsonify({'error': 'Máximo R$ 500,00 por depósito'}), 400

    coins_amount = int(amount)  # R$ 1 = 1 coin
    identifier   = f"kh_{g.user['id']}_{uuid.uuid4().hex[:10]}"
    # dueDate: amanhã (Amplopay exige > hoje)
    from datetime import timedelta
    due_date = (date.today() + timedelta(days=1)).strftime('%Y-%m-%d')
    phone    = (data.get('phone') or '11999999999').strip().replace(' ','').replace('-','').replace('(','').replace(')','')

    status_code, resp = amplo_post('/gateway/pix/receive', {
        'identifier': identifier,
        'amount':     amount,
        'dueDate':    due_date,
        'client': {
            'name':     name,
            'email':    email,
            'document': cpf,
            'phone':    phone
        },
        'products': [
            {'id': 'coins', 'name': f'{coins_amount} Coins Knife Hit', 'quantity': 1, 'price': amount}
        ],
        'metadata': {'userId': str(g.user['id']), 'coins': str(coins_amount)}
    })

    if status_code not in (200, 201):
        return jsonify({'error': 'Falha ao criar Pix', 'detail': resp}), 502

    transaction_id = resp.get('transactionId', identifier)
    pix_code       = resp.get('pix', {}).get('code', '')
    pix_qr_url     = resp.get('pix', {}).get('image', '')

    # Se Amplopay não retornou QR image, gera localmente em base64
    if not pix_qr_url and pix_code:
        try:
            import qrcode, io, base64
            qr = qrcode.QRCode(version=1, error_correction=qrcode.constants.ERROR_CORRECT_L, box_size=8, border=4)
            qr.add_data(pix_code)
            qr.make(fit=True)
            img = qr.make_image(fill_color='black', back_color='white')
            buf = io.BytesIO()
            img.save(buf, format='PNG')
            pix_qr_url = 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode()
        except Exception as e:
            pix_qr_url = f'https://api.qrserver.com/v1/create-qr-code/?size=250x250&data={urllib.parse.quote(pix_code)}'

    db = get_db()
    db.execute('''INSERT INTO pix_transactions (user_id, amount, coins_amount, status, pix_code, txid)
                  VALUES (?, ?, ?, 'pending', ?, ?)''',
               (g.user['id'], amount, coins_amount, pix_code, transaction_id))
    db.commit()

    return jsonify({
        'txid':        transaction_id,
        'identifier':  identifier,
        'amount':      amount,
        'coins_amount': coins_amount,
        'pix_code':    pix_code,
        'pix_qr':      pix_qr_url,
        'status':      'pending'
    }), 201


@app.route('/api/pix/check/<txid>', methods=['GET'])
@auth_required
def check_pix(txid):
    """Consulta status da cobrança Pix via Amplopay"""
    db = get_db()
    tx = db.execute('SELECT * FROM pix_transactions WHERE txid = ? AND user_id = ?',
                    (txid, g.user['id'])).fetchone()
    if not tx:
        return jsonify({'error': 'Transaction not found'}), 404

    # Expira automaticamente transações pendentes com mais de 24h
    if tx['status'] == 'pending':
        db.execute(
            "UPDATE pix_transactions SET status='expired' WHERE id=? AND status='pending' "
            "AND datetime(created_at) < datetime('now', '-24 hours')",
            (tx['id'],)
        )
        db.commit()
        tx = db.execute('SELECT * FROM pix_transactions WHERE id = ?', (tx['id'],)).fetchone()

    # Já confirmada localmente — retorna saldo real do usuário, não o valor da transação
    if tx['status'] == 'confirmed':
        user_row = db.execute('SELECT coins FROM users WHERE id = ?', (tx['user_id'],)).fetchone()
        return jsonify({'status': 'confirmed', 'coins': user_row['coins'] if user_row else 0, 'coins_added': tx['coins_amount']})

    # Consulta Amplopay pelo transactionId (endpoint por ID, não por identifier)
    status_code, resp = amplo_get(f'/gateway/transactions/{txid}')
    amplo_status = None
    if status_code == 200:
        items = resp if isinstance(resp, list) else resp.get('data', [resp])
        for item in items:
            if item.get('transactionId') == txid:
                amplo_status = item.get('status')
                break

    if amplo_status == 'OK':
        # UPDATE atômico garante que só UMA execução concorrente confirma o pagamento
        rows = db.execute(
            "UPDATE pix_transactions SET status='confirmed', paid_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'",
            (tx['id'],)
        ).rowcount
        if rows == 0:
            # Já confirmado por outra chamada concorrente — retorna saldo atual do usuário
            user_row = db.execute('SELECT coins FROM users WHERE id = ?', (tx['user_id'],)).fetchone()
            return jsonify({'status': 'confirmed', 'coins_added': tx['coins_amount'], 'coins': user_row['coins'] if user_row else 0})
        db.execute('UPDATE users SET coins=coins+?, total_coins_earned=total_coins_earned+? WHERE id=?',
                   (tx['coins_amount'], tx['coins_amount'], tx['user_id']))
        db.commit()
        # ─── Comissão do influencer (guard contra duplicata) ───
        user = db.execute('SELECT referred_by, coins FROM users WHERE id = ?', (tx['user_id'],)).fetchone()
        if user and user['referred_by']:
            influencer = db.execute('SELECT * FROM influencers WHERE code = ?', (user['referred_by'],)).fetchone()
            if influencer:
                comm = round(float(tx['amount']) * influencer['commission_percent'] / 100.0, 2)
                # INSERT OR IGNORE + rowcount evita race condition TOCTOU — idempotente com UNIQUE idx
                comm_rows = db.execute(
                    "INSERT OR IGNORE INTO commissions (influencer_id, transaction_id, amount, status) VALUES (?, ?, ?, 'paid')",
                    (influencer['id'], tx['id'], comm)).rowcount
                if comm_rows > 0:
                    db.execute('UPDATE influencers SET balance = balance + ?, total_earned = total_earned + ? WHERE id = ?',
                               (comm, comm, influencer['id']))
                    db.commit()
        # Retorna saldo real atualizado do usuário
        updated = db.execute('SELECT coins FROM users WHERE id = ?', (tx['user_id'],)).fetchone()
        return jsonify({'status': 'confirmed', 'coins_added': tx['coins_amount'], 'coins': updated['coins']})

    return jsonify({'status': tx['status'], 'amplo_status': amplo_status})


@app.route('/api/pix/webhook', methods=['POST'])
def pix_webhook():
    """Webhook Amplopay — confirma pagamento automaticamente"""
    # WEBHOOK_SECRET é obrigatório — deploy sem ele retorna 500 para não creditar pagamentos não verificados
    if not WEBHOOK_SECRET:
        return jsonify({'error': 'Webhook não configurado no servidor'}), 500
    sig      = request.headers.get('X-Webhook-Signature', '')
    raw_body = request.get_data()
    expected = _hmac.new(WEBHOOK_SECRET.encode(), raw_body, hashlib.sha256).hexdigest()
    if not _hmac.compare_digest(sig, expected):
        return jsonify({'error': 'Unauthorized'}), 401

    data = request.json or {}
    # Amplopay envia transactionId ou identifier
    transaction_id = data.get('transactionId') or data.get('identifier', '')
    amplo_status   = data.get('status', '')

    if not transaction_id:
        return jsonify({'error': 'Missing transactionId'}), 400

    db = get_db()
    tx = db.execute('SELECT * FROM pix_transactions WHERE txid = ?', (transaction_id,)).fetchone()
    if not tx:
        return jsonify({'error': 'Transaction not found'}), 404

    if amplo_status == 'OK':
        # Re-verifica com Amplopay antes de creditar — nunca confiar apenas no payload recebido
        verify_code, verify_resp = amplo_get(f'/gateway/transactions/{transaction_id}')
        real_status = None
        if verify_code == 200:
            vitems = verify_resp if isinstance(verify_resp, list) else verify_resp.get('data', [verify_resp])
            for vi in vitems:
                if vi.get('transactionId') == transaction_id:
                    real_status = vi.get('status')
                    break
        if real_status != 'OK':
            return jsonify({'ok': True, 'verified': False})
        # UPDATE atômico — evita crédito duplo se webhook e polling chegarem juntos
        rows = db.execute(
            "UPDATE pix_transactions SET status='confirmed', paid_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'",
            (tx['id'],)
        ).rowcount
        if rows > 0:
            db.execute('UPDATE users SET coins=coins+?, total_coins_earned=total_coins_earned+? WHERE id=?',
                       (tx['coins_amount'], tx['coins_amount'], tx['user_id']))
            db.commit()
            # ─── Comissão (guard contra duplicata) ───
            user = db.execute('SELECT referred_by FROM users WHERE id = ?', (tx['user_id'],)).fetchone()
            if user and user['referred_by']:
                influencer = db.execute('SELECT * FROM influencers WHERE code = ?', (user['referred_by'],)).fetchone()
                if influencer:
                    comm = round(float(tx['amount']) * influencer['commission_percent'] / 100.0, 2)
                    # INSERT OR IGNORE + rowcount evita race condition TOCTOU — idempotente com UNIQUE idx
                    comm_rows = db.execute(
                        "INSERT OR IGNORE INTO commissions (influencer_id, transaction_id, amount, status) VALUES (?, ?, ?, 'paid')",
                        (influencer['id'], tx['id'], comm)).rowcount
                    if comm_rows > 0:
                        db.execute('UPDATE influencers SET balance = balance + ?, total_earned = total_earned + ? WHERE id = ?',
                                   (comm, comm, influencer['id']))
                        db.commit()

    return jsonify({'ok': True})

# ─── GAME SYNC ────────────────────────────────────────────
@app.route('/api/game/session', methods=['POST'])
@auth_required
def save_session():
    """Salva resultado da partida"""
    data         = request.json or {}
    score        = safe_int(data.get('score', 0),        default=0, min_val=0, max_val=10_000_000)
    coins_earned = safe_int(data.get('coins_earned', 0), default=0, min_val=0, max_val=100_000)
    apples_hit   = safe_int(data.get('apples_hit', 0),  default=0, min_val=0, max_val=10_000)
    stage        = safe_int(data.get('stage', 1),        default=1, min_val=1, max_val=1_000)
    db = get_db()
    db.execute('''INSERT INTO game_sessions (user_id, score, coins_earned, apples_hit, stage)
                  VALUES (?, ?, ?, ?, ?)''',
               (g.user['id'], score, coins_earned, apples_hit, stage))
    
    # Nota: coins são gerenciados exclusivamente via resolve_bet.
    # save_session grava apenas estatísticas de partida (sem creditar coins).
    db.commit()
    user = db.execute('SELECT coins FROM users WHERE id = ?', (g.user['id'],)).fetchone()
    return jsonify({'coins': user['coins'], 'session_saved': True})

@app.route('/api/game/leaderboard', methods=['GET'])
def leaderboard():
    """Top 10 jogadores — coins omitidos da resposta pública (dado financeiro sensível)"""
    db = get_db()
    rows = db.execute('''SELECT username, total_coins_earned
                         FROM users ORDER BY total_coins_earned DESC LIMIT 10''').fetchall()
    return jsonify([{'username': r['username'],
                     'total_earned': r['total_coins_earned']} for r in rows])

@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({'status': 'ok', 'time': datetime.now().isoformat()})

# ─── ADMIN ────────────────────────────────────────────────
@app.route('/admin')
@app.route('/admin/')
def admin_panel():
    return send_from_directory('.', 'admin.html')

@app.route('/api/admin/stats', methods=['GET'])
@require_admin
def admin_stats():
    db = get_db()
    users      = db.execute('SELECT COUNT(*) as c FROM users').fetchone()['c']
    sessions   = db.execute('SELECT COUNT(*) as c FROM game_sessions').fetchone()['c']
    txs        = db.execute('SELECT COUNT(*) as c FROM pix_transactions').fetchone()['c']
    paid       = db.execute("SELECT COUNT(*) as c FROM pix_transactions WHERE status='confirmed'").fetchone()['c']
    revenue    = db.execute("SELECT COALESCE(SUM(amount),0) as s FROM pix_transactions WHERE status='confirmed'").fetchone()['s']
    # House margin from bets: sum of (amount wagered - payout returned) for resolved bets
    bet_revenue = db.execute(
        "SELECT COALESCE(SUM(amount - payout), 0) as s FROM bets WHERE status IN ('won', 'lost')"
    ).fetchone()['s']
    top_score  = db.execute('SELECT MAX(score) as s FROM game_sessions').fetchone()['s'] or 0
    return jsonify({
        'users': users, 'sessions': sessions,
        'transactions': txs, 'paid': paid,
        'revenue': round(float(revenue), 2),
        'bet_revenue': round(float(bet_revenue), 2),
        'top_score': top_score
    })

@app.route('/api/admin/transactions', methods=['GET'])
@require_admin
def admin_transactions():
    db   = get_db()
    page = safe_int(request.args.get('page', 1), default=1, min_val=1)
    limit = 20
    offset = (page - 1) * limit
    rows = db.execute('''
        SELECT pt.*, u.username FROM pix_transactions pt
        JOIN users u ON u.id = pt.user_id
        ORDER BY pt.created_at DESC LIMIT ? OFFSET ?
    ''', (limit, offset)).fetchall()
    total = db.execute('SELECT COUNT(*) as c FROM pix_transactions').fetchone()['c']
    return jsonify({
        'total': total, 'page': page,
        'items': [dict(r) for r in rows]
    })

@app.route('/api/admin/users', methods=['GET'])
@require_admin
def admin_users():
    db    = get_db()
    page  = safe_int(request.args.get('page', 1), default=1, min_val=1)
    limit = 20
    offset = (page - 1) * limit
    rows = db.execute('''
        SELECT id, username, coins, total_coins_earned, created_at,
               (SELECT COUNT(*) FROM game_sessions gs WHERE gs.user_id = users.id) as sessions,
               (SELECT COUNT(*) FROM pix_transactions pt WHERE pt.user_id = users.id AND pt.status='confirmed') as purchases
        FROM users ORDER BY created_at DESC LIMIT ? OFFSET ?
    ''', (limit, offset)).fetchall()
    total = db.execute('SELECT COUNT(*) as c FROM users').fetchone()['c']
    return jsonify({'total': total, 'page': page, 'items': [dict(r) for r in rows]})

@app.route('/api/admin/users/<int:user_id>/coins', methods=['POST'])
@require_admin
def admin_add_coins(user_id):
    data   = request.json or {}
    amount = safe_int(data.get('amount', 0), default=0, min_val=1)
    if amount < 1:
        return jsonify({'error': 'Quantidade inválida'}), 400
    db = get_db()
    user = db.execute('SELECT id FROM users WHERE id = ?', (user_id,)).fetchone()
    if not user:
        return jsonify({'error': 'Usuário não encontrado'}), 404
    db.execute('UPDATE users SET coins = coins + ?, total_coins_earned = total_coins_earned + ? WHERE id = ?',
               (amount, amount, user_id))
    db.commit()
    updated = db.execute('SELECT coins FROM users WHERE id = ?', (user_id,)).fetchone()
    return jsonify({'ok': True, 'coins': updated['coins']})

@app.route('/api/admin/leaderboard', methods=['GET'])
@require_admin
def admin_leaderboard():
    db   = get_db()
    rows = db.execute('''
        SELECT u.username, MAX(gs.score) as best_score, COUNT(gs.id) as games,
               u.coins, u.total_coins_earned
        FROM game_sessions gs JOIN users u ON u.id = gs.user_id
        GROUP BY gs.user_id ORDER BY best_score DESC LIMIT 20
    ''').fetchall()
    return jsonify([dict(r) for r in rows])

# ─── INFLUENCER TRACKING ──────────────────────────────────

@app.route('/api/influencer/register', methods=['POST'])
@require_admin
def register_influencer():
    """Cadastra novo influenciador — gera código único (requer admin)"""
    data = request.json or {}
    name = (data.get('name') or '').strip()
    instagram = (data.get('instagram') or '').strip()
    if not name:
        return jsonify({'error': 'Name required'}), 400
    commission = int(data.get('commission_percent', 50))
    if not (0 <= commission <= 100):
        return jsonify({'error': 'commission_percent deve ser entre 0 e 100'}), 400
    db = get_db()
    code = name.lower().replace(' ', '')[:12] + secrets.token_hex(3)
    db.execute('INSERT INTO influencers (name, code, instagram, commission_percent) VALUES (?, ?, ?, ?)',
               (name, code, instagram, commission))
    db.commit()
    return jsonify({'name': name, 'code': code, 'link': f'/?ref={code}', 'commission_percent': commission}), 201


@app.route('/api/influencer/dashboard/<code>', methods=['GET'])
@require_admin
def influencer_dashboard(code):
    """Dashboard do influenciador — cliques, cadastros, receita"""
    db = get_db()
    inf = db.execute('SELECT * FROM influencers WHERE code = ?', (code,)).fetchone()
    if not inf:
        return jsonify({'error': 'Influencer not found'}), 404
    
    clicks = db.execute('SELECT COUNT(*) as c FROM referrals WHERE influencer_id = ?', (inf['id'],)).fetchone()['c']
    
    # Receita: soma de comissões aprovadas
    paid = db.execute(
        "SELECT COALESCE(SUM(c.amount),0) as s FROM commissions c WHERE c.influencer_id = ? AND c.status = 'paid'",
        (inf['id'],)
    ).fetchone()['s']
    pending = db.execute(
        "SELECT COALESCE(SUM(c.amount),0) as s FROM commissions c WHERE c.influencer_id = ? AND c.status = 'pending'",
        (inf['id'],)
    ).fetchone()['s']
    
    # Últimos cadastros
    recent = db.execute('''
        SELECT u.username, r.registered_at FROM referrals r
        JOIN users u ON u.id = r.user_id
        WHERE r.influencer_id = ?
        ORDER BY r.registered_at DESC LIMIT 10
    ''', (inf['id'],)).fetchall()
    
    return jsonify({
        'name': inf['name'],
        'code': inf['code'],
        'commission_percent': inf['commission_percent'],
        'balance': round(float(inf['balance']), 2),
        'total_earned': round(float(inf['total_earned']), 2),
        'stats': {
            'clicks': clicks,
            'paid_commissions': round(float(paid), 2),
            'pending_commissions': round(float(pending), 2)
        },
        'recent_signups': [{'username': r['username'], 'at': r['registered_at']} for r in recent]
    })


@app.route('/api/admin/influencers', methods=['GET'])
@require_admin
def admin_influencers():
    """Admin — lista todos influenciadores"""
    db = get_db()
    rows = db.execute('''
        SELECT i.*, 
            (SELECT COUNT(*) FROM referrals r WHERE r.influencer_id = i.id) as clicks,
            (SELECT COALESCE(SUM(c.amount),0) FROM commissions c WHERE c.influencer_id = i.id AND c.status='paid') as paid
        FROM influencers i ORDER BY i.created_at DESC
    ''').fetchall()
    return jsonify([{
        'id': r['id'], 'name': r['name'], 'code': r['code'],
        'instagram': r['instagram'], 'commission_percent': r['commission_percent'],
        'balance': round(float(r['balance']), 2),
        'total_earned': round(float(r['total_earned']), 2),
        'clicks': r['clicks'],
        'paid': round(float(r['paid']), 2)
    } for r in rows])


# ─── BETTING ───────────────────────────────────────────────
@app.route('/api/bet/place', methods=['POST'])
@auth_required
def place_bet():
    """Aposta coins antes da partida"""
    # Rate limit por IP (60/min) e por usuário (30/min) — evita spam de apostas
    _rl = _rate_limit(f'bet_ip:{request.remote_addr}', 60, 60)
    if _rl:
        return _rl
    _rl = _rate_limit(f'bet_user:{g.user["id"]}', 30, 60)
    if _rl:
        return _rl
    data = request.json or {}
    amount = safe_int(data.get('amount', 0), default=0, min_val=1, max_val=10000)
    mode = data.get('mode', 'normal') or 'normal'
    if mode not in ('demo', 'normal'):
        return jsonify({'error': 'Invalid mode'}), 400
    # Use default=None so out-of-range or non-integer values are detectable (not silently coerced)
    knives = safe_int(data.get('knives', 3), default=None, min_val=1, max_val=15)

    if amount <= 0:
        return jsonify({'error': 'Invalid bet amount'}), 400
    if knives is None:
        return jsonify({'error': 'Invalid knife count (1-15)'}), 400

    db = get_db()
    # Impede múltiplas apostas pendentes simultâneas (evita exploit de apostas duplicadas)
    pending = db.execute(
        'SELECT COUNT(*) as c FROM bets WHERE user_id = ? AND status = ?',
        (g.user['id'], 'pending')
    ).fetchone()['c']
    if pending > 0:
        return jsonify({'error': 'Você já tem uma aposta em andamento'}), 409

    # UPDATE atômico com verificação de saldo — elimina race condition entre requisições concorrentes
    result = db.execute(
        'UPDATE users SET coins = coins - ? WHERE id = ? AND coins >= ?',
        (amount, g.user['id'], amount)
    )
    if result.rowcount == 0:
        return jsonify({'error': 'Insufficient coins'}), 402

    # Gera seed server-side para validação de stage (anti-exploit: cliente não pode
    # prever o max_stage derivado deste seed)
    server_seed = secrets.token_hex(16)
    db.execute('''INSERT INTO bets (user_id, amount, mode, knives, server_seed, status)
                  VALUES (?, ?, ?, ?, ?, 'pending')''',
               (g.user['id'], amount, mode, knives, server_seed))
    db.commit()

    bet_id = db.execute('SELECT last_insert_rowid()').fetchone()[0]
    updated = db.execute('SELECT coins FROM users WHERE id = ?', (g.user['id'],)).fetchone()

    return jsonify({
        'bet_id': bet_id,
        'amount': amount,
        'mode': mode,
        'knives': knives,
        'coins': updated['coins']
    }), 201

@app.route('/api/bet/resolve', methods=['POST'])
@auth_required
def resolve_bet():
    """Resolve aposta após game over"""
    data = request.json or {}
    bet_id = safe_int(data.get('bet_id', 0), default=0, min_val=1)
    stage  = safe_int(data.get('stage', 0), default=0, min_val=0)
    payout = safe_int(data.get('payout', 0), default=0, min_val=0)

    if bet_id <= 0:
        return jsonify({'error': 'Invalid bet_id'}), 400

    # Rejeita stage acima do máximo possível no jogo — impede exploit de stage=9999
    if stage > _MAX_STAGES:
        return jsonify({'error': f'Stage inválido (máx {_MAX_STAGES})'}), 400

    db = get_db()
    bet = db.execute('SELECT * FROM bets WHERE id = ? AND user_id = ? AND status = ?',
                     (bet_id, g.user['id'], 'pending')).fetchone()
    if not bet:
        return jsonify({'error': 'Bet not found or already resolved'}), 404

    # Valida stage contra seed server-side: cada aposta tem um max_stage aleatório
    # derivado do seed gerado em place_bet(). Cliente não pode prever nem forjar.
    max_stage = _max_stage_from_seed(bet['server_seed'])
    if stage > max_stage:
        stage = max_stage

    # Valida payout server-side usando knives do registro da aposta (não do cliente)
    # e stage já validado acima — impede inflação via cliente
    max_allowed = _server_max_payout(bet['amount'], stage, bet['knives'])
    if payout > max_allowed:
        payout = max_allowed

    profit = payout - bet['amount']
    multiplier = round(payout / bet['amount'], 2) if bet['amount'] > 0 else 0

    if payout == 0:
        status = 'lost'
    elif payout >= bet['amount']:
        status = 'won'
    else:
        status = 'partial'

    # AND status='pending' previne double-resolve: segunda requisição concorrente
    # que passou pelo SELECT anterior não consegue atualizar e rowcount será 0
    upd = db.execute('''UPDATE bets SET stage_reached=?, multiplier=?, payout=?, profit=?,
                  status=?, resolved_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending' ''',
               (stage, multiplier, payout, profit, status, bet_id))
    if upd.rowcount == 0:
        db.rollback()
        return jsonify({'error': 'Bet already resolved'}), 409

    # Credita ganhos
    if payout > 0:
        db.execute('UPDATE users SET coins = coins + ?, total_coins_earned = total_coins_earned + ? WHERE id = ?',
                   (payout, max(0, profit), g.user['id']))

    db.commit()
    updated = db.execute('SELECT coins FROM users WHERE id = ?', (g.user['id'],)).fetchone()

    return jsonify({
        'bet_id': bet_id,
        'status': status,
        'stage': stage,
        'multiplier': multiplier,
        'payout': payout,
        'profit': profit,
        'coins': updated['coins']
    })

@app.route('/api/bet/history', methods=['GET'])
@auth_required
def bet_history():
    """Histórico de apostas do usuário"""
    db = get_db()
    page = safe_int(request.args.get('page', 1), default=1, min_val=1)
    limit = 20
    offset = (page - 1) * limit

    rows = db.execute('''SELECT * FROM bets WHERE user_id = ?
                         ORDER BY created_at DESC LIMIT ? OFFSET ?''',
                      (g.user['id'], limit, offset)).fetchall()
    total = db.execute('SELECT COUNT(*) as c FROM bets WHERE user_id = ?',
                       (g.user['id'],)).fetchone()['c']

    return jsonify({
        'total': total,
        'page': page,
        'items': [dict(r) for r in rows]
    })

# ─── MAIN ─────────────────────────────────────────────────
# Garante init_db() em ambientes WSGI (gunicorn/uWSGI) onde __main__ não executa
with app.app_context():
    init_db()

if __name__ == '__main__':
    import os as _os
    _is_dev = _os.environ.get('FLASK_ENV') == 'development'
    print('Knife Hit Backend MVP — http://localhost:5001')
    app.run(host='127.0.0.1', port=5001, debug=_is_dev, threaded=True, use_reloader=False)
