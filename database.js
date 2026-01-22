// ============================================
// GERENCIAMENTO DE DADOS (SQLite)
// ============================================

let db = null;
let SQL = null;

// Inicializar banco de dados SQLite
async function initDatabase() {
    try {
        // Carregar SQL.js
        if (typeof initSqlJs === 'undefined') {
            console.error('SQL.js não foi carregado. Verifique se o script está incluído no HTML.');
            return false;
        }
        
        SQL = await initSqlJs({
            locateFile: file => `https://cdn.jsdelivr.net/npm/sql.js@1.10.2/dist/${file}`
        });
        
        // Tentar carregar banco existente do LocalStorage
        const savedDb = localStorage.getItem('menino_do_alho_db');
        
        if (savedDb) {
            // Carregar banco existente
            const uint8Array = new Uint8Array(JSON.parse(savedDb));
            db = new SQL.Database(uint8Array);
            console.log('Banco de dados SQLite carregado do LocalStorage');
        } else {
            // Criar novo banco
            db = new SQL.Database();
            console.log('Novo banco de dados SQLite criado');
        }
        
        // Criar tabelas se não existirem
        criarTabelas();
        
        // Migrar dados antigos do LocalStorage se existirem
        migrarDadosAntigos();
        
        return true;
    } catch (error) {
        console.error('Erro ao inicializar banco de dados:', error);
        alert('Erro ao inicializar banco de dados. O sistema continuará funcionando, mas os dados podem não ser salvos permanentemente.');
        return false;
    }
}

// Criar tabelas do banco de dados
function criarTabelas() {
    if (!db) return;
    
    try {
        // Tabela de Clientes
        db.run(`
            CREATE TABLE IF NOT EXISTS clientes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nome TEXT NOT NULL,
                razao_social TEXT NOT NULL,
                cnpj TEXT NOT NULL,
                cidade TEXT NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);
        
        // Tabela de Produtos (Entradas)
        db.run(`
            CREATE TABLE IF NOT EXISTS produtos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                tipo TEXT NOT NULL,
                nacionalidade TEXT NOT NULL,
                marca TEXT NOT NULL,
                tamanho TEXT NOT NULL,
                nome TEXT NOT NULL,
                preco_custo REAL NOT NULL,
                quantidade INTEGER NOT NULL,
                total REAL NOT NULL,
                data_chegada DATE NOT NULL,
                caminhoneiro TEXT,
                fornecedor TEXT NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);
        
        // Tabela de Vendas
        db.run(`
            CREATE TABLE IF NOT EXISTS vendas (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                cliente_id INTEGER NOT NULL,
                nf TEXT NOT NULL,
                produto TEXT NOT NULL,
                preco_venda REAL NOT NULL,
                quantidade INTEGER NOT NULL,
                total_venda REAL NOT NULL,
                lucro REAL NOT NULL,
                data DATE NOT NULL,
                empresa_faturadora TEXT NOT NULL,
                preco_custo REAL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (cliente_id) REFERENCES clientes(id)
            )
        `);
        
        // Criar índices para melhor performance
        db.run(`CREATE INDEX IF NOT EXISTS idx_vendas_cliente ON vendas(cliente_id)`);
        db.run(`CREATE INDEX IF NOT EXISTS idx_vendas_produto ON vendas(produto)`);
        db.run(`CREATE INDEX IF NOT EXISTS idx_vendas_data ON vendas(data)`);
        
        salvarBanco();
        console.log('Tabelas criadas com sucesso');
    } catch (error) {
        console.error('Erro ao criar tabelas:', error);
    }
}

// Salvar banco de dados no LocalStorage
function salvarBanco() {
    if (!db) return;
    
    try {
        const data = db.export();
        const buffer = Array.from(data);
        localStorage.setItem('menino_do_alho_db', JSON.stringify(buffer));
        console.log('Banco de dados salvo no LocalStorage');
    } catch (error) {
        console.error('Erro ao salvar banco de dados:', error);
    }
}

