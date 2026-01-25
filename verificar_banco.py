#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Script de Diagnóstico do Banco de Dados
Lista todas as tabelas, colunas e quantidade de registros
"""

import sqlite3
import os

# Nome do banco de dados (mesmo usado no app.py)
DB_PATH = 'database.db'

def diagnostico():
    """Exibe estrutura completa do banco de dados"""
    if not os.path.exists(DB_PATH):
        print(f"❌ Arquivo {DB_PATH} não encontrado!")
        print(f"   Verifique se o banco de dados existe na raiz do projeto.")
        return
    
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # Lista todas as tabelas
        cursor.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;")
        tabelas = cursor.fetchall()
        
        print("=" * 60)
        print("ESTRUTURA DO BANCO DE DADOS")
        print("=" * 60)
        print()
        
        for tabela in tabelas:
            nome_tabela = tabela[0]
            
            # Obter estrutura das colunas
            cursor.execute(f"PRAGMA table_info({nome_tabela})")
            colunas = cursor.fetchall()
            
            # Contar registros
            cursor.execute(f"SELECT COUNT(*) FROM {nome_tabela}")
            total = cursor.fetchone()[0]
            
            print(f"📊 Tabela: {nome_tabela.upper()} ({total} registros)")
            print("-" * 60)
            for col in colunas:
                col_id, col_nome, col_tipo, not_null, default_val, pk = col
                nullable = "NOT NULL" if not_null else "NULL"
                default = f" DEFAULT {default_val}" if default_val else ""
                pk_str = " [PRIMARY KEY]" if pk else ""
                print(f"  • {col_nome:20s} | Tipo: {col_tipo:15s} | {nullable}{default}{pk_str}")
            print()
        
        conn.close()
        print("=" * 60)
        print("✅ Diagnóstico concluído!")
        print("=" * 60)
        
    except Exception as e:
        print(f"❌ Erro ao acessar banco de dados: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    diagnostico()
