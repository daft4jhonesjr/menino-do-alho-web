#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Servidor Flask para Menino do Alho
API REST para gerenciar Clientes, Produtos e Vendas
"""

from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import sqlite3
import os
from datetime import datetime
import json
import re

app = Flask(__name__, static_folder='.', static_url_path='')
CORS(app)  # Permitir requisições do frontend

# Caminho do banco de dados
DB_PATH = 'menino_do_alho.db'

def init_db():
    """Inicializar banco de dados SQLite - Cria tabelas se não existirem"""
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # Tabela de Clientes
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS clientes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nome TEXT NOT NULL,
                razao_social TEXT NOT NULL,
                cnpj TEXT NOT NULL,
                cidade TEXT NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        
        # Tabela de Produtos (Entradas)
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS produtos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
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
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        
        # Tabela de Vendas
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS vendas (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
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
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (cliente_id) REFERENCES clientes(id)
            )
        ''')
        
        # Criar índices
        cursor.execute('CREATE INDEX IF NOT EXISTS idx_vendas_cliente ON vendas(cliente_id)')
        cursor.execute('CREATE INDEX IF NOT EXISTS idx_vendas_produto ON vendas(produto)')
        cursor.execute('CREATE INDEX IF NOT EXISTS idx_vendas_data ON vendas(data)')
        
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

def get_db_connection():
    """Obter conexão com o banco de dados"""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

# ============================================
# ROTAS DE CLIENTES
# ============================================

@app.route('/api/clientes', methods=['GET'])
def get_clientes():
    """Obter todos os clientes"""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute('SELECT * FROM clientes ORDER BY id')
        clientes = []
        for row in cursor.fetchall():
            cliente = dict(row)
            # Converter nomes de colunas para formato camelCase
            cliente['razaoSocial'] = cliente.pop('razao_social')
            clientes.append(cliente)
        conn.close()
        return jsonify(clientes), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/clientes', methods=['POST'])
def create_cliente():
    """Criar novo cliente"""
    try:
        data = request.json
        conn = get_db_connection()
        cursor = conn.cursor()
        
        cursor.execute('''
            INSERT INTO clientes (nome, razao_social, cnpj, cidade)
            VALUES (?, ?, ?, ?)
        ''', (data['nome'], data['razaoSocial'], data['cnpj'], data['cidade']))
        
        cliente_id = cursor.lastrowid
        conn.commit()
        conn.close()
        
        return jsonify({'id': cliente_id, 'message': 'Cliente criado com sucesso'}), 201
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/clientes/<int:cliente_id>', methods=['PUT'])
def update_cliente(cliente_id):
    """Atualizar cliente"""
    try:
        data = request.json
        conn = get_db_connection()
        cursor = conn.cursor()
        
        cursor.execute('''
            UPDATE clientes 
            SET nome = ?, razao_social = ?, cnpj = ?, cidade = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        ''', (data['nome'], data['razaoSocial'], data['cnpj'], data['cidade'], cliente_id))
        
        conn.commit()
        conn.close()
        
        return jsonify({'message': 'Cliente atualizado com sucesso'}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/clientes/<int:cliente_id>', methods=['DELETE'])
def delete_cliente(cliente_id):
    """Excluir cliente"""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute('DELETE FROM clientes WHERE id = ?', (cliente_id,))
        conn.commit()
        conn.close()
        
        return jsonify({'message': 'Cliente excluído com sucesso'}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/clientes/<int:cliente_id>/vendas', methods=['GET'])
def get_vendas_cliente(cliente_id):
    """Obter todas as vendas de um cliente específico"""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Buscar vendas do cliente ordenadas por data (mais recente primeiro)
        cursor.execute('''
            SELECT * FROM vendas 
            WHERE cliente_id = ?
            ORDER BY data DESC, id DESC
        ''', (cliente_id,))
        
        vendas = []
        for row in cursor.fetchall():
            venda = dict(row)
            # Converter nomes de colunas para formato camelCase
            venda['clienteId'] = venda.pop('cliente_id')
            venda['precoVenda'] = venda.pop('preco_venda')
            venda['totalVenda'] = venda.pop('total_venda')
            venda['empresaFaturadora'] = venda.pop('empresa_faturadora')
            venda['precoCusto'] = venda.pop('preco_custo', 0)
            vendas.append(venda)
        
        conn.close()
        return jsonify(vendas), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/produtos/historico', methods=['GET'])
def get_historico_produto():
    """Obter histórico completo de um produto (entradas e vendas)"""
    try:
        produto_nome = request.args.get('nome')
        if not produto_nome:
            return jsonify({'error': 'Nome do produto não fornecido'}), 400
        
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Calcular total de entradas
        cursor.execute('''
            SELECT COALESCE(SUM(quantidade), 0) as total_entrado,
                   MAX(preco_custo) as preco_custo,
                   MAX(marca) as marca
            FROM produtos
            WHERE nome = ?
        ''', (produto_nome,))
        entrada_result = cursor.fetchone()
        total_entrado = entrada_result['total_entrado'] or 0
        preco_custo = entrada_result['preco_custo'] or 0
        marca = entrada_result['marca'] or ''
        
        # Buscar todas as vendas do produto com informações do cliente
        cursor.execute('''
            SELECT v.*, c.nome as cliente_nome
            FROM vendas v
            LEFT JOIN clientes c ON v.cliente_id = c.id
            WHERE v.produto = ?
            ORDER BY v.data DESC, v.id DESC
        ''', (produto_nome,))
        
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
def importar_clientes():
    """Importar lista de clientes (verificar CNPJ duplicado)"""
    try:
        data = request.json
        clientes = data.get('clientes', [])
        
        if not clientes or len(clientes) == 0:
            return jsonify({'error': 'Lista de clientes vazia'}), 400
        
        conn = get_db_connection()
        cursor = conn.cursor()
        
        criados = 0
        atualizados = 0
        erros = []
        
        for idx, cliente_data in enumerate(clientes):
            try:
                nome = cliente_data.get('nome', '').strip()
                razao_social = cliente_data.get('razaoSocial', '').strip()
                cnpj = cliente_data.get('cnpj', '').strip()
                cidade = cliente_data.get('cidade', '').strip()
                
                # Validar campos obrigatórios
                if not nome or not razao_social or not cnpj or not cidade:
                    erros.append(f'Linha {idx + 1}: Campos obrigatórios vazios')
                    continue
                
                # Limpar CNPJ (remover formatação para comparação)
                cnpj_limpo = re.sub(r'\D', '', cnpj)
                
                # Verificar se CNPJ já existe
                cursor.execute('SELECT id FROM clientes WHERE REPLACE(REPLACE(REPLACE(REPLACE(cnpj, ".", ""), "/", ""), "-", ""), " ", "") = ?', (cnpj_limpo,))
                cliente_existente = cursor.fetchone()
                
                if cliente_existente:
                    # Atualizar cliente existente
                    cliente_id = cliente_existente['id']
                    cursor.execute('''
                        UPDATE clientes 
                        SET nome = ?, razao_social = ?, cidade = ?, updated_at = CURRENT_TIMESTAMP
                        WHERE id = ?
                    ''', (nome, razao_social, cidade, cliente_id))
                    atualizados += 1
                else:
                    # Criar novo cliente
                    cursor.execute('''
                        INSERT INTO clientes (nome, razao_social, cnpj, cidade)
                        VALUES (?, ?, ?, ?)
                    ''', (nome, razao_social, cnpj, cidade))
                    criados += 1
                    
            except Exception as e:
                erros.append(f'Linha {idx + 1}: {str(e)}')
                continue
        
        conn.commit()
        conn.close()
        
        return jsonify({
            'criados': criados,
            'atualizados': atualizados,
            'total': len(clientes),
            'erros': erros
        }), 200
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# ============================================
# ROTAS DE PRODUTOS
# ============================================

@app.route('/api/produtos', methods=['GET'])
def get_produtos():
    """Obter todos os produtos"""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute('SELECT * FROM produtos ORDER BY id')
        produtos = []
        for row in cursor.fetchall():
            produto = dict(row)
            # Converter nomes de colunas para formato camelCase
            produto['precoCusto'] = produto.pop('preco_custo')
            produto['dataChegada'] = produto.pop('data_chegada')
            produtos.append(produto)
        conn.close()
        return jsonify(produtos), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/produtos', methods=['POST'])
def create_produto():
    """Criar novo produto"""
    try:
        data = request.json
        conn = get_db_connection()
        cursor = conn.cursor()
        
        cursor.execute('''
            INSERT INTO produtos (tipo, nacionalidade, marca, tamanho, nome,
                                preco_custo, quantidade, total, data_chegada,
                                caminhoneiro, fornecedor)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (
            data['tipo'], data['nacionalidade'], data['marca'], data['tamanho'],
            data['nome'], data['precoCusto'], data['quantidade'], data['total'],
            data['dataChegada'], data.get('caminhoneiro', ''), data['fornecedor']
        ))
        
        produto_id = cursor.lastrowid
        conn.commit()
        conn.close()
        
        return jsonify({'id': produto_id, 'message': 'Produto criado com sucesso'}), 201
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/produtos/<int:produto_id>', methods=['PUT'])
def update_produto(produto_id):
    """Atualizar produto"""
    try:
        data = request.json
        conn = get_db_connection()
        cursor = conn.cursor()
        
        cursor.execute('''
            UPDATE produtos 
            SET tipo = ?, nacionalidade = ?, marca = ?, tamanho = ?, nome = ?,
                preco_custo = ?, quantidade = ?, total = ?, data_chegada = ?,
                caminhoneiro = ?, fornecedor = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        ''', (
            data['tipo'], data['nacionalidade'], data['marca'], data['tamanho'],
            data['nome'], data['precoCusto'], data['quantidade'], data['total'],
            data['dataChegada'], data.get('caminhoneiro', ''), data['fornecedor'],
            produto_id
        ))
        
        conn.commit()
        conn.close()
        
        return jsonify({'message': 'Produto atualizado com sucesso'}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/produtos/<int:produto_id>', methods=['DELETE'])
def delete_produto(produto_id):
    """Excluir produto"""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute('DELETE FROM produtos WHERE id = ?', (produto_id,))
        conn.commit()
        conn.close()
        
        return jsonify({'message': 'Produto excluído com sucesso'}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# ============================================
# ROTAS DE VENDAS
# ============================================

@app.route('/api/vendas', methods=['GET'])
def get_vendas():
    """Obter todas as vendas"""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute('SELECT * FROM vendas ORDER BY id')
        vendas = []
        for row in cursor.fetchall():
            venda = dict(row)
            # Converter nomes de colunas para formato camelCase
            venda['clienteId'] = venda.pop('cliente_id')
            venda['precoVenda'] = venda.pop('preco_venda')
            venda['totalVenda'] = venda.pop('total_venda')
            venda['empresaFaturadora'] = venda.pop('empresa_faturadora')
            venda['precoCusto'] = venda.pop('preco_custo', 0)
            vendas.append(venda)
        conn.close()
        return jsonify(vendas), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/vendas', methods=['POST'])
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
        cursor.execute('''
            SELECT COALESCE(SUM(quantidade), 0) as total_entrado
            FROM produtos
            WHERE nome = ?
        ''', (produto_nome,))
        total_entrado = cursor.fetchone()['total_entrado'] or 0
        
        # Calcular total de vendas
        cursor.execute('''
            SELECT COALESCE(SUM(quantidade), 0) as total_vendido
            FROM vendas
            WHERE produto = ?
        ''', (produto_nome,))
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
        
        # Criar venda se passar na validação
        cursor.execute('''
            INSERT INTO vendas (cliente_id, nf, produto, preco_venda, quantidade,
                              total_venda, lucro, data, empresa_faturadora, preco_custo)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (
            data['clienteId'], data['nf'], data['produto'], data['precoVenda'],
            data['quantidade'], data['totalVenda'], data['lucro'], data['data'],
            data['empresaFaturadora'], data.get('precoCusto', 0)
        ))
        
        venda_id = cursor.lastrowid
        conn.commit()
        conn.close()
        
        return jsonify({'id': venda_id, 'message': 'Venda criada com sucesso'}), 201
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/vendas/<int:venda_id>', methods=['PUT'])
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
        cursor.execute('''
            SELECT COALESCE(SUM(quantidade), 0) as total_entrado
            FROM produtos
            WHERE nome = ?
        ''', (produto_nome,))
        total_entrado = cursor.fetchone()['total_entrado'] or 0
        
        # Calcular total de vendas (excluindo a venda sendo editada)
        cursor.execute('''
            SELECT COALESCE(SUM(quantidade), 0) as total_vendido
            FROM vendas
            WHERE produto = ? AND id != ?
        ''', (produto_nome, venda_id))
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
        cursor.execute('''
            UPDATE vendas 
            SET cliente_id = ?, nf = ?, produto = ?, preco_venda = ?,
                quantidade = ?, total_venda = ?, lucro = ?, data = ?,
                empresa_faturadora = ?, preco_custo = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        ''', (
            data['clienteId'], data['nf'], data['produto'], data['precoVenda'],
            data['quantidade'], data['totalVenda'], data['lucro'], data['data'],
            data['empresaFaturadora'], data.get('precoCusto', 0), venda_id
        ))
        
        conn.commit()
        conn.close()
        
        return jsonify({'message': 'Venda atualizada com sucesso'}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/vendas/<int:venda_id>', methods=['DELETE'])
def delete_venda(venda_id):
    """Excluir venda"""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute('DELETE FROM vendas WHERE id = ?', (venda_id,))
        conn.commit()
        conn.close()
        
        return jsonify({'message': 'Venda excluída com sucesso'}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# ============================================
# ROTA DE VERIFICAÇÃO DE ESTOQUE
# ============================================

@app.route('/api/estoque/verificar', methods=['POST'])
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
        cursor.execute('''
            SELECT COALESCE(SUM(quantidade), 0) as total_entrado
            FROM produtos
            WHERE nome = ?
        ''', (produto_nome,))
        total_entrado = cursor.fetchone()['total_entrado'] or 0
        
        # Calcular total de vendas (excluindo venda sendo editada)
        if venda_id_excluir:
            cursor.execute('''
                SELECT COALESCE(SUM(quantidade), 0) as total_vendido
                FROM vendas
                WHERE produto = ? AND id != ?
            ''', (produto_nome, venda_id_excluir))
        else:
            cursor.execute('''
                SELECT COALESCE(SUM(quantidade), 0) as total_vendido
                FROM vendas
                WHERE produto = ?
            ''', (produto_nome,))
        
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
# ROTA DE SAÚDE
# ============================================

@app.route('/api/health', methods=['GET'])
def health_check():
    """Verificar saúde da API"""
    return jsonify({'status': 'ok', 'message': 'API funcionando'}), 200

# ============================================
# ROTA PRINCIPAL (SERVE O INDEX.HTML)
# IMPORTANTE: Estas rotas devem vir DEPOIS das rotas de API
# ============================================

@app.route('/')
def index():
    """Servir a página principal"""
    return send_from_directory('.', 'index.html')

@app.route('/<path:path>')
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
# EXECUÇÃO LOCAL (apenas quando rodar diretamente)
# ============================================

if __name__ == '__main__':
    print("🚀 Iniciando servidor Menino do Alho...")
    
    # Usar porta do ambiente ou padrão 5001
    port = int(os.environ.get('PORT', 5001))
    debug_mode = os.environ.get('FLASK_ENV') == 'development'
    
    print(f"📡 Servidor rodando em http://localhost:{port}")
    print(f"📊 API disponível em http://localhost:{port}/api")
    app.run(debug=debug_mode, host='0.0.0.0', port=port)
