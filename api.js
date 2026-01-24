// ============================================
// CLIENTE API - Comunicação com Backend
// ============================================

const API_BASE_URL = '/api';

// Função auxiliar para mostrar notificações (se não estiver definida)
if (typeof mostrarNotificacao === 'undefined') {
    window.mostrarNotificacao = function(mensagem, tipo = 'success') {
        console.log(`[${tipo.toUpperCase()}] ${mensagem}`);
        alert(mensagem); // Fallback simples
    };
}

// Função auxiliar para fazer requisições
async function apiRequest(endpoint, method = 'GET', data = null) {
    try {
        const options = {
            method: method,
            headers: {
                'Content-Type': 'application/json',
            },
            credentials: 'same-origin'
        };
        
        if (data) {
            options.body = JSON.stringify(data);
        }
        
        const response = await fetch(`${API_BASE_URL}${endpoint}`, options);
        
        if (response.status === 401) {
            let errorData;
            try {
                errorData = await response.json();
            } catch (e) {
                errorData = { login_required: true };
            }
            if (errorData.login_required || errorData.error) {
                window.location.href = '/login';
                throw new Error('Sessão expirada. Redirecionando para login.');
            }
        }
        if (response.status === 403) {
            let errorData;
            try {
                errorData = await response.json();
            } catch (e) {
                errorData = { error: 'Acesso negado.' };
            }
            if (typeof window.mostrarNotificacao === 'function') {
                window.mostrarNotificacao(errorData.error || 'Acesso negado. Você não tem permissão para esta ação.', 'error');
            }
            const err = new Error(errorData.error || 'Acesso negado');
            err.response = response;
            err.status = 403;
            err.data = errorData;
            throw err;
        }
        
        if (!response.ok) {
            let errorData;
            try {
                errorData = await response.json();
            } catch (e) {
                errorData = { error: `Erro HTTP ${response.status}: ${response.statusText}` };
            }
            
            const error = new Error(errorData.error || 'Erro na requisição');
            error.response = response;
            error.status = response.status;
            error.data = errorData;
            throw error;
        }
        
        return await response.json();
    } catch (error) {
        console.error(`Erro na requisição ${method} ${endpoint}:`, error);
        throw error;
    }
}

// ============================================
// API DE CLIENTES
// ============================================

const ClientesAPI = {
    getAll: async () => {
        return await apiRequest('/clientes', 'GET');
    },
    
    create: async (cliente) => {
        return await apiRequest('/clientes', 'POST', {
            nome: cliente.nome,
            razaoSocial: cliente.razaoSocial,
            cnpj: cliente.cnpj,
            cidade: cliente.cidade
        });
    },
    
    update: async (id, cliente) => {
        return await apiRequest(`/clientes/${id}`, 'PUT', {
            nome: cliente.nome,
            razaoSocial: cliente.razaoSocial,
            cnpj: cliente.cnpj,
            cidade: cliente.cidade
        });
    },
    
    delete: async (id) => {
        return await apiRequest(`/clientes/${id}`, 'DELETE');
    },

    deleteBulk: async (ids) => {
        return await apiRequest('/excluir_clientes_massa', 'POST', { ids });
    },
    
    importar: async (clientes) => {
        return await apiRequest('/clientes/importar', 'POST', { clientes });
    }
};

// ============================================
// API DE PRODUTOS
// ============================================

const ProdutosAPI = {
    getAll: async () => {
        return await apiRequest('/produtos', 'GET');
    },
    
    create: async (produto) => {
        return await apiRequest('/produtos', 'POST', {
            tipo: produto.tipo,
            nacionalidade: produto.nacionalidade,
            marca: produto.marca,
            tamanho: produto.tamanho,
            nome: produto.nome,
            precoCusto: produto.precoCusto,
            quantidade: produto.quantidade,
            total: produto.total,
            dataChegada: produto.dataChegada,
            caminhoneiro: produto.caminhoneiro || '',
            fornecedor: produto.fornecedor
        });
    },
    
    update: async (id, produto) => {
        return await apiRequest(`/produtos/${id}`, 'PUT', {
            tipo: produto.tipo,
            nacionalidade: produto.nacionalidade,
            marca: produto.marca,
            tamanho: produto.tamanho,
            nome: produto.nome,
            precoCusto: produto.precoCusto,
            quantidade: produto.quantidade,
            total: produto.total,
            dataChegada: produto.dataChegada,
            caminhoneiro: produto.caminhoneiro || '',
            fornecedor: produto.fornecedor
        });
    },
    
    delete: async (id) => {
        return await apiRequest(`/produtos/${id}`, 'DELETE');
    }
};

