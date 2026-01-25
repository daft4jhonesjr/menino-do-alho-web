import sqlite3

def recriar_vendas():
    print("🚧 Iniciando reconstrução da tabela VENDAS...")
    
    conn = sqlite3.connect('menino_do_alho.db')
    cursor = conn.cursor()
    
    try:
        # 1. APAGAR a tabela antiga (Adeus estrutura velha!)
        cursor.execute("DROP TABLE IF EXISTS vendas;")
        print("💥 Tabela 'vendas' antiga excluída com sucesso.")
        
        # 2. CRIAR a tabela nova (Exatamente nos moldes do seu CSV)
        sql_create = """
        CREATE TABLE vendas (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            cliente_id INTEGER NOT NULL,
            nf TEXT,
            produto TEXT NOT NULL,
            preco_venda REAL NOT NULL,
            quantidade INTEGER NOT NULL,
            total_venda REAL NOT NULL,
            lucro REAL NOT NULL,
            data DATE NOT NULL,
            empresa_faturadora TEXT,
            preco_custo REAL,
            situacao TEXT DEFAULT 'PENDENTE',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (cliente_id) REFERENCES clientes(id)
        );
        """
        cursor.execute(sql_create)
        print("🏗️  Nova tabela 'vendas' criada com a estrutura correta!")
        
        conn.commit()
        print("\n✅ Pronto! O banco de dados está limpo e esperando seus dados.")
        
    except Exception as e:
        print(f"❌ Deu erro: {e}")
    finally:
        conn.close()

if __name__ == "__main__":
    recriar_vendas()