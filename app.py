#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Servidor Flask para Menino do Alho
API REST para gerenciar Clientes, Produtos e Vendas
"""

from flask import Flask, request, jsonify, send_from_directory, render_template, redirect, url_for, g, has_request_context
from flask_cors import CORS
from flask_login import LoginManager, UserMixin, login_user, logout_user, login_required, current_user
from flask_caching import Cache
from werkzeug.security import generate_password_hash, check_password_hash
from functools import wraps
from dotenv import load_dotenv
import sqlite3
import os
import io
import base64
import csv
from datetime import datetime, timedelta
import json
import re

# Carregar variáveis de ambiente do arquivo .env
load_dotenv()

app = Flask(__name__, static_folder='.', static_url_path='', template_folder='templates')
CORS(app)  # Permitir requisições do frontend

# Chave secreta para sessões (use variável de ambiente em produção)
app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'menino-do-alho-secret-key-trocar-em-producao')

# Cache (SimpleCache, 5 min) para listas pesadas (dropdowns)
app.config['CACHE_TYPE'] = 'SimpleCache'
app.config['CACHE_DEFAULT_TIMEOUT'] = 300
cache = Cache(app)

# Código de convite para cadastro (use variável de ambiente em produção)
CODIGO_CONVITE = os.environ.get('CODIGO_CONVITE', 'ALHO2026')

# -----------------------------------------------------------------------------
# Banco de dados: SQLite (local) ou PostgreSQL (Render)
# -----------------------------------------------------------------------------

DATABASE_URL = os.environ.get('DATABASE_URL')
IS_POSTGRES = bool(DATABASE_URL)

if IS_POSTGRES:
    import psycopg2
    from psycopg2 import pool as pg_pool
    from psycopg2.extras import RealDictCursor

    if DATABASE_URL.startswith('postgres://'):
        DATABASE_URL = DATABASE_URL.replace('postgres://', 'postgresql://', 1)

    db_pool = pg_pool.ThreadedConnectionPool(minconn=1, maxconn=10, dsn=DATABASE_URL)
    print("Conectado ao PostgreSQL! (pool min=1, max=10)")

    class _PooledConnection:
        """Wrapper que devolve a conexão ao pool em close() e usa RealDictCursor."""

        def __init__(self, conn, pool):
            self._conn = conn
            self._pool = pool

        def cursor(self, *a, **kw):
            kw.pop('cursor_factory', None)
            return self._conn.cursor(*a, cursor_factory=RealDictCursor, **kw)

        def commit(self):
            return self._conn.commit()

        def rollback(self):
            return self._conn.rollback()

        def close(self):
            # Em request: teardown faz putconn; evita double-put.
            if has_request_context() and 'db_conn' in g and g.db_conn is self:
                return
            self._pool.putconn(self._conn)

        def __getattr__(self, name):
            return getattr(self._conn, name)
else:
    DB_PATH = 'database.db'
    db_pool = None


def _adapt_sql(sql: str) -> str:
    """Converte placeholders para o banco atual. SQLite usa '?', Postgres usa '%s'."""
    if IS_POSTGRES:
        # Observação: assume que '?' só é usado como placeholder (padrão deste projeto).
        return sql.replace('?', '%s')
    return sql


def get_db_connection():
    """Obter conexão com o banco de dados (PostgreSQL via pool ou SQLite).
    Em request: reutiliza g.db_conn se existir; senão getconn, guarda em g e retorna."""
    if IS_POSTGRES:
        if has_request_context() and 'db_conn' in g:
            return g.db_conn
        raw = db_pool.getconn()
        wrapped = _PooledConnection(raw, db_pool)
        if has_request_context():
            g.db_conn = wrapped
        return wrapped
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


@app.teardown_appcontext
def _teardown_db(exception=None):
    """Devolve conexão ao pool ao fim de cada request (sucesso ou erro)."""
    if not IS_POSTGRES:
        return
    if 'db_conn' in g:
        raw = g.db_conn._conn
        del g.db_conn
        db_pool.putconn(raw)


def db_execute(conn, sql: str, params=None, fetchone=False, fetchall=False):
    """Executa SQL com compatibilidade de placeholders."""
    params = params or ()
    cur = conn.cursor()
    cur.execute(_adapt_sql(sql), params)
    if fetchone:
        row = cur.fetchone()
        return row
    if fetchall:
        rows = cur.fetchall()
        return rows
    return None


def db_insert_returning_id(conn, sql: str, params=None) -> int:
    """Executa INSERT e retorna o id gerado (SQLite lastrowid / Postgres RETURNING)."""
    params = params or ()
    cur = conn.cursor()
    if IS_POSTGRES:
        cur.execute(_adapt_sql(sql) + " RETURNING id", params)
        row = cur.fetchone()
        return int(row['id'])
    cur.execute(sql, params)
    return int(cur.lastrowid)


def _parse_data_chegada(s):
    """Converte string de data (DD/MM/YYYY ou YYYY-MM-DD) para YYYY-MM-DD compatível com o banco."""
    if not s:
        raise ValueError('Data de chegada não fornecida')
    s = str(s).strip()
    if re.match(r'^\d{1,2}/\d{1,2}/\d{4}$', s):
        dt = datetime.strptime(s, '%d/%m/%Y')
        return dt.strftime('%Y-%m-%d')
    if re.match(r'^\d{4}-\d{2}-\d{2}$', s):
        return s
    raise ValueError(f'Formato de data inválido: {s}')


def _data_para_iso(val):
    """Serializa data_chegada para string ISO (YYYY-MM-DD) no JSON."""
    if val is None:
        return None
    if hasattr(val, 'strftime'):
        return val.strftime('%Y-%m-%d')
    s = str(val).strip()
    m = re.match(r'^(\d{4}-\d{2}-\d{2})', s)
    return m.group(1) if m else None


# -----------------------------------------------------------------------------
# Modelo User (Flask-Login)
# -----------------------------------------------------------------------------

class User(UserMixin):
    def __init__(self, id, username, password_hash, role='editor'):
        self.id = id
        self.username = username
        self.password_hash = password_hash
        self.role = (role or 'editor').lower()

    @staticmethod
    def get_by_id(user_id):
        conn = get_db_connection()
        row = db_execute(conn, 'SELECT id, username, password_hash, role FROM usuarios WHERE id = ?', (user_id,), fetchone=True)
        if row is None:
            return None
        r = dict(row) if not IS_POSTGRES else row
        return User(r['id'], r['username'], r['password_hash'], r.get('role'))

    @staticmethod
    def get_by_username(username):
        conn = get_db_connection()
        row = db_execute(conn, 'SELECT id, username, password_hash, role FROM usuarios WHERE username = ?', (username,), fetchone=True)
        if row is None:
            return None
        r = dict(row) if not IS_POSTGRES else row
        return User(r['id'], r['username'], r['password_hash'], r.get('role'))

    @staticmethod
    def get_all():
        conn = get_db_connection()
        rows = db_execute(conn, 'SELECT id, username, role FROM usuarios ORDER BY id', fetchall=True)
        out = []
        for r in rows or []:
            d = dict(r) if not IS_POSTGRES else r
            out.append({'id': d['id'], 'username': d['username'], 'role': d.get('role') or 'editor'})
        return out

    @staticmethod
    def update_role(user_id, role):
        conn = get_db_connection()
        db_execute(conn, 'UPDATE usuarios SET role = ? WHERE id = ?', (role, user_id))
        conn.commit()

    @staticmethod
    def get_profile(user_id):
        conn = get_db_connection()
        row = db_execute(conn, 'SELECT id, username, role, email FROM usuarios WHERE id = ?', (user_id,), fetchone=True)
        if row is None:
            return None
        d = dict(row) if not IS_POSTGRES else row
        return {'username': d['username'], 'role': d.get('role') or 'editor', 'email': d.get('email') or ''}

    @staticmethod
    def update_profile(user_id, email=None, password_hash=None):
        conn = get_db_connection()
        cur = conn.cursor()
        updates, params = [], []
        if email is not None:
            updates.append('email = ?')
            params.append((email or '').strip() or None)
        if password_hash is not None:
            updates.append('password_hash = ?')
            params.append(password_hash)
        if updates:
            params.append(user_id)
            cur.execute(_adapt_sql('UPDATE usuarios SET ' + ', '.join(updates) + ' WHERE id = ?'), params)
        conn.commit()

# -----------------------------------------------------------------------------
# LoginManager
# -----------------------------------------------------------------------------

login_manager = LoginManager()
login_manager.init_app(app)
login_manager.login_view = 'login'
login_manager.login_message = 'Faça login para acessar o sistema.'

@login_manager.user_loader
def load_user(user_id):
    return User.get_by_id(int(user_id))

@login_manager.unauthorized_handler
def unauthorized():
    """Para rotas /api/* retornar 401 JSON; para o resto, redirecionar para login."""
    if request.path.startswith('/api/'):
        return jsonify({'error': 'Não autorizado', 'login_required': True}), 401
    return redirect(url_for('login'))

def require_role(*roles):
    """Decorador: só permite acesso se current_user.role estiver em roles."""
    def decorator(f):
        @wraps(f)
        def inner(*args, **kwargs):
            if not current_user.is_authenticated:
                if request.path.startswith('/api/'):
                    return jsonify({'error': 'Não autorizado', 'login_required': True}), 401
                return redirect(url_for('login'))
            r = (current_user.role or 'editor').lower()
            if r not in [s.lower() for s in roles]:
                if request.path.startswith('/api/'):
                    return jsonify({'error': 'Acesso negado. Permissão insuficiente.'}), 403
                return redirect(url_for('index'))
            return f(*args, **kwargs)
        return inner
    return decorator

def require_can_edit(f):
    """Decorador: viewer não pode criar/editar/excluir."""
    @wraps(f)
    def inner(*args, **kwargs):
        if not current_user.is_authenticated:
            if request.path.startswith('/api/'):
                return jsonify({'error': 'Não autorizado', 'login_required': True}), 401
            return redirect(url_for('login'))
        r = (current_user.role or 'editor').lower()
        if r == 'viewer':
            if request.path.startswith('/api/'):
                return jsonify({'error': 'Acesso negado. Visualizadores não podem alterar dados.'}), 403
            return jsonify({'error': 'Acesso negado. Visualizadores não podem alterar dados.'}), 403
        return f(*args, **kwargs)
    return inner

def init_db():
    """Inicializar banco de dados (SQLite/PostgreSQL) - Cria tabelas se não existirem"""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        if IS_POSTGRES:
            id_pk = "SERIAL PRIMARY KEY"
        else:
            id_pk = "INTEGER PRIMARY KEY AUTOINCREMENT"
        
        # Tabela de Clientes
        cursor.execute(_adapt_sql(f'''
            CREATE TABLE IF NOT EXISTS clientes (
                id {id_pk},
                nome TEXT NOT NULL,
                razao_social TEXT NOT NULL,
                cnpj TEXT NOT NULL,
                cidade TEXT NOT NULL,
                created_by TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        '''))
        
        # Tabela de Produtos (Entradas)
        cursor.execute(_adapt_sql(f'''
            CREATE TABLE IF NOT EXISTS produtos (
                id {id_pk},
                tipo TEXT NOT NULL,
                nacionalidade TEXT NOT NULL,
                marca TEXT NOT NULL,
                tamanho TEXT NOT NULL,
                nome TEXT NOT NULL,
                preco_custo REAL NOT NULL,
                quantidade INTEGER NOT NULL,
                total REAL NOT NULL,
                data_chegada DATE NOT NULL,
                caminhoneiro TEXT,
                fornecedor TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        '''))
        
        # Tabela de Vendas
        cursor.execute(_adapt_sql(f'''
            CREATE TABLE IF NOT EXISTS vendas (
                id {id_pk},
                cliente_id INTEGER NOT NULL,
                nf TEXT NOT NULL,
                produto TEXT NOT NULL,
                preco_venda REAL NOT NULL,
                quantidade INTEGER NOT NULL,
                total_venda REAL NOT NULL,
                lucro REAL NOT NULL,
                data DATE NOT NULL,
                empresa_faturadora TEXT NOT NULL,
                preco_custo REAL,
                created_by TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        '''))
        
        # Tabela de Usuários (autenticação)
        cursor.execute(_adapt_sql(f'''
            CREATE TABLE IF NOT EXISTS usuarios (
                id {id_pk},
                username TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                role TEXT DEFAULT 'editor',
                email TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        '''))
        
        # Migrações: adicionar colunas se não existirem (bancos antigos)
        if IS_POSTGRES:
            for alter_sql in [
                "ALTER TABLE clientes ADD COLUMN IF NOT EXISTS created_by TEXT",
                "ALTER TABLE vendas ADD COLUMN IF NOT EXISTS created_by TEXT",
                "ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'editor'",
                "ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS email TEXT",
            ]:
                cursor.execute(alter_sql)
        else:
            for alter_sql in [
                "ALTER TABLE clientes ADD COLUMN created_by TEXT",
                "ALTER TABLE vendas ADD COLUMN created_by TEXT",
                "ALTER TABLE usuarios ADD COLUMN role TEXT DEFAULT 'editor'",
                "ALTER TABLE usuarios ADD COLUMN email TEXT",
            ]:
                try:
                    cursor.execute(alter_sql)
                except sqlite3.OperationalError:
                    pass  # coluna já existe
        
        # Criar índices
        cursor.execute(_adapt_sql('CREATE INDEX IF NOT EXISTS idx_vendas_cliente ON vendas(cliente_id)'))
        cursor.execute(_adapt_sql('CREATE INDEX IF NOT EXISTS idx_vendas_produto ON vendas(produto)'))
        cursor.execute(_adapt_sql('CREATE INDEX IF NOT EXISTS idx_vendas_data ON vendas(data)'))
        cursor.execute(_adapt_sql('CREATE INDEX IF NOT EXISTS idx_clientes_nome ON clientes(nome)'))
        cursor.execute(_adapt_sql('CREATE INDEX IF NOT EXISTS idx_clientes_cnpj ON clientes(cnpj)'))
        
        conn.commit()
        conn.close()
        print("✅ Banco de dados inicializado com sucesso!")
    except Exception as e:
        print(f"❌ Erro ao inicializar banco de dados: {e}")
        raise

# Forçar a criação das tabelas assim que o app é criado
# Usando app_context() para garantir que esteja no contexto correto do Flask
with app.app_context():
    print("🔧 Inicializando banco de dados...")
    init_db()

# ============================================
# ROTAS DE AUTENTICAÇÃO (sem @login_required)
# ============================================

@app.route('/login', methods=['GET', 'POST'])
def login():
    """Página de login e validação"""
    if current_user.is_authenticated:
        return redirect(url_for('index'))
    if request.method == 'POST':
        data = request.get_json(silent=True) or request.form
        username = (data.get('username') or '').strip()
        password = data.get('password') or ''
        if not username or not password:
            if request.is_json:
                return jsonify({'error': 'Usuário e senha são obrigatórios.'}), 400
            return render_template('login.html', error='Usuário e senha são obrigatórios.')
        user = User.get_by_username(username)
        if user is None or not check_password_hash(user.password_hash, password):
            if request.is_json:
                return jsonify({'error': 'Usuário ou senha incorretos.'}), 401
            return render_template('login.html', error='Usuário ou senha incorretos.')
        login_user(user)
        if request.is_json:
            return jsonify({'success': True, 'redirect': url_for('index')}), 200
        return redirect(url_for('index'))
    return render_template('login.html')

@app.route('/logout')
def logout():
    """Encerrar sessão e redirecionar para login"""
    logout_user()
    return redirect(url_for('login'))

@app.route('/register', methods=['GET', 'POST'])
def register():
    """Página de cadastro com validação por código de convite"""
    if current_user.is_authenticated:
        return redirect(url_for('index'))
    if request.method == 'POST':
        data = request.form
        username = (data.get('username') or '').strip()
        password = data.get('password') or ''
        codigo_convite = (data.get('codigo_convite') or '').strip()
        if not codigo_convite:
            return render_template('register.html', error='Código de convite é obrigatório.', username=username)
        if codigo_convite != CODIGO_CONVITE:
            return render_template('register.html',
                error='Código de convite inválido. Peça autorização ao administrador.',
                username=username)
        if not username:
            return render_template('register.html', error='Usuário é obrigatório.')
        if not password:
            return render_template('register.html', error='Senha é obrigatória.', username=username)
        confirm_password = data.get('confirm_password') or ''
        if password != confirm_password:
            return render_template('register.html',
                error='As senhas não coincidem. Tente novamente.',
                username=username)
        if User.get_by_username(username) is not None:
            return render_template('register.html', error='Este usuário já está em uso. Escolha outro.', username=username)
        pw_hash = generate_password_hash(password)
        conn = get_db_connection()
        cur = conn.cursor()
        try:
            cur.execute(_adapt_sql('INSERT INTO usuarios (username, password_hash, role) VALUES (?, ?, ?)'), (username, pw_hash, 'editor'))
            conn.commit()
        except Exception:
            conn.rollback()
            conn.close()
            return render_template('register.html', error='Este usuário já está em uso. Escolha outro.', username=username)
        conn.close()
        return redirect(url_for('login'))
    return render_template('register.html')

@app.route('/api/me', methods=['GET'])
@login_required
def api_me():
    """Retorna dados do usuário logado (username, role) para o frontend."""
    return jsonify({
        'username': current_user.username,
        'role': (current_user.role or 'editor').lower()
    }), 200

@app.route('/setup-admin-master')
@login_required
def setup_admin_master():
    """Rota temporária: torna o usuário atual admin. Use para promover o primeiro admin."""
    User.update_role(current_user.id, 'admin')
    return redirect(url_for('index'))

# ============================================
# ROTAS DE CLIENTES
# ============================================

@app.route('/api/clientes', methods=['GET'])
@login_required
@cache.cached(timeout=300)
def get_clientes():
    """Obter todos os clientes"""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute('SELECT * FROM clientes ORDER BY id')
        clientes = []
        for row in cursor.fetchall():
            cliente = dict(row)
            cliente['razaoSocial'] = cliente.pop('razao_social')
            cliente['createdBy'] = cliente.pop('created_by', None)
            clientes.append(cliente)
        conn.close()
        return jsonify(clientes), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/clientes', methods=['POST'])
@login_required
@require_can_edit
def create_cliente():
    """Criar novo cliente"""
    try:
        data = request.json
        conn = get_db_connection()
        created_by = current_user.username if current_user.is_authenticated else None
        cliente_id = db_insert_returning_id(
            conn,
            "INSERT INTO clientes (nome, razao_social, cnpj, cidade, created_by) VALUES (?, ?, ?, ?, ?)",
            (data['nome'], data['razaoSocial'], data['cnpj'], data['cidade'], created_by),
        )
        conn.commit()
        conn.close()
        cache.clear()
        return jsonify({'id': cliente_id, 'message': 'Cliente criado com sucesso'}), 201
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/clientes/<int:cliente_id>', methods=['PUT'])
@login_required
@require_can_edit
def update_cliente(cliente_id):
    """Atualizar cliente"""
    try:
        data = request.json
        conn = get_db_connection()
        cursor = conn.cursor()
        
        cursor.execute(_adapt_sql('''
            UPDATE clientes 
            SET nome = ?, razao_social = ?, cnpj = ?, cidade = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        '''), (data['nome'], data['razaoSocial'], data['cnpj'], data['cidade'], cliente_id))
        
        conn.commit()
        conn.close()
        cache.clear()
        return jsonify({'message': 'Cliente atualizado com sucesso'}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/clientes/<int:cliente_id>', methods=['DELETE'])
@login_required
@require_can_edit
def delete_cliente(cliente_id):
    """Excluir cliente"""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute(_adapt_sql('DELETE FROM clientes WHERE id = ?'), (cliente_id,))
        conn.commit()
        conn.close()
        cache.clear()
        return jsonify({'message': 'Cliente excluído com sucesso'}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/clientes/excluir-massa', methods=['POST'])
@login_required
@require_can_edit
def excluir_clientes_massa():
    """Excluir clientes em massa a partir de uma lista de IDs."""
    try:
        data = request.json or {}
        ids = data.get('ids') or []
        ids = [int(i) for i in ids if str(i).isdigit()]
        if not ids:
            return jsonify({'error': 'Nenhum ID válido fornecido.'}), 400

        conn = get_db_connection()
        cursor = conn.cursor()
        try:
            if IS_POSTGRES:
                cursor.execute('DELETE FROM clientes WHERE id = ANY(%s)', (ids,))
            else:
                placeholders = ','.join(['?'] * len(ids))
                cursor.execute(f'DELETE FROM clientes WHERE id IN ({placeholders})', ids)
            conn.commit()
        except Exception as e:
            conn.rollback()
            msg = str(e).lower()
            if 'foreign key' in msg or 'violates foreign key constraint' in msg or 'constraint failed' in msg:
                return jsonify({'error': 'Não é possível excluir clientes que já possuem vendas registradas. Exclua as vendas primeiro.'}), 400
            raise
        finally:
            conn.close()

        cache.clear()
        return jsonify({'deleted': len(ids)}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/clientes/<int:cliente_id>/vendas', methods=['GET'])
@login_required
def get_vendas_cliente(cliente_id):
    """Obter todas as vendas de um cliente específico"""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Buscar vendas do cliente ordenadas por data (mais recente primeiro)
        cursor.execute(_adapt_sql('''
            SELECT * FROM vendas 
            WHERE cliente_id = ?
            ORDER BY data DESC, id DESC
        '''), (cliente_id,))
        
        vendas = []
        for row in cursor.fetchall():
            venda = dict(row)
            venda['clienteId'] = venda.pop('cliente_id')
            venda['precoVenda'] = venda.pop('preco_venda')
            venda['totalVenda'] = venda.pop('total_venda')
            venda['empresaFaturadora'] = venda.pop('empresa_faturadora')
            venda['precoCusto'] = venda.pop('preco_custo', 0)
            venda['createdBy'] = venda.pop('created_by', None)
            vendas.append(venda)
        
        conn.close()
        return jsonify(vendas), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/produtos/historico', methods=['GET'])
@login_required
def get_historico_produto():
    """Obter histórico completo de um produto (entradas e vendas)"""
    try:
        produto_nome = request.args.get('nome')
        if not produto_nome:
            return jsonify({'error': 'Nome do produto não fornecido'}), 400
        
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Calcular total de entradas
        cursor.execute(_adapt_sql('''
            SELECT COALESCE(SUM(quantidade), 0) as total_entrado,
                   MAX(preco_custo) as preco_custo,
                   MAX(marca) as marca
            FROM produtos
            WHERE nome = ?
        '''), (produto_nome,))
        entrada_result = cursor.fetchone()
        total_entrado = entrada_result['total_entrado'] or 0
        preco_custo = entrada_result['preco_custo'] or 0
        marca = entrada_result['marca'] or ''
        
        # Buscar todas as vendas do produto com informações do cliente
        cursor.execute(_adapt_sql('''
            SELECT v.*, c.nome as cliente_nome
            FROM vendas v
            LEFT JOIN clientes c ON v.cliente_id = c.id
            WHERE v.produto = ?
            ORDER BY v.data DESC, v.id DESC
        '''), (produto_nome,))
        
        vendas = []
        total_vendido = 0
        
        for row in cursor.fetchall():
            venda = dict(row)
            # Converter nomes de colunas para formato camelCase
            venda['clienteId'] = venda.pop('cliente_id')
            venda['precoVenda'] = venda.pop('preco_venda')
            venda['totalVenda'] = venda.pop('total_venda')
            venda['empresaFaturadora'] = venda.pop('empresa_faturadora')
            venda['precoCusto'] = venda.pop('preco_custo', 0)
            venda['clienteNome'] = venda.pop('cliente_nome', 'Cliente não encontrado')
            venda['createdBy'] = venda.pop('created_by', None)
            
            total_vendido += venda.get('quantidade', 0)
            vendas.append(venda)
        
        saldo_estoque = total_entrado - total_vendido
        
        conn.close()
        
        return jsonify({
            'vendas': vendas,
            'resumo': {
                'totalEntrado': total_entrado,
                'totalVendido': total_vendido,
                'saldoEstoque': saldo_estoque,
                'precoCusto': preco_custo,
                'marca': marca
            }
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/clientes/importar', methods=['POST'])
@login_required
@require_can_edit
def importar_clientes():
    """Importar lista de clientes via upload de arquivo (CSV ou Excel). Apenas admin/editor."""
    # Lazy loading: pandas (e openpyxl via read_excel) só carregam quando esta rota é chamada.
    import pandas as pd

    try:
        f = request.files.get('file') or request.files.get('arquivo')
        if not f or f.filename == '':
            return jsonify({'error': 'Nenhum arquivo enviado. Selecione um CSV ou Excel.'}), 400
        
        buf = io.BytesIO(f.read())
        fn = (f.filename or '').lower()
        
        if fn.endswith('.csv'):
            df = pd.read_csv(buf, sep=None, engine='python', encoding='utf-8', on_bad_lines='skip')
        elif fn.endswith('.xlsx'):
            df = pd.read_excel(buf, engine='openpyxl')
        else:
            return jsonify({'error': 'Formato não suportado. Use .csv ou .xlsx.'}), 400
        
        df = df.astype(str).replace('nan', '')
        if len(df) == 0:
            return jsonify({'error': 'Arquivo sem linhas de dados.'}), 400
        
        cols = [str(c).strip().lower() for c in df.columns]
        col_map = {}
        for want, aliases in [
            ('nome', ['nome', 'name']),
            ('razao_social', ['razao social', 'razao_social', 'razão social']),
            ('cnpj', ['cnpj']),
            ('cidade', ['cidade', 'city']),
        ]:
            for a in aliases:
                if a in cols:
                    col_map[want] = df.columns[cols.index(a)]
                    break
        if len(col_map) < 4 and len(df.columns) >= 4:
            col_map = {'nome': df.columns[0], 'razao_social': df.columns[1], 'cnpj': df.columns[2], 'cidade': df.columns[3]}
        
        if len(col_map) < 4:
            return jsonify({'error': 'Arquivo deve ter colunas: Nome, Razão Social, CNPJ, Cidade (ou 4 primeiras).'}), 400
        
        conn = get_db_connection()
        cursor = conn.cursor()
        created_by = current_user.username if current_user.is_authenticated else None
        criados = 0
        atualizados = 0
        erros = []
        
        for idx, row in df.iterrows():
            try:
                nome = str(row[col_map['nome']]).strip()
                razao_social = str(row[col_map['razao_social']]).strip()
                cnpj = str(row[col_map['cnpj']]).strip()
                cidade = str(row[col_map['cidade']]).strip()
                if not nome or not razao_social or not cnpj or not cidade:
                    erros.append(f'Linha {idx + 1}: Campos obrigatórios vazios')
                    continue
                cnpj_limpo = re.sub(r'\D', '', cnpj)
                cursor.execute(_adapt_sql(
                    "SELECT id FROM clientes WHERE REPLACE(REPLACE(REPLACE(REPLACE(cnpj, '.', ''), '/', ''), '-', ''), ' ', '') = ?"
                ), (cnpj_limpo,))
                cliente_existente = cursor.fetchone()
                if cliente_existente:
                    fid = cliente_existente['id']
                    cursor.execute(_adapt_sql('''
                        UPDATE clientes SET nome = ?, razao_social = ?, cidade = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
                    '''), (nome, razao_social, cidade, fid))
                    atualizados += 1
                else:
                    cursor.execute(_adapt_sql('''
                        INSERT INTO clientes (nome, razao_social, cnpj, cidade, created_by) VALUES (?, ?, ?, ?, ?)
                    '''), (nome, razao_social, cnpj, cidade, created_by))
                    criados += 1
            except Exception as e:
                erros.append(f'Linha {idx + 1}: {str(e)}')
                continue
        
        conn.commit()
        conn.close()
        cache.clear()
        return jsonify({
            'criados': criados,
            'atualizados': atualizados,
            'total': len(df),
            'erros': erros
        }), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500

# ============================================
# ROTAS DE PRODUTOS
# ============================================

@app.route('/api/produtos', methods=['GET'])
@login_required
@cache.cached(timeout=300)
def get_produtos():
    """Obter todos os produtos"""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute('SELECT * FROM produtos ORDER BY id')
        produtos = []
        for row in cursor.fetchall():
            produto = dict(row)
            produto['precoCusto'] = produto.pop('preco_custo')
            produto['dataChegada'] = _data_para_iso(produto.pop('data_chegada'))
            produtos.append(produto)
        conn.close()
        return jsonify(produtos), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/produtos', methods=['POST'])
@login_required
@require_can_edit
def create_produto():
    """Criar novo produto. O campo nome vem do frontend com formato
    TIPO + MARCA + TAMANHO + ' (DD/MM/YYYY)' para diferenciar lotes."""
    try:
        data = request.json
        data_chegada_iso = _parse_data_chegada(data.get('dataChegada'))
        conn = get_db_connection()
        produto_id = db_insert_returning_id(
            conn,
            '''INSERT INTO produtos (tipo, nacionalidade, marca, tamanho, nome,
                                preco_custo, quantidade, total, data_chegada,
                                caminhoneiro, fornecedor)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)''',
            (
                data['tipo'], data['nacionalidade'], data['marca'], data['tamanho'],
                data['nome'], data['precoCusto'], data['quantidade'], data['total'],
                data_chegada_iso, data.get('caminhoneiro', ''), data['fornecedor']
            ),
        )
        conn.commit()
        conn.close()
        cache.clear()
        return jsonify({'id': produto_id, 'message': 'Produto criado com sucesso'}), 201
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/produtos/<int:produto_id>', methods=['PUT'])
@login_required
@require_can_edit
def update_produto(produto_id):
    """Atualizar produto"""
    try:
        data = request.json
        data_chegada_iso = _parse_data_chegada(data.get('dataChegada'))
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute(_adapt_sql('''
            UPDATE produtos 
            SET tipo = ?, nacionalidade = ?, marca = ?, tamanho = ?, nome = ?,
                preco_custo = ?, quantidade = ?, total = ?, data_chegada = ?,
                caminhoneiro = ?, fornecedor = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        '''), (
            data['tipo'], data['nacionalidade'], data['marca'], data['tamanho'],
            data['nome'], data['precoCusto'], data['quantidade'], data['total'],
            data_chegada_iso, data.get('caminhoneiro', ''), data['fornecedor'],
            produto_id
        ))
        
        conn.commit()
        conn.close()
        cache.clear()
        return jsonify({'message': 'Produto atualizado com sucesso'}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/produtos/<int:produto_id>', methods=['DELETE'])
@login_required
@require_can_edit
def delete_produto(produto_id):
    """Excluir produto"""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute(_adapt_sql('DELETE FROM produtos WHERE id = ?'), (produto_id,))
        conn.commit()
        conn.close()
        cache.clear()
        return jsonify({'message': 'Produto excluído com sucesso'}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/produtos/excluir-massa', methods=['POST'])
@login_required
@require_can_edit
def excluir_produtos_massa():
    """Excluir produtos em massa a partir de uma lista de IDs."""
    try:
        data = request.json or {}
        ids = data.get('ids') or []
        ids = [int(i) for i in ids if str(i).isdigit()]
        if not ids:
            return jsonify({'error': 'Nenhum ID válido fornecido.'}), 400

        conn = get_db_connection()
        cursor = conn.cursor()
        try:
            if IS_POSTGRES:
                cursor.execute('DELETE FROM produtos WHERE id = ANY(%s)', (ids,))
            else:
                placeholders = ','.join(['?'] * len(ids))
                cursor.execute(f'DELETE FROM produtos WHERE id IN ({placeholders})', ids)
            conn.commit()
        except Exception as e:
            conn.rollback()
            msg = str(e).lower()
            if 'foreign key' in msg or 'violates foreign key constraint' in msg or 'constraint failed' in msg:
                return jsonify({'error': 'Não é possível excluir produtos que já possuem vendas. Exclua as vendas primeiro.'}), 400
            raise
        finally:
            conn.close()

        cache.clear()
        return jsonify({'deleted': len(ids)}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/produtos/importar', methods=['POST'])
@login_required
@require_can_edit
def importar_produtos():
    """Importar lista de produtos via upload de arquivo CSV. Apenas admin/editor."""
    import pandas as pd

    try:
        f = request.files.get('file') or request.files.get('arquivo')
        if not f or f.filename == '':
            return jsonify({'error': 'Nenhum arquivo enviado. Selecione um CSV.'}), 400
        
        buf = io.BytesIO(f.read())
        fn = (f.filename or '').lower()
        
        if not fn.endswith('.csv'):
            return jsonify({'error': 'Formato não suportado. Use .csv.'}), 400
        
        # Ler CSV com encoding UTF-8
        df = pd.read_csv(buf, sep=None, engine='python', encoding='utf-8', on_bad_lines='skip')
        
        df = df.astype(str).replace('nan', '')
        if len(df) == 0:
            return jsonify({'error': 'Arquivo sem linhas de dados.'}), 400
        
        # Mapear colunas (case-insensitive, com aliases)
        cols = [str(c).strip().lower() for c in df.columns]
        col_map = {}
        for want, aliases in [
            ('data_chegada', ['data_chegada', 'data chegada', 'data', 'data de chegada']),
            ('tipo', ['tipo']),
            ('nacionalidade', ['nacionalidade']),
            ('marca', ['marca']),
            ('tamanho', ['tamanho']),
            ('preco_custo', ['preco_custo', 'preço de custo', 'preco', 'preço']),
            ('quantidade', ['quantidade', 'qtd']),
            ('fornecedor', ['fornecedor']),
        ]:
            for a in aliases:
                if a in cols:
                    col_map[want] = df.columns[cols.index(a)]
                    break
        
        # Fallback: usar primeiras 8 colunas na ordem esperada
        if len(col_map) < 8 and len(df.columns) >= 8:
            col_map = {
                'data_chegada': df.columns[0],
                'tipo': df.columns[1],
                'nacionalidade': df.columns[2],
                'marca': df.columns[3],
                'tamanho': df.columns[4],
                'preco_custo': df.columns[5],
                'quantidade': df.columns[6],
                'fornecedor': df.columns[7]
            }
        
        if len(col_map) < 8:
            return jsonify({'error': 'Arquivo deve ter colunas: data_chegada, tipo, nacionalidade, marca, tamanho, preco_custo, quantidade, fornecedor.'}), 400
        
        conn = get_db_connection()
        cursor = conn.cursor()
        criados = 0
        erros = []
        
        for idx, row in df.iterrows():
            try:
                # Ler valores
                data_chegada_str = str(row[col_map['data_chegada']]).strip()
                tipo = str(row[col_map['tipo']]).strip().upper()
                nacionalidade = str(row[col_map['nacionalidade']]).strip().upper()
                marca = str(row[col_map['marca']]).strip().upper()
                tamanho = str(row[col_map['tamanho']]).strip()
                preco_custo_str = str(row[col_map['preco_custo']]).strip()
                quantidade_str = str(row[col_map['quantidade']]).strip()
                fornecedor = str(row[col_map['fornecedor']]).strip()
                
                # Validar campos obrigatórios
                if not data_chegada_str or not tipo or not nacionalidade or not marca or not tamanho:
                    erros.append(f'Linha {idx + 2}: Campos obrigatórios vazios')
                    continue
                
                # Converter data (DD/MM/YYYY ou YYYY-MM-DD)
                try:
                    data_chegada_iso = _parse_data_chegada(data_chegada_str)
                except Exception as e:
                    erros.append(f'Linha {idx + 2}: Data inválida ({data_chegada_str}): {str(e)}')
                    continue
                
                # Converter preço de custo (tratar string como '143.00')
                try:
                    preco_custo = float(preco_custo_str.replace(',', '.').replace(' ', ''))
                except:
                    erros.append(f'Linha {idx + 2}: Preço de custo inválido ({preco_custo_str})')
                    continue
                
                # Converter quantidade
                try:
                    quantidade = int(float(quantidade_str.replace(',', '.').replace(' ', '')))
                except:
                    erros.append(f'Linha {idx + 2}: Quantidade inválida ({quantidade_str})')
                    continue
                
                # Calcular total
                total = preco_custo * quantidade
                
                # Gerar nome automaticamente: tipo + nacionalidade + marca + tamanho (se não for CAFE) + (data_chegada)
                data_formatada = datetime.strptime(data_chegada_iso, '%Y-%m-%d').strftime('%d/%m/%Y')
                partes_nome = [tipo, nacionalidade, marca]
                if tipo != 'CAFE' and tamanho:
                    partes_nome.append(tamanho)
                nome_base = ' '.join(partes_nome)
                nome = f"{nome_base} ({data_formatada})"
                
                # Inserir no banco
                produto_id = db_insert_returning_id(
                    conn,
                    '''INSERT INTO produtos (tipo, nacionalidade, marca, tamanho, nome,
                                        preco_custo, quantidade, total, data_chegada,
                                        caminhoneiro, fornecedor)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)''',
                    (tipo, nacionalidade, marca, tamanho, nome, preco_custo, quantidade, total,
                     data_chegada_iso, '', fornecedor)
                )
                criados += 1
                
            except Exception as e:
                erros.append(f'Linha {idx + 2}: {str(e)}')
                continue
        
        conn.commit()
        conn.close()
        cache.clear()
        
        return jsonify({
            'criados': criados,
            'total': len(df),
            'erros': erros
        }), 200
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# ============================================
# ROTAS DE VENDAS
# ============================================

@app.route('/api/vendas', methods=['GET'])
@login_required
def get_vendas():
    """Obter todas as vendas"""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        if IS_POSTGRES:
            cursor.execute('SELECT * FROM vendas ORDER BY nf DESC NULLS LAST, id DESC')
        else:
            cursor.execute('SELECT * FROM vendas ORDER BY nf DESC, id DESC')
        vendas = []
        last_nf = None
        usar_azul = False
        for row in cursor.fetchall():
            venda = dict(row)
            venda['clienteId'] = venda.pop('cliente_id')
            venda['precoVenda'] = venda.pop('preco_venda')
            venda['totalVenda'] = venda.pop('total_venda')
            venda['empresaFaturadora'] = venda.pop('empresa_faturadora')
            venda['precoCusto'] = venda.pop('preco_custo', 0)
            venda['createdBy'] = venda.pop('created_by', None)
            nf_atual = venda.get('nf')
            if nf_atual != last_nf:
                usar_azul = not usar_azul
                last_nf = nf_atual
            venda['row_class'] = 'bg-blue-50' if usar_azul else 'bg-white'
            vendas.append(venda)
        conn.close()
        return jsonify(vendas), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/vendas', methods=['POST'])
@login_required
@require_can_edit
def create_venda():
    """Criar nova venda"""
    try:
        data = request.json
        produto_nome = data.get('produto')
        quantidade_desejada = data.get('quantidade', 0)
        
        # VALIDAÇÃO DE ESTOQUE NO BACKEND
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Calcular total de entradas
        cursor.execute(_adapt_sql('''
            SELECT COALESCE(SUM(quantidade), 0) as total_entrado
            FROM produtos
            WHERE nome = ?
        '''), (produto_nome,))
        total_entrado = cursor.fetchone()['total_entrado'] or 0
        
        # Calcular total de vendas
        cursor.execute(_adapt_sql('''
            SELECT COALESCE(SUM(quantidade), 0) as total_vendido
            FROM vendas
            WHERE produto = ?
        '''), (produto_nome,))
        total_vendido = cursor.fetchone()['total_vendido'] or 0
        
        estoque_disponivel = total_entrado - total_vendido
        
        # Verificar se há estoque suficiente
        if quantidade_desejada > estoque_disponivel:
            conn.close()
            return jsonify({
                'error': f'Estoque insuficiente. Disponível: {estoque_disponivel}, Solicitado: {quantidade_desejada}',
                'estoqueDisponivel': estoque_disponivel,
                'quantidadeSolicitada': quantidade_desejada
            }), 400
        
        # Se estoque disponível for 0, não permitir venda
        if estoque_disponivel <= 0:
            conn.close()
            return jsonify({
                'error': f'Produto "{produto_nome}" está sem estoque (disponível: {estoque_disponivel})',
                'estoqueDisponivel': estoque_disponivel
            }), 400
        
        created_by = current_user.username if current_user.is_authenticated else None
        venda_id = db_insert_returning_id(
            conn,
            '''INSERT INTO vendas (cliente_id, nf, produto, preco_venda, quantidade,
                              total_venda, lucro, data, empresa_faturadora, preco_custo, created_by)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)''',
            (
                data['clienteId'], data['nf'], data['produto'], data['precoVenda'],
                data['quantidade'], data['totalVenda'], data['lucro'], data['data'],
                data['empresaFaturadora'], data.get('precoCusto', 0), created_by
            ),
        )
        conn.commit()
        conn.close()
        cache.clear()
        return jsonify({'id': venda_id, 'message': 'Venda criada com sucesso'}), 201
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/vendas/<int:venda_id>', methods=['PUT'])
@login_required
@require_can_edit
def update_venda(venda_id):
    """Atualizar venda"""
    try:
        data = request.json
        produto_nome = data.get('produto')
        quantidade_desejada = data.get('quantidade', 0)
        
        # VALIDAÇÃO DE ESTOQUE NO BACKEND (excluindo a venda sendo editada)
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Calcular total de entradas
        cursor.execute(_adapt_sql('''
            SELECT COALESCE(SUM(quantidade), 0) as total_entrado
            FROM produtos
            WHERE nome = ?
        '''), (produto_nome,))
        total_entrado = cursor.fetchone()['total_entrado'] or 0
        
        # Calcular total de vendas (excluindo a venda sendo editada)
        cursor.execute(_adapt_sql('''
            SELECT COALESCE(SUM(quantidade), 0) as total_vendido
            FROM vendas
            WHERE produto = ? AND id != ?
        '''), (produto_nome, venda_id))
        total_vendido = cursor.fetchone()['total_vendido'] or 0
        
        estoque_disponivel = total_entrado - total_vendido
        
        # Verificar se há estoque suficiente
        if quantidade_desejada > estoque_disponivel:
            conn.close()
            return jsonify({
                'error': f'Estoque insuficiente. Disponível: {estoque_disponivel}, Solicitado: {quantidade_desejada}',
                'estoqueDisponivel': estoque_disponivel,
                'quantidadeSolicitada': quantidade_desejada
            }), 400
        
        # Se estoque disponível for 0, não permitir venda
        if estoque_disponivel <= 0:
            conn.close()
            return jsonify({
                'error': f'Produto "{produto_nome}" está sem estoque (disponível: {estoque_disponivel})',
                'estoqueDisponivel': estoque_disponivel
            }), 400
        
        # Atualizar venda se passar na validação
        cursor.execute(_adapt_sql('''
            UPDATE vendas 
            SET cliente_id = ?, nf = ?, produto = ?, preco_venda = ?,
                quantidade = ?, total_venda = ?, lucro = ?, data = ?,
                empresa_faturadora = ?, preco_custo = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        '''), (
            data['clienteId'], data['nf'], data['produto'], data['precoVenda'],
            data['quantidade'], data['totalVenda'], data['lucro'], data['data'],
            data['empresaFaturadora'], data.get('precoCusto', 0), venda_id
        ))
        
        conn.commit()
        conn.close()
        cache.clear()
        return jsonify({'message': 'Venda atualizada com sucesso'}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/vendas/<int:venda_id>', methods=['DELETE'])
@login_required
@require_can_edit
def delete_venda(venda_id):
    """Excluir venda"""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute(_adapt_sql('DELETE FROM vendas WHERE id = ?'), (venda_id,))
        conn.commit()
        conn.close()
        cache.clear()
        return jsonify({'message': 'Venda excluída com sucesso'}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/vendas/excluir-massa', methods=['POST'])
@login_required
@require_can_edit
def excluir_vendas_massa():
    """Excluir vendas em massa a partir de uma lista de IDs."""
    try:
        data = request.json or {}
        ids = data.get('ids') or []
        ids = [int(i) for i in ids if str(i).isdigit()]
        if not ids:
            return jsonify({'error': 'Nenhum ID válido fornecido.'}), 400

        conn = get_db_connection()
        cursor = conn.cursor()
        try:
            if IS_POSTGRES:
                cursor.execute('DELETE FROM vendas WHERE id = ANY(%s)', (ids,))
            else:
                placeholders = ','.join(['?'] * len(ids))
                cursor.execute(f'DELETE FROM vendas WHERE id IN ({placeholders})', ids)
            conn.commit()
        except Exception as e:
            conn.rollback()
            raise
        finally:
            conn.close()

        cache.clear()
        return jsonify({'deleted': len(ids)}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/vendas/importar', methods=['POST'])
@login_required
@require_can_edit
def importar_vendas():
    """Importar lista de vendas via upload de arquivo CSV. Apenas admin/editor."""
    try:
        f = request.files.get('file') or request.files.get('arquivo')
        if not f or f.filename == '':
            return jsonify({'error': 'Nenhum arquivo enviado. Selecione um CSV.'}), 400
        
        fn = (f.filename or '').lower()
        if not fn.endswith('.csv'):
            return jsonify({'error': 'Formato não suportado. Use .csv.'}), 400
        
        # Ler CSV usando csv.DictReader
        # Detectar separador (vírgula ou ponto e vírgula)
        file_content = f.read().decode('utf-8-sig')  # utf-8-sig remove BOM se presente
        first_line = file_content.split('\n')[0] if file_content else ''
        delimiter = ';' if ';' in first_line else ','
        
        # Ler CSV
        reader = csv.DictReader(io.StringIO(file_content), delimiter=delimiter)
        
        # Normalizar nomes das colunas (case-insensitive, remover espaços)
        fieldnames_normalized = {}
        for field in reader.fieldnames or []:
            field_clean = field.strip().upper().replace(' ', '_').replace('Ç', 'C').replace('Ã', 'A')
            fieldnames_normalized[field_clean] = field
        
        # Mapear colunas esperadas para nomes normalizados
        col_map = {}
        mapeamento = {
            'CLIENTE': ['CLIENTE', 'NOME_CLIENTE', 'NOME_DO_CLIENTE'],
            'NF': ['NF', 'NOTA_FISCAL', 'NOTA_FISCAL', 'NUMERO_NF'],
            'PRODUTO': ['PRODUTO', 'NOME_PRODUTO', 'NOME_DO_PRODUTO'],
            'PRECO_VENDA': ['PRECO_VENDA', 'PRECO_DE_VENDA', 'PRECO', 'VALOR_VENDA'],
            'QUANTIDADE': ['QUANTIDADE', 'QTD'],
            'TOTAL_VENDAS': ['TOTAL_VENDAS', 'TOTAL', 'TOTAL_VENDA', 'VALOR_TOTAL'],
            'LUCRO': ['LUCRO', 'LUCRO_VENDA', 'LUCRO_P_CAIXA'],
            'DATA': ['DATA', 'DATA_VENDA', 'DATA_DE_VENDA'],
            'EMPRESA_FATURADORA': ['EMPRESA_FATURADORA', 'EMPRESA', 'FATURADORA'],
            'PRECO_CUSTO': ['PRECO_CUSTO', 'PRECO_DE_CUSTO', 'CUSTO']
        }
        
        for campo_esperado, aliases in mapeamento.items():
            for alias in aliases:
                if alias in fieldnames_normalized:
                    col_map[campo_esperado] = fieldnames_normalized[alias]
                    break
        
        # Verificar se temos as colunas mínimas necessárias
        colunas_obrigatorias = ['CLIENTE', 'PRODUTO', 'PRECO_VENDA', 'QUANTIDADE', 'DATA', 'EMPRESA_FATURADORA']
        colunas_faltando = [c for c in colunas_obrigatorias if c not in col_map]
        if colunas_faltando:
            return jsonify({
                'error': f'Colunas obrigatórias faltando: {", ".join(colunas_faltando)}',
                'colunas_encontradas': list(reader.fieldnames or [])
            }), 400
        
        conn = get_db_connection()
        cursor = conn.cursor()
        criados = 0
        erros = []
        avisos = []
        linha_num = 1  # Contador de linhas (1 = cabeçalho, 2+ = dados)
        
        for row in reader:
            linha_num += 1
            try:
                # Ler valores do CSV (usar col_map para encontrar a coluna correta)
                cliente_nome = str(row.get(col_map.get('CLIENTE', ''), '')).strip()
                nf = str(row.get(col_map.get('NF', ''), '')).strip() or None
                produto_nome = str(row.get(col_map.get('PRODUTO', ''), '')).strip()
                preco_venda_str = str(row.get(col_map.get('PRECO_VENDA', ''), '')).strip()
                quantidade_str = str(row.get(col_map.get('QUANTIDADE', ''), '')).strip()
                total_str = str(row.get(col_map.get('TOTAL_VENDAS', ''), '')).strip()
                lucro_str = str(row.get(col_map.get('LUCRO', ''), '')).strip()
                data_venda_str = str(row.get(col_map.get('DATA', ''), '')).strip()
                empresa_faturadora = str(row.get(col_map.get('EMPRESA_FATURADORA', ''), '')).strip()
                preco_custo_str = str(row.get(col_map.get('PRECO_CUSTO', ''), '')).strip()
                
                # Validar campos obrigatórios
                if not cliente_nome or not produto_nome or not data_venda_str:
                    erros.append(f'Linha {linha_num}: Campos obrigatórios vazios (Cliente, Produto ou Data)')
                    continue
                
                # Buscar ou criar cliente por nome
                cursor.execute(_adapt_sql('SELECT id FROM clientes WHERE LOWER(TRIM(nome)) = LOWER(TRIM(?))'), (cliente_nome,))
                cliente_row = cursor.fetchone()
                
                if cliente_row:
                    cliente_id = cliente_row['id']
                else:
                    # Criar cliente automaticamente
                    created_by = current_user.username if current_user.is_authenticated else None
                    cliente_id = db_insert_returning_id(
                        conn,
                        '''INSERT INTO clientes (nome, razao_social, cnpj, cidade, created_by)
                           VALUES (?, ?, ?, ?, ?)''',
                        (cliente_nome, cliente_nome, '', '', created_by)
                    )
                    avisos.append(f'Linha {linha_num}: Cliente "{cliente_nome}" criado automaticamente')
                
                # Converter data DD-MM-YYYY para YYYY-MM-DD
                data_venda_iso = None
                try:
                    # Tentar formato DD-MM-YYYY
                    if '-' in data_venda_str and len(data_venda_str.split('-')) == 3:
                        partes = data_venda_str.split('-')
                        if len(partes[0]) == 2:  # DD-MM-YYYY
                            dia, mes, ano = partes
                            data_venda_iso = f"{ano}-{mes}-{dia}"
                        else:  # YYYY-MM-DD
                            data_venda_iso = data_venda_str
                    # Tentar formato DD/MM/YYYY
                    elif '/' in data_venda_str and len(data_venda_str.split('/')) == 3:
                        partes = data_venda_str.split('/')
                        if len(partes[0]) == 2:  # DD/MM/YYYY
                            dia, mes, ano = partes
                            data_venda_iso = f"{ano}-{mes}-{dia}"
                        else:  # YYYY/MM/DD
                            ano, mes, dia = partes
                            data_venda_iso = f"{ano}-{mes}-{dia}"
                    else:
                        # Tentar usar função de parse existente
                        data_venda_iso = _parse_data_chegada(data_venda_str)
                except Exception as e:
                    # Se falhar, usar data de hoje
                    data_venda_iso = datetime.now().strftime('%Y-%m-%d')
                    avisos.append(f'Linha {linha_num}: Data inválida ({data_venda_str}), usando data de hoje')
                
                # Converter valores numéricos
                try:
                    preco_venda = float(preco_venda_str.replace(',', '.').replace(' ', '').replace('R$', '').replace('$', '').replace(' ', ''))
                except:
                    erros.append(f'Linha {linha_num}: Preço de venda inválido ({preco_venda_str})')
                    continue
                
                try:
                    quantidade = int(float(quantidade_str.replace(',', '.').replace(' ', '')))
                except:
                    erros.append(f'Linha {linha_num}: Quantidade inválida ({quantidade_str})')
                    continue
                
                try:
                    total_venda = float(total_str.replace(',', '.').replace(' ', '').replace('R$', '').replace('$', '').replace(' ', '')) if total_str else preco_venda * quantidade
                except:
                    total_venda = preco_venda * quantidade
                
                # Preço de custo: usar do CSV se disponível, senão buscar do produto ou usar 0
                preco_custo = 0
                if preco_custo_str and preco_custo_str.strip():
                    try:
                        preco_custo = float(preco_custo_str.replace(',', '.').replace(' ', '').replace('R$', '').replace('$', '').replace(' ', ''))
                    except:
                        pass
                
                # Se não veio no CSV, buscar do produto
                if preco_custo == 0:
                    cursor.execute(_adapt_sql('SELECT preco_custo FROM produtos WHERE nome = ?'), (produto_nome,))
                    produto_row = cursor.fetchone()
                    if produto_row:
                        preco_custo = produto_row.get('preco_custo') or 0
                
                # Lucro: usar do CSV se disponível, senão calcular
                try:
                    lucro = float(lucro_str.replace(',', '.').replace(' ', '').replace('R$', '').replace('$', '').replace(' ', '')) if lucro_str else None
                except:
                    lucro = None
                
                if lucro is None:
                    lucro = total_venda - (preco_custo * quantidade)
                
                # Inserir venda diretamente na tabela vendas
                created_by = current_user.username if current_user.is_authenticated else None
                venda_id = db_insert_returning_id(
                    conn,
                    '''INSERT INTO vendas (cliente_id, nf, produto, preco_venda, quantidade, total_venda, lucro, data, empresa_faturadora, preco_custo, situacao, created_by)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)''',
                    (cliente_id, nf, produto_nome, preco_venda, quantidade, total_venda, lucro,
                     data_venda_iso, empresa_faturadora, preco_custo, 'CONCLUIDO', created_by)
                )
                criados += 1
                
            except Exception as e:
                erros.append(f'Linha {linha_num}: Erro inesperado: {str(e)}')
                continue
        
        conn.commit()
        conn.close()
        cache.clear()
        
        return jsonify({
            'criados': criados,
            'total': linha_num - 1,  # Total de linhas processadas (excluindo cabeçalho)
            'erros': erros,
            'avisos': avisos
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Erro ao processar arquivo CSV: {str(e)}'}), 500

# ============================================
# ROTA DE VERIFICAÇÃO DE ESTOQUE
# ============================================

@app.route('/api/estoque/verificar', methods=['POST'])
@login_required
@require_can_edit
def verificar_estoque():
    """Verificar estoque disponível de um produto"""
    try:
        data = request.json
        produto_nome = data.get('produto')
        quantidade_desejada = data.get('quantidade', 0)
        venda_id_excluir = data.get('vendaIdExcluir')
        
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Calcular total de entradas
        cursor.execute(_adapt_sql('''
            SELECT COALESCE(SUM(quantidade), 0) as total_entrado
            FROM produtos
            WHERE nome = ?
        '''), (produto_nome,))
        total_entrado = cursor.fetchone()['total_entrado'] or 0
        
        # Calcular total de vendas (excluindo venda sendo editada)
        if venda_id_excluir:
            cursor.execute(_adapt_sql('''
                SELECT COALESCE(SUM(quantidade), 0) as total_vendido
                FROM vendas
                WHERE produto = ? AND id != ?
            '''), (produto_nome, venda_id_excluir))
        else:
            cursor.execute(_adapt_sql('''
                SELECT COALESCE(SUM(quantidade), 0) as total_vendido
                FROM vendas
                WHERE produto = ?
            '''), (produto_nome,))
        
        total_vendido = cursor.fetchone()['total_vendido'] or 0
        estoque_disponivel = total_entrado - total_vendido
        
        conn.close()
        
        return jsonify({
            'disponivel': estoque_disponivel,
            'suficiente': quantidade_desejada <= estoque_disponivel,
            'totalEntrado': total_entrado,
            'totalVendido': total_vendido
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# ============================================
# LOGO BASE64 (para PDF)
# ============================================

@app.route('/api/logo-base64', methods=['GET'])
@login_required
def get_logo_base64():
    """Retorna a logo em base64 para uso em PDFs"""
    try:
        logo_path = os.path.join('static', 'img', 'logo.jpg.png')
        if not os.path.exists(logo_path):
            # Fallback: retornar None se não encontrar
            return jsonify({'logo_b64': None}), 200
        
        with open(logo_path, 'rb') as f:
            logo_data = f.read()
            logo_b64 = base64.b64encode(logo_data).decode('utf-8')
            return jsonify({'logo_b64': logo_b64}), 200
    except Exception as e:
        return jsonify({'logo_b64': None, 'error': str(e)}), 200

# ============================================
# DASHBOARD (KPIs e dados para gráficos)
# ============================================

@app.route('/api/dashboard', methods=['GET'])
@login_required
def api_dashboard():
    """Retorna resumo (KPIs) e dados para gráficos (7 dias, top produtos)."""
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        hoje = datetime.now().strftime('%Y-%m-%d')
        mes_inicio = datetime.now().replace(day=1).strftime('%Y-%m-%d')
        
        # KPIs do mês atual
        cur.execute(_adapt_sql('''
            SELECT COALESCE(SUM(total_venda), 0) as faturamento,
                   COALESCE(COUNT(*), 0) as num_vendas,
                   COALESCE(SUM(quantidade), 0) as qtd_vendida
            FROM vendas
            WHERE data >= ?
        '''), (mes_inicio,))
        row = cur.fetchone()
        faturamento_mes = float(row['faturamento'] or 0)
        num_vendas = int(row['num_vendas'] or 0)
        qtd_vendida = int(row['qtd_vendida'] or 0)
        ticket_medio = faturamento_mes / num_vendas if num_vendas else 0
        
        # Últimos 7 dias (valor R$ por dia)
        ultimos_7 = []
        for i in range(6, -1, -1):
            d = datetime.now() - timedelta(days=i)
            dia = d.strftime('%Y-%m-%d')
            cur.execute(_adapt_sql('SELECT COALESCE(SUM(total_venda), 0) as tot FROM vendas WHERE data = ?'), (dia,))
            tot = float(cur.fetchone()['tot'] or 0)
            ultimos_7.append({'label': d.strftime('%d/%m'), 'valor': tot})
        
        # Top produtos (por faturamento)
        cur.execute('''
            SELECT produto, SUM(total_venda) as total
            FROM vendas
            GROUP BY produto
            ORDER BY total DESC
            LIMIT 10
        ''')
        top_produtos = [{'label': r['produto'], 'valor': float(r['total'])} for r in cur.fetchall()]

        # Lucro por mês (agregação por data): SQLite strftime vs Postgres TO_CHAR
        if IS_POSTGRES:
            cur.execute('''
                SELECT TO_CHAR(DATE_TRUNC('month', data)::date, 'MM/YYYY') AS mes_ano,
                       COALESCE(SUM(total_venda), 0) AS total_vendas,
                       COALESCE(SUM(lucro), 0) AS lucro_total
                FROM vendas
                WHERE data IS NOT NULL
                GROUP BY DATE_TRUNC('month', data)
                ORDER BY DATE_TRUNC('month', data) DESC
            ''')
        else:
            cur.execute('''
                SELECT strftime('%m/%Y', data) AS mes_ano,
                       COALESCE(SUM(total_venda), 0) AS total_vendas,
                       COALESCE(SUM(lucro), 0) AS lucro_total
                FROM vendas
                WHERE data IS NOT NULL
                GROUP BY strftime('%Y-%m', data)
                ORDER BY strftime('%Y-%m', data) DESC
            ''')
        lucro_por_mes = []
        for r in cur.fetchall():
            row = dict(r)
            lucro_por_mes.append({
                'mes_ano': str(row.get('mes_ano') or ''),
                'totalVendas': float(row.get('total_vendas') or 0),
                'lucroTotal': float(row.get('lucro_total') or 0)
            })
        
        conn.close()
        return jsonify({
            'resumo': {
                'faturamentoMes': faturamento_mes,
                'totalVendas': qtd_vendida,
                'ticketMedio': ticket_medio
            },
            'ultimos7Dias': ultimos_7,
            'topProdutos': top_produtos,
            'lucroPorMes': lucro_por_mes
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# ============================================
# ROTA DE SAÚDE
# ============================================

@app.route('/api/health', methods=['GET'])
def health_check():
    """Verificar saúde da API (sem login para health checks do Render)"""
    return jsonify({'status': 'ok', 'message': 'API funcionando'}), 200

# ============================================
# MIGRAÇÃO: ÍNDICES EM CLIENTES (otimização PostgreSQL)
# ============================================

@app.route('/api/migrate/indexes-clientes', methods=['POST'])
@login_required
@require_role('admin')
def migrate_indexes_clientes():
    """Adiciona índices em clientes(nome) e clientes(cnpj) para buscas rápidas. Idempotente."""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute(_adapt_sql('CREATE INDEX IF NOT EXISTS idx_clientes_nome ON clientes(nome)'))
        cursor.execute(_adapt_sql('CREATE INDEX IF NOT EXISTS idx_clientes_cnpj ON clientes(cnpj)'))
        conn.commit()
        conn.close()
        return jsonify({
            'status': 'ok',
            'message': 'Índices idx_clientes_nome e idx_clientes_cnpj criados ou já existentes.'
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# ============================================
# PAINEL ADMIN (apenas role admin)
# ============================================

@app.route('/api/admin/users', methods=['GET'])
@login_required
@require_role('admin')
def api_admin_list_users():
    """Listar todos os usuários (admin only)."""
    users = User.get_all()
    return jsonify(users), 200

@app.route('/api/admin/users/<int:user_id>', methods=['PUT'])
@login_required
@require_role('admin')
def api_admin_update_user(user_id):
    """Atualizar cargo de um usuário (admin only)."""
    data = request.json
    role = (data.get('role') or 'editor').strip().lower()
    if role not in ('admin', 'editor', 'viewer'):
        return jsonify({'error': 'Cargo inválido. Use: admin, editor ou viewer.'}), 400
    User.update_role(user_id, role)
    return jsonify({'message': 'Cargo atualizado com sucesso'}), 200

@app.route('/admin/users')
@login_required
@require_role('admin')
def admin_users():
    """Página de gerenciamento de usuários (admin only)."""
    return render_template('admin_users.html')

def _perfil_data():
    p = User.get_profile(current_user.id) or {}
    p['roleLabel'] = {'admin': 'Admin', 'editor': 'Editor', 'viewer': 'Visualizador'}.get((p.get('role') or 'editor'), 'Editor')
    return p

# ============================================
# PERFIL (Minha Conta)
# ============================================

@app.route('/perfil', methods=['GET', 'POST'])
@login_required
def perfil():
    """Página e atualização de perfil (nome, cargo, e-mail, senha)."""
    if request.method == 'POST':
        data = request.form
        email = (data.get('email') or '').strip()
        senha_atual = data.get('senha_atual') or ''
        nova_senha = data.get('nova_senha') or ''
        confirmar_senha = data.get('confirmar_senha') or ''
        
        user = User.get_by_id(current_user.id)
        if not user:
            return render_template('profile.html', error='Usuário não encontrado.', profile=_perfil_data())
        pw_hash = None
        if nova_senha or confirmar_senha:
            if nova_senha != confirmar_senha:
                return render_template('profile.html', error='Nova senha e confirmação não coincidem.', profile=_perfil_data())
            if len(nova_senha) < 4:
                return render_template('profile.html', error='Nova senha deve ter pelo menos 4 caracteres.', profile=_perfil_data())
            if not senha_atual or not check_password_hash(user.password_hash, senha_atual):
                return render_template('profile.html', error='Senha atual incorreta.', profile=_perfil_data())
            pw_hash = generate_password_hash(nova_senha)
        User.update_profile(current_user.id, email=email, password_hash=pw_hash)
        return redirect(url_for('perfil'))
    return render_template('profile.html', profile=_perfil_data())

# ============================================
# ROTA PRINCIPAL (SERVE O INDEX.HTML)
# IMPORTANTE: Estas rotas devem vir DEPOIS das rotas de API
# ============================================

@app.route('/')
@login_required
def index():
    """Servir a página principal"""
    return send_from_directory('.', 'index.html')

@app.route('/<path:path>')
@login_required
def serve_static(path):
    """Servir arquivos estáticos (JS, CSS, imagens, etc)"""
    # Não servir arquivos de API através desta rota
    if path.startswith('api/'):
        return jsonify({'error': 'Not found'}), 404
    return send_from_directory('.', path)

# ============================================
# INICIALIZAÇÃO AUTOMÁTICA
# ============================================

# A inicialização já foi executada acima usando app.app_context()
# As tabelas são criadas automaticamente quando o módulo é importado

# ============================================
# COMANDO CLI: criar_admin
# ============================================

@app.cli.command('criar-admin')
def criar_admin():
    """Cria usuário 'admin' com senha 'alho123' se não existir."""
    with app.app_context():
        init_db()  # Garantir que tabela usuarios existe
    conn = get_db_connection()
    cur = conn.cursor()
    cur.execute(_adapt_sql("SELECT id FROM usuarios WHERE username = 'admin'"))
    if cur.fetchone() is not None:
        conn.close()
        print("Usuário 'admin' já existe. Nada a fazer.")
        return
    pw_hash = generate_password_hash('alho123')
    cur.execute(_adapt_sql("INSERT INTO usuarios (username, password_hash, role) VALUES ('admin', ?, 'admin')"), (pw_hash,))
    conn.commit()
    conn.close()
    print("Usuário 'admin' criado com senha 'alho123'. Altere a senha após o primeiro login.")

@app.cli.command('migrate-indexes-clientes')
def cli_migrate_indexes_clientes():
    """Cria índices idx_clientes_nome e idx_clientes_cnpj para otimizar buscas. Idempotente."""
    with app.app_context():
        init_db()
    conn = get_db_connection()
    cur = conn.cursor()
    cur.execute(_adapt_sql('CREATE INDEX IF NOT EXISTS idx_clientes_nome ON clientes(nome)'))
    cur.execute(_adapt_sql('CREATE INDEX IF NOT EXISTS idx_clientes_cnpj ON clientes(cnpj)'))
    conn.commit()
    conn.close()
    print("✅ Índices idx_clientes_nome e idx_clientes_cnpj criados ou já existentes.")

# ============================================
# EXECUÇÃO LOCAL (apenas quando rodar diretamente)
# ============================================

if __name__ == '__main__':
    print("🚀 Iniciando servidor Menino do Alho...")
    
    # Usar porta do ambiente ou padrão 5001
    port = int(os.environ.get('PORT', 5001))
    # FLASK_DEBUG=1 ou FLASK_ENV=development ativa debug
    debug_mode = os.environ.get('FLASK_DEBUG') == '1' or os.environ.get('FLASK_ENV') == 'development'
    
    print(f"📡 Servidor rodando em http://localhost:{port}")
    print(f"📊 API disponível em http://localhost:{port}/api")
    if debug_mode:
        print("🔧 Modo DEBUG ativado")
    app.run(debug=debug_mode, host='0.0.0.0', port=port)
