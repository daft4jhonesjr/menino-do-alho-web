# 🚀 Como Inicializar o Sistema Menino do Alho

## ⚡ Inicialização Rápida

### 1. Instalar Dependências Python

```bash
pip install -r requirements.txt
```

### 2. Iniciar o Servidor Backend

```bash
python app.py
```

**Comando exato:** `python app.py`

### 3. Abrir a Aplicação

Abra o arquivo `index.html` no seu navegador.

---

## 📋 Passo a Passo Detalhado

### Passo 1: Verificar Python

Certifique-se de que o Python está instalado:

```bash
python --version
```

Ou:

```bash
python3 --version
```

### Passo 2: Instalar Dependências

Execute no terminal (na pasta do projeto):

```bash
pip install -r requirements.txt
```

**Dependências instaladas:**
- Flask (servidor web)
- flask-cors (permitir requisições do frontend)

### Passo 3: Iniciar o Servidor

Execute:

```bash
python app.py
```

**Você verá:**
```
🚀 Iniciando servidor Menino do Alho...
✅ Banco de dados inicializado com sucesso!
📡 Servidor rodando em http://localhost:5001
📊 API disponível em http://localhost:5001/api
```

### Passo 4: Abrir o Frontend

1. Acesse `http://localhost:5001` no navegador
2. O Flask serve automaticamente o `index.html` e todos os arquivos estáticos
3. O sistema irá conectar automaticamente ao servidor
4. Você verá uma notificação confirmando a conexão

---

## ✅ Verificação

### Testar se o servidor está funcionando:

Abra no navegador: `http://localhost:5001/api/health`

Você deve ver:
```json
{"status": "ok", "message": "API funcionando"}
```

---

## 🔧 Troubleshooting

### Erro: "ModuleNotFoundError: No module named 'flask'"
**Solução:** Execute `pip install -r requirements.txt`

### Erro: "Port 5001 already in use"
**Solução:** 
- Feche outros programas usando a porta 5001
- Ou altere a porta no `app.py` (última linha): `app.run(debug=True, host='0.0.0.0', port=5002)`
- E atualize a URL no `api.js` para a nova porta

### Frontend não conecta
**Solução:**
1. Verifique se o servidor está rodando (`python app.py`)
2. Abra o Console do navegador (F12) e verifique erros
3. Certifique-se de acessar via `http://localhost:5001` (não abra o arquivo HTML diretamente)
4. O `api.js` usa caminhos relativos (`/api`), então funciona automaticamente na porta correta

### Banco de dados não criado
**Solução:** O banco é criado automaticamente. Se não aparecer, verifique permissões de escrita na pasta.

---

## 📝 Notas Importantes

- ⚠️ **O servidor DEVE estar rodando** para o sistema funcionar
- 💾 O banco de dados SQLite é criado automaticamente na primeira execução
- 🔄 Para parar o servidor, pressione `Ctrl+C` no terminal
- 📊 Todos os dados são salvos automaticamente no banco SQLite

---

## 🎯 Comandos Resumidos

```bash
# 1. Instalar dependências (apenas primeira vez)
pip install -r requirements.txt

# 2. Iniciar servidor (sempre que for usar)
python app.py

# 3. Abrir index.html no navegador
```

---

## 📞 Suporte

Se encontrar problemas:
1. Verifique o console do navegador (F12)
2. Verifique o terminal onde o servidor está rodando
3. Certifique-se de que todas as dependências foram instaladas
