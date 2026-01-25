#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Script temporário para adicionar coluna 'situacao' na tabela vendas
"""

import sqlite3
import os

DB_PATH = 'database.db'

def update_database():
    """Adiciona a coluna situacao na tabela vendas se não existir"""
    if not os.path.exists(DB_PATH):
        print(f"❌ Arquivo {DB_PATH} não encontrado!")
        return False
    
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # Verificar se a coluna já existe
        cursor.execute("PRAGMA table_info(vendas)")
        colunas = [row[1] for row in cursor.fetchall()]
        
        if 'situacao' in colunas:
            print("✅ Coluna 'situacao' já existe na tabela vendas. Nada a fazer.")
            conn.close()
            return True
        
        # Adicionar a coluna
        print("🔄 Adicionando coluna 'situacao' na tabela vendas...")
        cursor.execute('ALTER TABLE vendas ADD COLUMN situacao TEXT DEFAULT "PENDENTE"')
        conn.commit()
        
        # Atualizar registros existentes que possam ter NULL
        print("🔄 Atualizando registros existentes para 'PENDENTE'...")
        cursor.execute('UPDATE vendas SET situacao = "PENDENTE" WHERE situacao IS NULL')
        conn.commit()
        
        print("✅ Coluna 'situacao' adicionada com sucesso!")
        print(f"✅ {cursor.rowcount} registros atualizados para 'PENDENTE'")
        
        conn.close()
        return True
        
    except sqlite3.OperationalError as e:
        if 'duplicate column name' in str(e).lower() or 'already exists' in str(e).lower():
            print("✅ Coluna 'situacao' já existe. Nada a fazer.")
            return True
        else:
            print(f"❌ Erro ao adicionar coluna: {e}")
            return False
    except Exception as e:
        print(f"❌ Erro inesperado: {e}")
        return False

if __name__ == '__main__':
    print("=" * 50)
    print("Script de Migração: Adicionar coluna 'situacao'")
    print("=" * 50)
    print()
    
    success = update_database()
    
    print()
    print("=" * 50)
    if success:
        print("✅ Migração concluída com sucesso!")
        print("🔄 Você pode reiniciar o servidor agora.")
    else:
        print("❌ Migração falhou. Verifique os erros acima.")
    print("=" * 50)