// ============================================
// API DE VENDAS
// ============================================

const VendasAPI = {
    getAll: async () => {
        return await apiRequest('/vendas', 'GET');
    },
    
    create: async (venda) => {
        return await apiRequest('/vendas', 'POST', {
            clienteId: venda.clienteId,
            nf: venda.nf,
            produto: venda.produto,
            precoVenda: venda.precoVenda,
            quantidade: venda.quantidade,
            totalVenda: venda.totalVenda,
            lucro: venda.lucro,
            data: venda.data,
            empresaFaturadora: venda.empresaFaturadora,
            precoCusto: venda.precoCusto || 0
        });
    },
    
    update: async (id, venda) => {
        return await apiRequest(`/vendas/${id}`, 'PUT', {
            clienteId: venda.clienteId,
            nf: venda.nf,
            produto: venda.produto,
            precoVenda: venda.precoVenda,
            quantidade: venda.quantidade,
            totalVenda: venda.totalVenda,
            lucro: venda.lucro,
            data: venda.data,
            empresaFaturadora: venda.empresaFaturadora,
            precoCusto: venda.precoCusto || 0
        });
    },
    
    delete: async (id) => {
        return await apiRequest(`/vendas/${id}`, 'DELETE');
    }
};

// ============================================
// API DE ESTOQUE
// ============================================

const EstoqueAPI = {
    verificar: async (produto, quantidade, vendaIdExcluir = null) => {
        return await apiRequest('/estoque/verificar', 'POST', {
            produto: produto,
            quantidade: quantidade,
            vendaIdExcluir: vendaIdExcluir
        });
    }
};

// ============================================
// STORAGE COMPATÍVEL (usa API)
// ============================================

