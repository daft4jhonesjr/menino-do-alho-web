import sqlite3

def zerar_tudo():
    print("⚠️  ATENÇÃO: Iniciando limpeza completa dos DADOS...")
    
    conn = sqlite3.connect('menino_do_alho.db')
    cursor = conn.cursor()
    
    try:
        # 1. Desligar travas de segurança temporariamente (Foreign Keys)
        # Isso permite apagar Clientes mesmo se tiverem Vendas ligadas a eles
        cursor.execute("PRAGMA foreign_keys = OFF;")
        
        # 2. Pegar o nome de todas as tabelas (menos as de sistema)
        cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name != 'sqlite_sequence';")
        tabelas = cursor.fetchall()
        
        for tabela in tabelas:
            nome_tabela = tabela[0]
            # Apaga todos os dados da tabela
            cursor.execute(f"DELETE FROM {nome_tabela};")
            print(f"🗑️  Tabela '{nome_tabela}' esvaziada.")
            
        # 3. O Pulo do Gato: Resetar os contadores de ID
        cursor.execute("DELETE FROM sqlite_sequence;")
        print("🔄 Contadores de ID (Auto-Increment) resetados para 1.")
        
        conn.commit()
        print("\n✨ SUCESSO! O banco está limpo, mas a estrutura continua lá.")
        
    except Exception as e:
        print(f"❌ Erro ao limpar: {e}")
    finally:
        # Religar travas de segurança
        cursor.execute("PRAGMA foreign_keys = ON;")
        conn.close()

if __name__ == "__main__":
    zerar_tudo()