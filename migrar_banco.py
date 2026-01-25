import sqlite3

def realizar_migracao():
    conn = sqlite3.connect('menino_do_alho.db')
    cursor = conn.cursor()

    print("🚀 Iniciando migração das tabelas...")

    # 1. Criar a nova tabela de PEDIDOS (Cabeçalho)
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS pedidos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            cliente_id INTEGER NOT NULL,
            nf TEXT NOT NULL,
            data DATE NOT NULL,
            valor_total REAL DEFAULT 0,
            lucro_total REAL DEFAULT 0,
            empresa_faturadora TEXT,
            situacao TEXT DEFAULT 'PENDENTE',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (cliente_id) REFERENCES clientes (id)
        )
    ''')

    # 2. Criar a nova tabela de ITENS_PEDIDO (Detalhes)
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS itens_pedido (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            pedido_id INTEGER NOT NULL,
            produto_id INTEGER NOT NULL,
            quantidade INTEGER NOT NULL,
            preco_venda REAL NOT NULL,
            preco_custo REAL NOT NULL,
            lucro_item REAL NOT NULL,
            FOREIGN KEY (pedido_id) REFERENCES pedidos (id) ON DELETE CASCADE,
            FOREIGN KEY (produto_id) REFERENCES produtos (id)
        )
    ''')

    conn.commit()
    conn.close()
    print("✅ Tabelas 'pedidos' e 'itens_pedido' criadas com sucesso!")

if __name__ == "__main__":
    realizar_migracao()