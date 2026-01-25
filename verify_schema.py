#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Script de Verificação e Migração do Schema da Tabela vendas
Garante que todas as colunas necessárias para importação CSV existam
"""

import sqlite3
import os
import sys

DB_PATH = 'database.db'

# Colunas esperadas na tabela vendas (conforme definição do usuário)
COLUNAS_ESPERADAS = {
    'id': 'INTEGER PRIMARY KEY AUTOINCREMENT',
    'cliente_id': 'INTEGER NOT NULL',
    'nf': 'TEXT',
    'produto': 'TEXT NOT NULL',
    'preco_venda': 'REAL NOT NULL',
    'quantidade': 'INTEGER NOT NULL',
    'data': 'DATE NOT NULL',
    'empresa_faturadora': 'TEXT',
    'situacao': 'TEXT DEFAULT "PENDENTE"',
    'total_venda': 'REAL NOT NULL',
    'lucro': 'REAL',
    'preco_custo': 'REAL',
    'created_by': 'TEXT',
    'created_at': 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP',
    'updated_at': 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP'
}

def verificar_e_migrar():
    """Verifica e adiciona colunas faltantes na tabela vendas"""
    if not os.path.exists(DB_PATH):
        print(f"❌ Arquivo {DB_PATH} não encontrado!")
        return False
    
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # Obter colunas existentes
        cursor.execute("PRAGMA table_info(vendas)")
        colunas_existentes = {row[1]: row[2] for row in cursor.fetchall()}
        
        print("=" * 60)
        print("Verificação do Schema da Tabela 'vendas'")
        print("=" * 60)
        print()
        
        # Verificar cada coluna esperada
        colunas_faltando = []
        for coluna, tipo_esperado in COLUNAS_ESPERADAS.items():
            if coluna in colunas_existentes:
                print(f"✅ Coluna '{coluna}' existe")
            else:
                print(f"⚠️  Coluna '{coluna}' NÃO existe - será adicionada")
                colunas_faltando.append((coluna, tipo_esperado))
        
        # Adicionar colunas faltantes
        if colunas_faltando:
            print()
            print("Adicionando colunas faltantes...")
            for coluna, tipo in colunas_faltando:
                try:
                    # Para SQLite, precisamos adaptar o tipo
                    if 'DEFAULT' in tipo:
                        sql = f'ALTER TABLE vendas ADD COLUMN {coluna} {tipo}'
                    else:
                        sql = f'ALTER TABLE vendas ADD COLUMN {coluna} {tipo}'
                    
                    cursor.execute(sql)
                    print(f"  ✅ Coluna '{coluna}' adicionada")
                except sqlite3.OperationalError as e:
                    if 'duplicate column' in str(e).lower():
                        print(f"  ⚠️  Coluna '{coluna}' já existe (ignorando)")
                    else:
                        print(f"  ❌ Erro ao adicionar '{coluna}': {e}")
            
            conn.commit()
            print()
            print("✅ Migração concluída!")
        else:
            print()
            print("✅ Todas as colunas já existem. Nenhuma migração necessária.")
        
        # Resumo final
        print()
        print("=" * 60)
        print("Resumo Final:")
        print("=" * 60)
        cursor.execute("PRAGMA table_info(vendas)")
        todas_colunas = cursor.fetchall()
        print(f"Total de colunas na tabela 'vendas': {len(todas_colunas)}")
        for row in todas_colunas:
            print(f"  - {row[1]} ({row[2]})")
        
        conn.close()
        return True
        
    except Exception as e:
        print(f"❌ Erro: {e}")
        import traceback
        traceback.print_exc()
        return False

if __name__ == '__main__':
    print()
    success = verificar_e_migrar()
    print()
    if success:
        print("✅ Verificação concluída com sucesso!")
        print("🔄 Você pode reiniciar o servidor agora.")
    else:
        print("❌ Verificação falhou. Verifique os erros acima.")
    print()
