#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Script temporário para remover a coluna 'total' da tabela produtos
SQLite não suporta DROP COLUMN diretamente, então recriamos a tabela sem essa coluna
"""

import sqlite3
import os
import sys

DB_PATH = 'database.db'

def remove_total_column():
    """Remove a coluna total da tabela produtos"""
    if not os.path.exists(DB_PATH):
        print(f"❌ Arquivo {DB_PATH} não encontrado!")
        print(f"   Verifique se o banco de dados existe na raiz do projeto.")
        return False

    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        # Verificar se a coluna existe
        cursor.execute("PRAGMA table_info(produtos)")
        colunas = [row[1] for row in cursor.fetchall()]

        if 'total' not in colunas:
            print("✅ Coluna 'total' não existe na tabela produtos. Nada a fazer.")
            conn.close()
            return True

        print("=" * 60)
        print("Removendo coluna 'total' da tabela 'produtos'")
        print("=" * 60)
        print()

        # SQLite não suporta DROP COLUMN diretamente
        # Precisamos recriar a tabela sem a coluna total
        print("🔄 Criando tabela temporária sem a coluna 'total'...")
        
        # 1. Criar nova tabela sem a coluna total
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

        # 2. Copiar dados da tabela antiga para a nova (sem a coluna total)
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

        # 3. Contar registros copiados
        cursor.execute("SELECT COUNT(*) FROM produtos_new")
        total_copiados = cursor.fetchone()[0]
        print(f"✅ {total_copiados} registros copiados")

        # 4. Remover tabela antiga
        print("🔄 Removendo tabela antiga...")
        cursor.execute("DROP TABLE produtos")

        # 5. Renomear nova tabela
        print("🔄 Renomeando nova tabela...")
        cursor.execute("ALTER TABLE produtos_new RENAME TO produtos")

        conn.commit()
        print()
        print("✅ Coluna 'total' removida com sucesso!")
        print(f"✅ {total_copiados} registros preservados")

        conn.close()
        return True

    except sqlite3.OperationalError as e:
        if 'no such column' in str(e).lower():
            print("✅ Coluna 'total' não existe. Nada a fazer.")
            return True
        else:
            print(f"❌ Erro ao remover coluna: {e}")
            import traceback
            traceback.print_exc()
            return False
    except Exception as e:
        print(f"❌ Erro inesperado: {e}")
        import traceback
        traceback.print_exc()
        return False

if __name__ == '__main__':
    print()
    print("=" * 60)
    print("Script de Migração: Remover coluna 'total' de produtos")
    print("=" * 60)
    print()

    success = remove_total_column()

    print()
    print("=" * 60)
    if success:
        print("✅ Migração concluída com sucesso!")
        print("🔄 Você pode reiniciar o servidor agora.")
    else:
        print("❌ Migração falhou. Verifique os erros acima.")
    print("=" * 60)
    print()