const Storage = {
    // Obter todos os clientes
    getClientes: async () => {
        try {
            return await ClientesAPI.getAll();
        } catch (error) {
            console.error('Erro ao obter clientes:', error);
            mostrarNotificacao('Erro ao carregar clientes. Verifique se o servidor está rodando.', 'error');
            return [];
        }
    },
    
    // Salvar cliente (criar ou atualizar)
    saveCliente: async (cliente) => {
        try {
            console.log('Salvando cliente:', cliente);
            if (cliente.id) {
                const result = await ClientesAPI.update(cliente.id, cliente);
                console.log('Cliente atualizado:', result);
                return true;
            } else {
                const result = await ClientesAPI.create(cliente);
                console.log('Cliente criado:', result);
                cliente.id = result.id;
                return true;
            }
        } catch (error) {
            console.error('Erro ao salvar cliente:', error);
            const errorMsg = error.message || 'Erro desconhecido';
            mostrarNotificacao('Erro ao salvar cliente: ' + errorMsg, 'error');
            return false;
        }
    },
    
    // Excluir cliente
    deleteCliente: async (id) => {
        try {
            await ClientesAPI.delete(id);
            return true;
        } catch (error) {
            console.error('Erro ao excluir cliente:', error);
            mostrarNotificacao('Erro ao excluir cliente: ' + error.message, 'error');
            return false;
        }
    },

    // Excluir clientes em massa
    deleteClientesEmMassa: async (ids) => {
        try {
            await ClientesAPI.deleteBulk(ids);
            return true;
        } catch (error) {
            console.error('Erro ao excluir clientes em massa:', error);
            mostrarNotificacao(error.message || 'Erro ao excluir clientes em massa.', 'error');
            return false;
        }
    },
    
    // Importar lista de clientes
    importarClientes: async (clientes) => {
        try {
            return await ClientesAPI.importar(clientes);
        } catch (error) {
            console.error('Erro ao importar clientes:', error);
            throw error;
        }
    },
    
    // Obter próximo ID (não necessário com API, mas mantido para compatibilidade)
    getNextClienteId: () => {
        return null; // O backend gera automaticamente
    },
    
    // Obter todos os produtos
    getProdutos: async () => {
        try {
            return await ProdutosAPI.getAll();
        } catch (error) {
            console.error('Erro ao obter produtos:', error);
            mostrarNotificacao('Erro ao carregar produtos. Verifique se o servidor está rodando.', 'error');
            return [];
        }
    },
    
    // Salvar produto (criar ou atualizar)
    saveProduto: async (produto) => {
        try {
            console.log('Salvando produto:', produto);
            if (produto.id) {
                const result = await ProdutosAPI.update(produto.id, produto);
                console.log('Produto atualizado:', result);
                return true;
            } else {
                const result = await ProdutosAPI.create(produto);
                console.log('Produto criado:', result);
                produto.id = result.id;
                return true;
            }
        } catch (error) {
            console.error('Erro ao salvar produto:', error);
            const errorMsg = error.message || 'Erro desconhecido';
            mostrarNotificacao('Erro ao salvar produto: ' + errorMsg, 'error');
            return false;
        }
    },
    
    // Excluir produto
    deleteProduto: async (id) => {
        try {
            await ProdutosAPI.delete(id);
            return true;
        } catch (error) {
            console.error('Erro ao excluir produto:', error);
            mostrarNotificacao('Erro ao excluir produto: ' + error.message, 'error');
            return false;
        }
    },
    
    // Obter próximo ID (não necessário com API, mas mantido para compatibilidade)
    getNextProdutoId: () => {
        return null; // O backend gera automaticamente
    },
    
    // Obter todas as vendas
    getVendas: async () => {
        try {
            return await VendasAPI.getAll();
        } catch (error) {
            console.error('Erro ao obter vendas:', error);
            mostrarNotificacao('Erro ao carregar vendas. Verifique se o servidor está rodando.', 'error');
            return [];
        }
    },
    
    // Salvar venda (criar ou atualizar)
    saveVenda: async (venda) => {
        try {
            console.log('Salvando venda:', venda);
            if (venda.id) {
                const result = await VendasAPI.update(venda.id, venda);
                console.log('Venda atualizada:', result);
                return true;
            } else {
                const result = await VendasAPI.create(venda);
                console.log('Venda criada:', result);
                venda.id = result.id;
                return true;
            }
        } catch (error) {
            console.error('Erro ao salvar venda:', error);
            
            // Verificar se é erro de estoque do backend
            let errorMsg = error.message || 'Erro desconhecido';
            
            // Tentar extrair mensagem de erro do response se for erro HTTP
            if (error.response) {
                try {
                    const errorData = await error.response.json();
                    if (errorData.error) {
                        errorMsg = errorData.error;
                    }
                } catch (e) {
                    // Se não conseguir parsear JSON, usar mensagem padrão
                }
            }
            
            // Re-lançar erro com mensagem melhorada para tratamento no app.js
            const enhancedError = new Error(errorMsg);
            enhancedError.originalError = error;
            throw enhancedError;
        }
    },
    
    // Excluir venda
    deleteVenda: async (id) => {
        try {
            await VendasAPI.delete(id);
            return true;
        } catch (error) {
            console.error('Erro ao excluir venda:', error);
            mostrarNotificacao('Erro ao excluir venda: ' + error.message, 'error');
            return false;
        }
    },
    
    // Obter próximo ID (não necessário com API, mas mantido para compatibilidade)
    getNextVendaId: () => {
        return null; // O backend gera automaticamente
    },
    
    // Verificar estoque disponível
    verificarEstoque: async (produto, quantidade, vendaIdExcluir = null) => {
        try {
            return await EstoqueAPI.verificar(produto, quantidade, vendaIdExcluir);
        } catch (error) {
            console.error('Erro ao verificar estoque:', error);
            return {
                disponivel: 0,
                suficiente: false,
                totalEntrado: 0,
                totalVendido: 0
            };
        }
    }
};