// Migrar dados antigos do LocalStorage para SQLite
function migrarDadosAntigos() {
    if (!db) return;
    
    try {
        // Verificar se já foi migrado
        const migrado = localStorage.getItem('menino_do_alho_migrado');
        if (migrado === 'true') {
            console.log('Dados já foram migrados anteriormente');
            return;
        }
        
        // Migrar clientes
        const clientesAntigos = localStorage.getItem('menino_do_alho_clientes') || 
                                localStorage.getItem('clientes');
        if (clientesAntigos) {
            const clientes = JSON.parse(clientesAntigos);
            const stmt = db.prepare(`INSERT INTO clientes (id, nome, razao_social, cnpj, cidade) 
                                    VALUES (?, ?, ?, ?, ?)`);
            clientes.forEach(cliente => {
                stmt.run([cliente.id, cliente.nome, cliente.razaoSocial, cliente.cnpj, cliente.cidade]);
            });
            stmt.free();
            console.log(`${clientes.length} clientes migrados`);
        }
        
        // Migrar produtos
        const produtosAntigos = localStorage.getItem('menino_do_alho_produtos') || 
                               localStorage.getItem('produtos');
        if (produtosAntigos) {
            const produtos = JSON.parse(produtosAntigos);
            const stmt = db.prepare(`INSERT INTO produtos (id, tipo, nacionalidade, marca, tamanho, nome, 
                                    preco_custo, quantidade, total, data_chegada, caminhoneiro, fornecedor) 
                                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
            produtos.forEach(produto => {
                stmt.run([
                    produto.id,
                    produto.tipo,
                    produto.nacionalidade,
                    produto.marca,
                    produto.tamanho,
                    produto.nome,
                    produto.precoCusto,
                    produto.quantidade,
                    produto.total,
                    produto.dataChegada,
                    produto.caminhoneiro || '',
                    produto.fornecedor
                ]);
            });
            stmt.free();
            console.log(`${produtos.length} produtos migrados`);
        }
        
        // Migrar vendas
        const vendasAntigas = localStorage.getItem('menino_do_alho_vendas') || 
                             localStorage.getItem('vendas');
        if (vendasAntigas) {
            const vendas = JSON.parse(vendasAntigas);
            const stmt = db.prepare(`INSERT INTO vendas (id, cliente_id, nf, produto, preco_venda, quantidade, 
                                    total_venda, lucro, data, empresa_faturadora, preco_custo) 
                                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
            vendas.forEach(venda => {
                stmt.run([
                    venda.id,
                    venda.clienteId,
                    venda.nf,
                    venda.produto,
                    venda.precoVenda,
                    venda.quantidade,
                    venda.totalVenda,
                    venda.lucro || 0,
                    venda.data,
                    venda.empresaFaturadora,
                    venda.precoCusto || 0
                ]);
            });
            stmt.free();
            console.log(`${vendas.length} vendas migradas`);
        }
        
        // Marcar como migrado
        localStorage.setItem('menino_do_alho_migrado', 'true');
        salvarBanco();
        console.log('Migração de dados concluída');
    } catch (error) {
        console.error('Erro ao migrar dados:', error);
    }
}

// ============================================
// FUNÇÕES DE ACESSO AOS DADOS
// ============================================

const Storage = {
    // Obter todos os clientes
    getClientes: () => {
        if (!db) return [];
        
        try {
            const result = db.exec('SELECT * FROM clientes ORDER BY id');
            if (result.length === 0) return [];
            
            return result[0].values.map(row => ({
                id: row[0],
                nome: row[1],
                razaoSocial: row[2],
                cnpj: row[3],
                cidade: row[4]
            }));
        } catch (error) {
            console.error('Erro ao obter clientes:', error);
            return [];
        }
    },
    
    // Salvar cliente (inserir ou atualizar)
    saveCliente: (cliente) => {
        if (!db) return false;
        
        try {
            if (cliente.id) {
                // Atualizar
                const stmt = db.prepare(`UPDATE clientes 
                                        SET nome = ?, razao_social = ?, cnpj = ?, cidade = ?, 
                                        updated_at = CURRENT_TIMESTAMP 
                                        WHERE id = ?`);
                stmt.run([cliente.nome, cliente.razaoSocial, cliente.cnpj, cliente.cidade, cliente.id]);
                stmt.free();
            } else {
                // Inserir
                const stmt = db.prepare(`INSERT INTO clientes (nome, razao_social, cnpj, cidade) 
                                        VALUES (?, ?, ?, ?)`);
                stmt.run([cliente.nome, cliente.razaoSocial, cliente.cnpj, cliente.cidade]);
                stmt.free();
            }
            salvarBanco();
            return true;
        } catch (error) {
            console.error('Erro ao salvar cliente:', error);
            return false;
        }
    },
    
    // Excluir cliente
    deleteCliente: (id) => {
        if (!db) return false;
        
        try {
            const stmt = db.prepare('DELETE FROM clientes WHERE id = ?');
            stmt.run([id]);
            stmt.free();
            salvarBanco();
            return true;
        } catch (error) {
            console.error('Erro ao excluir cliente:', error);
            return false;
        }
    },
    
    // Obter próximo ID de cliente
    getNextClienteId: () => {
        if (!db) return 1;
        
        try {
            const result = db.exec('SELECT MAX(id) as max_id FROM clientes');
            if (result.length === 0 || !result[0].values[0][0]) return 1;
            return result[0].values[0][0] + 1;
        } catch (error) {
            return 1;
        }
    },
    
    // Obter todos os produtos
    getProdutos: () => {
        if (!db) return [];
        
        try {
            const result = db.exec('SELECT * FROM produtos ORDER BY id');
            if (result.length === 0) return [];
            
            return result[0].values.map(row => ({
                id: row[0],
                tipo: row[1],
                nacionalidade: row[2],
                marca: row[3],
                tamanho: row[4],
                nome: row[5],
                precoCusto: row[6],
                quantidade: row[7],
                total: row[8],
                dataChegada: row[9],
                caminhoneiro: row[10] || '',
                fornecedor: row[11]
            }));
        } catch (error) {
            console.error('Erro ao obter produtos:', error);
            return [];
        }
    },
    
    // Salvar produto (inserir ou atualizar)
    saveProduto: (produto) => {
        if (!db) return false;
        
        try {
            if (produto.id) {
                // Atualizar
                const stmt = db.prepare(`UPDATE produtos 
                                        SET tipo = ?, nacionalidade = ?, marca = ?, tamanho = ?, nome = ?,
                                        preco_custo = ?, quantidade = ?, total = ?, data_chegada = ?,
                                        caminhoneiro = ?, fornecedor = ?, updated_at = CURRENT_TIMESTAMP 
                                        WHERE id = ?`);
                stmt.run([
                    produto.tipo, produto.nacionalidade, produto.marca, produto.tamanho, produto.nome,
                    produto.precoCusto, produto.quantidade, produto.total, produto.dataChegada,
                    produto.caminhoneiro || '', produto.fornecedor, produto.id
                ]);
                stmt.free();
            } else {
                // Inserir
                const stmt = db.prepare(`INSERT INTO produtos (tipo, nacionalidade, marca, tamanho, nome,
                                        preco_custo, quantidade, total, data_chegada, caminhoneiro, fornecedor) 
                                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
                stmt.run([
                    produto.tipo, produto.nacionalidade, produto.marca, produto.tamanho, produto.nome,
                    produto.precoCusto, produto.quantidade, produto.total, produto.dataChegada,
                    produto.caminhoneiro || '', produto.fornecedor
                ]);
                stmt.free();
            }
            salvarBanco();
            return true;
        } catch (error) {
            console.error('Erro ao salvar produto:', error);
            return false;
        }
    },
    
    // Excluir produto
    deleteProduto: (id) => {
        if (!db) return false;
        
        try {
            const stmt = db.prepare('DELETE FROM produtos WHERE id = ?');
            stmt.run([id]);
            stmt.free();
            salvarBanco();
            return true;
        } catch (error) {
            console.error('Erro ao excluir produto:', error);
            return false;
        }
    },
    
    // Obter próximo ID de produto
    getNextProdutoId: () => {
        if (!db) return 1;
        
        try {
            const result = db.exec('SELECT MAX(id) as max_id FROM produtos');
            if (result.length === 0 || !result[0].values[0][0]) return 1;
            return result[0].values[0][0] + 1;
        } catch (error) {
            return 1;
        }
    },
    
    // Obter todas as vendas
    getVendas: () => {
        if (!db) return [];
        
        try {
            const result = db.exec('SELECT * FROM vendas ORDER BY id');
            if (result.length === 0) return [];
            
            return result[0].values.map(row => ({
                id: row[0],
                clienteId: row[1],
                nf: row[2],
                produto: row[3],
                precoVenda: row[4],
                quantidade: row[5],
                totalVenda: row[6],
                lucro: row[7],
                data: row[8],
                empresaFaturadora: row[9],
                precoCusto: row[10] || 0
            }));
        } catch (error) {
            console.error('Erro ao obter vendas:', error);
            return [];
        }
    },
    
    // Salvar venda (inserir ou atualizar)
    saveVenda: (venda) => {
        if (!db) return false;
        
        try {
            if (venda.id) {
                // Atualizar
                const stmt = db.prepare(`UPDATE vendas 
                                        SET cliente_id = ?, nf = ?, produto = ?, preco_venda = ?,
                                        quantidade = ?, total_venda = ?, lucro = ?, data = ?,
                                        empresa_faturadora = ?, preco_custo = ?, updated_at = CURRENT_TIMESTAMP 
                                        WHERE id = ?`);
                stmt.run([
                    venda.clienteId, venda.nf, venda.produto, venda.precoVenda,
                    venda.quantidade, venda.totalVenda, venda.lucro, venda.data,
                    venda.empresaFaturadora, venda.precoCusto || 0, venda.id
                ]);
                stmt.free();
            } else {
                // Inserir
                const stmt = db.prepare(`INSERT INTO vendas (cliente_id, nf, produto, preco_venda,
                                        quantidade, total_venda, lucro, data, empresa_faturadora, preco_custo) 
                                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
                stmt.run([
                    venda.clienteId, venda.nf, venda.produto, venda.precoVenda,
                    venda.quantidade, venda.totalVenda, venda.lucro, venda.data,
                    venda.empresaFaturadora, venda.precoCusto || 0
                ]);
                stmt.free();
            }
            salvarBanco();
            return true;
        } catch (error) {
            console.error('Erro ao salvar venda:', error);
            return false;
        }
    },
    
    // Excluir venda
    deleteVenda: (id) => {
        if (!db) return false;
        
        try {
            const stmt = db.prepare('DELETE FROM vendas WHERE id = ?');
            stmt.run([id]);
            stmt.free();
            salvarBanco();
            return true;
        } catch (error) {
            console.error('Erro ao excluir venda:', error);
            return false;
        }
    },
    
    // Obter próximo ID de venda
    getNextVendaId: () => {
        if (!db) return 1;
        
        try {
            const result = db.exec('SELECT MAX(id) as max_id FROM vendas');
            if (result.length === 0 || !result[0].values[0][0]) return 1;
            return result[0].values[0][0] + 1;
        } catch (error) {
            return 1;
        }
    },
    
    // Salvar todos os clientes (para compatibilidade)
    saveClientes: (clientes) => {
        if (!db) return false;
        
        try {
            // Limpar tabela e inserir todos
            db.run('DELETE FROM clientes');
            const stmt = db.prepare(`INSERT INTO clientes (id, nome, razao_social, cnpj, cidade) 
                                    VALUES (?, ?, ?, ?, ?)`);
            clientes.forEach(cliente => {
                stmt.run([cliente.id, cliente.nome, cliente.razaoSocial, cliente.cnpj, cliente.cidade]);
            });
            stmt.free();
            salvarBanco();
            return true;
        } catch (error) {
            console.error('Erro ao salvar clientes:', error);
            return false;
        }
    },
    
    // Salvar todos os produtos (para compatibilidade)
    saveProdutos: (produtos) => {
        if (!db) return false;
        
        try {
            // Limpar tabela e inserir todos
            db.run('DELETE FROM produtos');
            const stmt = db.prepare(`INSERT INTO produtos (id, tipo, nacionalidade, marca, tamanho, nome,
                                    preco_custo, quantidade, total, data_chegada, caminhoneiro, fornecedor) 
                                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
            produtos.forEach(produto => {
                stmt.run([
                    produto.id, produto.tipo, produto.nacionalidade, produto.marca, produto.tamanho,
                    produto.nome, produto.precoCusto, produto.quantidade, produto.total,
                    produto.dataChegada, produto.caminhoneiro || '', produto.fornecedor
                ]);
            });
            stmt.free();
            salvarBanco();
            return true;
        } catch (error) {
            console.error('Erro ao salvar produtos:', error);
            return false;
        }
    },
    
    // Salvar todas as vendas (para compatibilidade)
    saveVendas: (vendas) => {
        if (!db) return false;
        
        try {
            // Limpar tabela e inserir todos
            db.run('DELETE FROM vendas');
            const stmt = db.prepare(`INSERT INTO vendas (id, cliente_id, nf, produto, preco_venda,
                                    quantidade, total_venda, lucro, data, empresa_faturadora, preco_custo) 
                                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
            vendas.forEach(venda => {
                stmt.run([
                    venda.id, venda.clienteId, venda.nf, venda.produto, venda.precoVenda,
                    venda.quantidade, venda.totalVenda, venda.lucro || 0, venda.data,
                    venda.empresaFaturadora, venda.precoCusto || 0
                ]);
            });
            stmt.free();
            salvarBanco();
            return true;
        } catch (error) {
            console.error('Erro ao salvar vendas:', error);
            return false;
        }
    }
};
