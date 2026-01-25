#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Script de migração universal para remover a coluna 'total' da tabela produtos
Funciona tanto para SQLite quanto PostgreSQL
"""

import os
import sys
from dotenv import load_dotenv

# Carregar variáveis de ambiente
load_dotenv()

DATABASE_URL = os.environ.get('DATABASE_URL')
IS_POSTGRES = bool(DATABASE_URL)

def remove_total_column_sqlite():
    """Remove a coluna total da tabela produtos (SQLite)"""
    import sqlite3
    
    DB_PATH = 'database.db'
    
    if not os.path.exists(DB_PATH):
        print(f"❌ Arquivo {DB_PATH} não encontrado!")
        return False

    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        # Verificar se a coluna existe
        cursor.execute("PRAGMA table_info(produtos)")
        colunas = [row[1] for row in cursor.fetchall()]

        if 'total' not in colunas:
            print("✅ Coluna 'total' não existe na tabela produtos (SQLite). Nada a fazer.")
            conn.close()
            return True

        print("=" * 60)
        print("Removendo coluna 'total' da tabela 'produtos' (SQLite)")
        print("=" * 60)
        print()

        # SQLite não suporta DROP COLUMN diretamente - recriar tabela
        print("🔄 Criando tabela temporária sem a coluna 'total'...")
        
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS produtos_new (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                tipo TEXT NOT NULL,
                nacionalidade TEXT NOT NULL,
                marca TEXT NOT NULL,
                tamanho TEXT NOT NULL,
                nome TEXT NOT NULL,
                preco_custo REAL NOT NULL,
                quantidade INTEGER NOT NULL,
                data_chegada DATE NOT NULL,
                caminhoneiro TEXT,
                fornecedor TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')

        print("🔄 Copiando dados para a nova tabela...")
        cursor.execute('''
            INSERT INTO produtos_new (
                id, tipo, nacionalidade, marca, tamanho, nome,
                preco_custo, quantidade, data_chegada,
                caminhoneiro, fornecedor, created_at, updated_at
            )
            SELECT 
                id, tipo, nacionalidade, marca, tamanho, nome,
                preco_custo, quantidade, data_chegada,
                caminhoneiro, fornecedor, created_at, updated_at
            FROM produtos
        ''')

        cursor.execute("SELECT COUNT(*) FROM produtos_new")
        total_copiados = cursor.fetchone()[0]
        print(f"✅ {total_copiados} registros copiados")

        print("🔄 Removendo tabela antiga...")
        cursor.execute("DROP TABLE produtos")

        print("🔄 Renomeando nova tabela...")
        cursor.execute("ALTER TABLE produtos_new RENAME TO produtos")

        conn.commit()
        conn.close()
        
        print()
        print("✅ Coluna 'total' removida com sucesso do SQLite!")
        print(f"✅ {total_copiados} registros preservados")
        return True

    except Exception as e:
        print(f"❌ Erro ao remover coluna (SQLite): {e}")
        import traceback
        traceback.print_exc()
        return False

def remove_total_column_postgres():
    """Remove a coluna total da tabela produtos (PostgreSQL)"""
    import psycopg2
    
    if not DATABASE_URL:
        print("❌ DATABASE_URL não configurada!")
        return False
    
    try:
        # Ajustar URL se necessário
        db_url = DATABASE_URL
        if db_url.startswith('postgres://'):
            db_url = db_url.replace('postgres://', 'postgresql://', 1)
        
        conn = psycopg2.connect(db_url)
        cursor = conn.cursor()

        # Verificar se a coluna existe
        cursor.execute('''
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_name = 'produtos' AND column_name = 'total'
        ''')
        
        if cursor.fetchone() is None:
            print("✅ Coluna 'total' não existe na tabela produtos (PostgreSQL). Nada a fazer.")
            conn.close()
            return True

        print("=" * 60)
        print("Removendo coluna 'total' da tabela 'produtos' (PostgreSQL)")
        print("=" * 60)
        print()

        # PostgreSQL suporta DROP COLUMN diretamente
        print("🔄 Removendo coluna 'total'...")
        cursor.execute('ALTER TABLE produtos DROP COLUMN IF EXISTS total')
        
        conn.commit()
        conn.close()
        
        print()
        print("✅ Coluna 'total' removida com sucesso do PostgreSQL!")
        return True

    except Exception as e:
        print(f"❌ Erro ao remover coluna (PostgreSQL): {e}")
        import traceback
        traceback.print_exc()
        return False

if __name__ == '__main__':
    print()
    print("=" * 60)
    print("Script de Migração: Remover coluna 'total' de produtos")
    print("=" * 60)
    print()

    if IS_POSTGRES:
        print("📊 Detectado: PostgreSQL")
        success = remove_total_column_postgres()
    else:
        print("📊 Detectado: SQLite")
        success = remove_total_column_sqlite()

    print()
    print("=" * 60)
    if success:
        print("✅ Migração concluída com sucesso!")
        print("🔄 Você pode reiniciar o servidor agora.")
    else:
        print("❌ Migração falhou. Verifique os erros acima.")
    print("=" * 60)
    print()
