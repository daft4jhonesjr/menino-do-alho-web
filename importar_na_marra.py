import sqlite3
import csv
from datetime import datetime
import os

def importar_direto():
    print("🚀 Iniciando importação direta...")
    
    # Verifica se o banco existe
    if not os.path.exists('menino_do_alho.db'):
        print("❌ O arquivo 'menino_do_alho.db' não foi encontrado!")
        print("⚠️ DICA: Rode 'python3 app.py' uma vez para criar o banco vazio antes de importar.")
        return

    # Conectar ao Banco de Dados
    conn = sqlite3.connect('menino_do_alho.db')
    cursor = conn.cursor()
    
    try:
        # Abrir o arquivo CSV
        with open('vendas_janeiro_final.csv', 'r', encoding='utf-8') as f:
            reader = csv.DictReader(f)
            
            contagem = 0
            for row in reader:
                # 1. Resolver o Cliente (Buscar ID ou Criar Novo)
                nome_cliente = row['CLIENTE'].strip()
                if not nome_cliente:
                    continue # Pula linha vazia se houver
                    
                cursor.execute("SELECT id FROM clientes WHERE nome = ?", (nome_cliente,))
                resultado = cursor.fetchone()
                
                if resultado:
                    cliente_id = resultado[0]
                else:
                    print(f"➕ Criando cliente novo: {nome_cliente}")
                    cursor.execute("INSERT INTO clientes (nome) VALUES (?)", (nome_cliente,))
                    cliente_id = cursor.lastrowid

                # 2. Formatar a Data (DD-MM-YYYY -> YYYY-MM-DD)
                try:
                    data_str = row['DATA'].strip()
                    if not data_str:
                        data_sql = datetime.now().strftime('%Y-%m-%d')
                    else:
                        data_obj = datetime.strptime(data_str, '%d-%m-%Y')
                        data_sql = data_obj.strftime('%Y-%m-%d')
                except ValueError:
                    data_sql = datetime.now().strftime('%Y-%m-%d')

                # 3. Limpar valores numéricos (garantir que são números)
                def limpar_float(valor):
                    if not valor or valor.strip() == '': return 0.0
                    return float(valor.replace('R$', '').replace('.', '').replace(',', '.')) # Ex: 1.000,00 -> 1000.00

                # Como já limpamos o CSV antes, o float() direto deve funcionar, 
                # mas vamos garantir caso tenha sobrado algum caractere estranho.
                try:
                    preco_venda = float(row['PREÇO VENDA'])
                    quantidade = int(row['QUANTIDADE'])
                    total_venda = float(row['TOTAL_VENDAS'])
                    lucro = float(row['Lucro p/ caixa'])
                    custo = float(row['PREÇO CUSTO'])
                except:
                    # Fallback de segurança se o CSV tiver formato misto
                    preco_venda = 0.0
                    quantidade = 0
                    total_venda = 0.0
                    lucro = 0.0
                    custo = 0.0

                # 4. Inserir a Venda na nova estrutura
                cursor.execute("""
                    INSERT INTO vendas (
                        cliente_id, nf, produto, preco_venda, quantidade, 
                        total_venda, lucro, data, empresa_faturadora, 
                        preco_custo, situacao
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'CONCLUIDO')
                """, (
                    cliente_id,
                    row['NF'],
                    row['PRODUTO'],
                    preco_venda,
                    quantidade,
                    total_venda,
                    lucro,
                    data_sql,
                    row['EMPRESA FATURADORA'],
                    custo
                ))
                contagem += 1
                
        conn.commit()
        print(f"✅ SUCESSO! {contagem} vendas foram importadas para o banco.")
        
    except FileNotFoundError:
        print("❌ Erro: Não encontrei o arquivo 'vendas_janeiro_final.csv'.")
    except sqlite3.OperationalError as e:
        print(f"❌ Erro de Banco de Dados: {e}")
        print("💡 Dica: Verifique se a tabela 'vendas' foi criada corretamente rodando o app.py primeiro.")
    except Exception as e:
        print(f"❌ Erro inesperado: {e}")
    finally:
        conn.close()

if __name__ == "__main__":
    importar_direto()