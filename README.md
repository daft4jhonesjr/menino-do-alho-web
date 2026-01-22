# 🧄 Menino do Alho - Sistema de Gestão

Sistema completo de gestão de vendas e estoque para alho, com backend Flask e frontend JavaScript.

## 🚀 Como Iniciar o Sistema

### Pré-requisitos

1. **Python 3.7+** instalado
2. **pip** (gerenciador de pacotes Python)

### Passo 1: Instalar Dependências

Abra o terminal na pasta do projeto e execute:

```bash
pip install -r requirements.txt
```

### Passo 2: Iniciar o Servidor

Execute o comando:

```bash
python app.py
```

Você verá a mensagem:
```
🚀 Iniciando servidor Menino do Alho...
✅ Banco de dados inicializado com sucesso!
📡 Servidor rodando em http://localhost:5001
📊 API disponível em http://localhost:5001/api
```

### Passo 3: Abrir a Aplicação

1. Acesse `http://localhost:5001` no navegador
2. O Flask serve automaticamente o `index.html` e todos os arquivos estáticos

## 📁 Estrutura do Projeto

```
pasta sem título/
├── app.py              # Servidor Flask (Backend)
├── api.js              # Cliente API (Frontend)
├── app.js              # Lógica da aplicação
├── index.html          # Interface HTML
├── requirements.txt    # Dependências Python
├── menino_do_alho.db  # Banco de dados SQLite (criado automaticamente)
└── README.md          # Este arquivo
```

## 🔌 API Endpoints

### Clientes
- `GET /api/clientes` - Listar todos os clientes
- `POST /api/clientes` - Criar novo cliente
- `PUT /api/clientes/<id>` - Atualizar cliente
- `DELETE /api/clientes/<id>` - Excluir cliente

### Produtos
- `GET /api/produtos` - Listar todos os produtos
- `POST /api/produtos` - Criar novo produto
- `PUT /api/produtos/<id>` - Atualizar produto
- `DELETE /api/produtos/<id>` - Excluir produto

### Vendas
- `GET /api/vendas` - Listar todas as vendas
- `POST /api/vendas` - Criar nova venda
- `PUT /api/vendas/<id>` - Atualizar venda
- `DELETE /api/vendas/<id>` - Excluir venda

### Estoque
- `POST /api/estoque/verificar` - Verificar estoque disponível

### Saúde
- `GET /api/health` - Verificar status da API

## 💾 Banco de Dados

O sistema usa **SQLite** e cria automaticamente o arquivo `menino_do_alho.db` na primeira execução.

### Tabelas:
- `clientes` - Cadastro de clientes
- `produtos` - Entradas de produtos
- `vendas` - Registro de vendas

## 🛠️ Funcionalidades

✅ CRUD completo de Clientes, Produtos e Vendas
✅ Cálculo automático de estoque
✅ Cálculo de lucro em tempo real
✅ Dashboard com relatórios
✅ Validação de estoque antes de vender
✅ Geração de recibos
✅ Persistência automática em SQLite

## ⚠️ Troubleshooting

### Erro: "ModuleNotFoundError: No module named 'flask'"
**Solução:** Execute `pip install -r requirements.txt`

### Erro: "Port 5001 already in use"
**Solução:** Altere a porta no `app.py` (linha final) ou feche o processo que está usando a porta 5001

### Frontend não conecta ao backend
**Solução:** 
1. Verifique se o servidor está rodando (`python app.py`)
2. Certifique-se de acessar via `http://localhost:5001` (não abra o arquivo HTML diretamente)
3. Verifique o console do navegador (F12) para erros
4. O `api.js` usa caminhos relativos (`/api`), então funciona automaticamente na porta correta

## 📝 Notas

- O banco de dados é criado automaticamente na primeira execução
- Todos os dados são salvos automaticamente
- O servidor precisa estar rodando para o sistema funcionar
- Para produção, considere usar um servidor web (nginx, Apache) e WSGI (gunicorn, uWSGI)
