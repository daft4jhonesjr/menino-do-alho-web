// ============================================
// CONSTANTES GLOBAIS
// ============================================
const ESTOQUE_BAIXO_LIMITE = 5; // Limite para considerar estoque baixo

// ============================================
// FORMATAÇÃO DE MOEDA
// ============================================

/**
 * Extrai apenas os números de um valor formatado como moeda
 * @param {string} valorFormatado - Valor formatado (ex: "R$ 1.234,56")
 * @returns {number} - Valor numérico (ex: 1234.56)
 */
function extrairValorNumerico(valorFormatado) {
    if (!valorFormatado) return 0;
    // Remove tudo exceto números, vírgula e ponto
    const apenasNumeros = valorFormatado.replace(/[^\d,.-]/g, '');
    // Substitui vírgula por ponto para conversão
    const valorLimpo = apenasNumeros.replace(/\./g, '').replace(',', '.');
    const numero = parseFloat(valorLimpo) || 0;
    return numero;
}

/**
 * Formata um valor numérico para o padrão brasileiro de moeda
 * @param {string|number} valor - Valor a ser formatado
 * @returns {string} - Valor formatado (ex: "R$ 1.234,56")
 */
function formatarMoeda(valor) {
    if (!valor || valor === '' || valor === '0') {
        return '';
    }
    
    // Se já estiver formatado, extrair o número primeiro
    let valorNumerico = typeof valor === 'string' ? extrairValorNumerico(valor) : valor;
    
    if (isNaN(valorNumerico) || valorNumerico === 0) {
        return '';
    }
    
    // Formatar para padrão brasileiro
    return valorNumerico.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

/**
 * Event handler para formatação automática de moeda em tempo real
 * @param {Event} event - Evento de input
 */
function formatarMoedaInput(event) {
    const input = event.target;
    let valor = input.value;
    
    // Se o campo estiver vazio, limpar
    if (!valor || valor.trim() === '') {
        input.value = '';
        return;
    }
    
    // Obter posição do cursor antes da formatação
    const cursorPosition = input.selectionStart;
    const valorAntes = input.value;
    
    // Extrair apenas números digitados
    const apenasNumeros = valor.replace(/\D/g, '');
    
    // Se não houver números, limpar campo
    if (apenasNumeros === '') {
        input.value = '';
        return;
    }
    
    // Converter para número (dividir por 100 para tratar centavos)
    // Isso permite que o usuário digite "170" e veja "R$ 1,70" ou "1700" e veja "R$ 17,00"
    const valorNumerico = parseFloat(apenasNumeros) / 100;
    
    // Formatar
    const valorFormatado = formatarMoeda(valorNumerico);
    input.value = valorFormatado;
    
    // Ajustar posição do cursor para o final do valor formatado
    // Isso evita problemas com a posição do cursor durante a digitação
    setTimeout(() => {
        input.setSelectionRange(valorFormatado.length, valorFormatado.length);
    }, 0);
}

// ============================================
// NAVEGAÇÃO
// ============================================
// NOTA: O objeto Storage é definido em api.js e usa a API do backend
// ============================================

// Tornar a função global explicitamente para garantir acesso
// Definir antes de qualquer outra coisa para garantir disponibilidade
(function() {
    'use strict';
    
    // Tornar a função global explicitamente para garantir acesso
    window.showSection = function(sectionId, event) {
    console.log('showSection chamada com:', sectionId, event);
    
    try {
        // Esconder todas as seções
        const sections = document.querySelectorAll('.section-content');
        sections.forEach(section => {
            section.classList.add('hidden');
        });
        
        // Mostrar seção selecionada
        const targetSection = document.getElementById(sectionId);
        if (!targetSection) {
            console.error('Seção não encontrada:', sectionId);
            return;
        }
        targetSection.classList.remove('hidden');
        
        // Atualizar botões de navegação
        const navButtons = document.querySelectorAll('.nav-btn');
        navButtons.forEach(btn => {
            btn.classList.remove('text-white');
            btn.style.backgroundColor = '';
            btn.classList.add('bg-gray-200', 'text-gray-700');
        });
        
        // Atualizar botão ativo
        let activeButton = null;
        if (event && event.target) {
            activeButton = event.target;
        } else {
            // Encontrar o botão correspondente pela ordem
            const buttons = Array.from(document.querySelectorAll('.nav-btn'));
            const sectionsOrder = ['clientes', 'produtos', 'vendas', 'dashboard'];
            const sectionIndex = sectionsOrder.indexOf(sectionId);
            if (sectionIndex >= 0 && buttons[sectionIndex]) {
                activeButton = buttons[sectionIndex];
            }
        }
        
        if (activeButton) {
            activeButton.classList.remove('bg-gray-200', 'text-gray-700');
            activeButton.classList.add('text-white');
            activeButton.style.backgroundColor = '#2e7d32';
        }
        
        // Carregar dados específicos da seção (usar await se possível, mas não bloquear)
        if (sectionId === 'clientes') {
            carregarClientes().catch(err => {
                console.error('Erro ao carregar clientes:', err);
                mostrarNotificacao('Erro ao carregar clientes', 'error');
            });
        } else if (sectionId === 'produtos') {
            carregarProdutos().catch(err => {
                console.error('Erro ao carregar produtos:', err);
                mostrarNotificacao('Erro ao carregar produtos', 'error');
            });
            // Atualizar composição do produto (função síncrona)
            try {
                if (typeof atualizarComposicaoProduto === 'function') {
                    atualizarComposicaoProduto();
                }
            } catch (err) {
                console.error('Erro ao atualizar composição:', err);
            }
        } else if (sectionId === 'vendas') {
            carregarVendas().catch(err => {
                console.error('Erro ao carregar vendas:', err);
                mostrarNotificacao('Erro ao carregar vendas', 'error');
            });
            atualizarSelectsVenda().catch(err => {
                console.error('Erro ao atualizar selects:', err);
                mostrarNotificacao('Erro ao atualizar lista de produtos/clientes', 'error');
            });
        } else if (sectionId === 'dashboard') {
            atualizarDashboard().catch(err => {
                console.error('Erro ao atualizar dashboard:', err);
                mostrarNotificacao('Erro ao atualizar dashboard', 'error');
            });
        }
        
        console.log('✅ Seção', sectionId, 'mostrada com sucesso');
    } catch (error) {
        console.error('❌ Erro em showSection:', error);
        alert('Erro ao navegar: ' + error.message);
    }
    };
    
    // Também definir como função normal para compatibilidade
    function showSection(sectionId, event) {
        return window.showSection(sectionId, event);
    }
})();

// ============================================
// MÓDULO DE CLIENTES
// ============================================

let clienteIdCounter = 1;

let clientesFiltrados = [];
let paginaAtualClientes = 1;
const itensPorPagina = 10;

async function carregarClientes(filtro = '') {
    const todosClientes = await Storage.getClientes();
    
    if (todosClientes.length > 0) {
        clienteIdCounter = Math.max(...todosClientes.map(c => c.id)) + 1;
    }
    
    // Filtrar clientes se houver filtro
    if (filtro && filtro.trim()) {
        const termo = filtro.toLowerCase().trim();
        clientesFiltrados = todosClientes.filter(c => {
            const nome = (c.nome || '').toLowerCase();
            const cnpj = (c.cnpj || '').toLowerCase();
            const cidade = (c.cidade || '').toLowerCase();
            return nome.includes(termo) || cnpj.includes(termo) || cidade.includes(termo);
        });
    } else {
        clientesFiltrados = todosClientes;
    }
    
    paginaAtualClientes = 1;
    renderizarClientes();
}

function renderizarClientes() {
    const tabela = document.getElementById('tabelaClientes');
    tabela.innerHTML = '';
    
    if (clientesFiltrados.length === 0) {
        tabela.innerHTML = '<tr><td colspan="5" class="px-4 py-2 text-center text-gray-500">Nenhum cliente encontrado</td></tr>';
        document.getElementById('paginacaoClientes').innerHTML = '';
        atualizarBotaoExcluirClientes();
        return;
    }
    
    const totalPaginas = Math.ceil(clientesFiltrados.length / itensPorPagina);
    const inicio = (paginaAtualClientes - 1) * itensPorPagina;
    const fim = inicio + itensPorPagina;
    const clientesPagina = clientesFiltrados.slice(inicio, fim);
    
    const isViewer = (window.userRole || '').toLowerCase() === 'viewer';
    const selectAll = document.getElementById('clientesSelectAll');
    if (selectAll) {
        selectAll.classList.toggle('hidden', isViewer);
        selectAll.checked = false;
        selectAll.indeterminate = false;
    }
    
    clientesPagina.forEach((cliente, index) => {
        const nomeSeguro = JSON.stringify(cliente.nome || '');
        const nomeAttr = String(cliente.nome || '')
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
        const acoes = isViewer ? '<span class="text-gray-400 text-sm">—</span>' : `
            <button onclick="editarCliente(${cliente.id})" class="btn-icon text-green-600 hover:text-green-800 mr-2 transition-all duration-300" title="Editar cliente">
                <i class="fas fa-edit"></i> Editar
            </button>
            <button onclick="excluirCliente(${cliente.id}, ${nomeSeguro})" class="btn-icon text-red-600 hover:text-red-800 transition-all duration-300" title="Excluir cliente">
                <i class="fas fa-trash"></i> Excluir
            </button>
        `;
        const row = document.createElement('tr');
        row.className = `${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'} hover:bg-gray-100`;
        const checkboxClasse = isViewer ? 'hidden' : '';
        const checkboxDisabled = isViewer ? 'disabled' : '';
        row.innerHTML = `
            <td class="px-4 py-2 whitespace-nowrap text-sm text-gray-900">
                <input type="checkbox" class="client-checkbox ${checkboxClasse}" value="${cliente.id}" data-nome="${nomeAttr}" ${checkboxDisabled}>
            </td>
            <td class="px-4 py-2 whitespace-nowrap text-sm">
                <button onclick="abrirHistoricoCliente(${cliente.id})" class="text-green-600 hover:text-green-800 font-bold hover:underline cursor-pointer" title="Ver histórico completo">
                    ${cliente.nome || ''}
                </button>
            </td>
            <td class="px-4 py-2 whitespace-nowrap text-xs text-gray-600">${cliente.cnpj || ''}</td>
            <td class="px-4 py-2 whitespace-nowrap text-sm text-gray-900">${cliente.cidade || ''}</td>
            <td class="px-4 py-2 whitespace-nowrap text-sm font-medium">${acoes}</td>
        `;
        tabela.appendChild(row);
    });

    inicializarCheckboxesClientes();
    renderizarPaginacaoClientes(totalPaginas);
}

function renderizarPaginacaoClientes(totalPaginas) {
    const container = document.getElementById('paginacaoClientes');
    if (!container) return;
    
    if (totalPaginas <= 1) {
        container.innerHTML = '';
        return;
    }
    
    const anterior = paginaAtualClientes > 1 ? `
        <button type="button" onclick="irParaPaginaClientes(${paginaAtualClientes - 1})" class="px-3 py-1 border border-gray-300 rounded-md bg-white text-gray-700 hover:bg-gray-100 transition-all duration-300">
            <i class="fas fa-chevron-left"></i> Anterior
        </button>
    ` : `
        <button type="button" disabled class="px-3 py-1 border border-gray-200 rounded-md bg-gray-100 text-gray-400 cursor-not-allowed">
            <i class="fas fa-chevron-left"></i> Anterior
        </button>
    `;
    
    const proximo = paginaAtualClientes < totalPaginas ? `
        <button type="button" onclick="irParaPaginaClientes(${paginaAtualClientes + 1})" class="px-3 py-1 border border-gray-300 rounded-md bg-white text-gray-700 hover:bg-gray-100 transition-all duration-300">
            Próximo <i class="fas fa-chevron-right"></i>
        </button>
    ` : `
        <button type="button" disabled class="px-3 py-1 border border-gray-200 rounded-md bg-gray-100 text-gray-400 cursor-not-allowed">
            Próximo <i class="fas fa-chevron-right"></i>
        </button>
    `;
    
    container.innerHTML = `
        ${anterior}
        <span class="px-4 py-1 text-sm font-medium text-gray-700">Página ${paginaAtualClientes} de ${totalPaginas}</span>
        ${proximo}
    `;
}

function irParaPaginaClientes(pagina) {
    const totalPaginas = Math.ceil(clientesFiltrados.length / itensPorPagina);
    if (pagina < 1 || pagina > totalPaginas) return;
    paginaAtualClientes = pagina;
    renderizarClientes();
}

function inicializarCheckboxesClientes() {
    const selectAll = document.getElementById('clientesSelectAll');
    const checkboxes = Array.from(document.querySelectorAll('.client-checkbox'));

    if (selectAll) {
        selectAll.checked = checkboxes.length > 0 && checkboxes.every(cb => cb.checked);
    }

    checkboxes.forEach(cb => {
        cb.addEventListener('change', atualizarBotaoExcluirClientes);
    });

    atualizarBotaoExcluirClientes();
}

function atualizarBotaoExcluirClientes() {
    const btn = document.getElementById('btnExcluirClientesSelecionados');
    const selectAll = document.getElementById('clientesSelectAll');
    const checkboxes = Array.from(document.querySelectorAll('.client-checkbox'));
    const anyChecked = checkboxes.some(cb => cb.checked);

    if (btn) {
        btn.hidden = !anyChecked;
    }
    if (selectAll) {
        selectAll.checked = checkboxes.length > 0 && checkboxes.every(cb => cb.checked);
        selectAll.indeterminate = !selectAll.checked && anyChecked;
    }
}

async function excluirClientesSelecionados() {
    const checkboxes = document.querySelectorAll('.client-checkbox:checked');
    const ids = Array.from(checkboxes).map(cb => cb.value);
    console.log('IDs para excluir:', ids);
    if (ids.length === 0) return;

    const nomes = Array.from(checkboxes).map(cb => cb.dataset.nome || 'Sem nome');
    const limiteNome = 40;
    const nomesFormatados = nomes.map(nome => {
        const n = String(nome || '').trim();
        if (n.length <= limiteNome) return n || 'Sem nome';
        return `${n.slice(0, limiteNome).trim()}...`;
    });
    const lista = nomesFormatados.length ? `- ${nomesFormatados.join('\n- ')}` : '';
    const mensagem = `Tem certeza que deseja excluir os seguintes clientes?\n${lista}\nEssa ação não pode ser desfeita.`;
    if (!confirm(mensagem)) { return; }

    const btn = document.getElementById('btnExcluirClientesSelecionados');
    const textoOriginal = btn ? btn.textContent : '';
    if (btn) {
        btn.textContent = 'Excluindo...';
        btn.disabled = true;
    }

    try {
        const ok = await Storage.deleteClientesEmMassa(ids);
        if (ok) {
            await carregarClientes();
            if (btn) btn.hidden = true;
            mostrarNotificacao('Clientes excluídos com sucesso!', 'success');
        }
    } catch (error) {
        mostrarNotificacao(error.message || 'Erro ao excluir clientes.', 'error');
    } finally {
        if (btn) {
            btn.textContent = textoOriginal || 'Excluir Selecionados';
            btn.disabled = false;
        }
    }
}

async function salvarCliente(e) {
    e.preventDefault();
    console.log('Função salvarCliente chamada');
    
    try {
        const id = document.getElementById('clienteId').value;
        const cliente = {
            nome: document.getElementById('clienteNome').value,
            razaoSocial: document.getElementById('clienteRazaoSocial').value,
            cnpj: document.getElementById('clienteCNPJ').value,
            cidade: document.getElementById('clienteCidade').value
        };
        
        console.log('Dados do cliente coletados:', cliente);
        
        if (id) {
            cliente.id = parseInt(id);
        }
        
        const resultado = await Storage.saveCliente(cliente);
        console.log('Resultado do save:', resultado);
        
        if (resultado) {
            await carregarClientes();
            limparFormCliente();
            mostrarNotificacao('Cliente salvo com sucesso!', 'success');
        }
    } catch (error) {
        console.error('Erro em salvarCliente:', error);
        mostrarNotificacao('Erro ao salvar cliente: ' + error.message, 'error');
    }
}

async function editarCliente(id) {
    const clientes = await Storage.getClientes();
    const cliente = clientes.find(c => c.id === id);
    
    if (cliente) {
        document.getElementById('clienteId').value = cliente.id;
        document.getElementById('clienteNome').value = cliente.nome;
        document.getElementById('clienteRazaoSocial').value = cliente.razaoSocial;
        document.getElementById('clienteCNPJ').value = cliente.cnpj;
        document.getElementById('clienteCidade').value = cliente.cidade;
        
        // Scroll para o formulário
        document.getElementById('formCliente').scrollIntoView({ behavior: 'smooth' });
    }
}

async function excluirCliente(id, nome = '') {
    if (confirm(`Tem certeza que deseja excluir o cliente ${nome}?`)) {
        if (await Storage.deleteCliente(id)) {
            await carregarClientes();
            mostrarNotificacao('Cliente excluído com sucesso!', 'success');
        }
    }
}

function limparFormCliente() {
    document.getElementById('formCliente').reset();
    document.getElementById('clienteId').value = '';
}

// Máscara CNPJ
function aplicarMascaraCNPJ(input) {
    let value = input.value.replace(/\D/g, '');
    
    if (value.length <= 14) {
        value = value.replace(/^(\d{2})(\d)/, '$1.$2');
        value = value.replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3');
        value = value.replace(/\.(\d{3})(\d)/, '.$1/$2');
        value = value.replace(/(\d{4})(\d)/, '$1-$2');
    }
    
    input.value = value;
}

// Função para formatar CNPJ (aplicar máscara em string)
function formatarCNPJ(cnpj) {
    // Remove tudo que não é dígito
    const numeros = cnpj.replace(/\D/g, '');
    
    // Aplica máscara se tiver 14 dígitos
    if (numeros.length === 14) {
        return numeros.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
    }
    
    // Retorna original se não tiver 14 dígitos
    return cnpj;
}

// ============================================
// MÓDULO DE IMPORTAÇÃO DE CLIENTES (upload CSV/Excel)
// ============================================

function setupImportarArquivo() {
    const form = document.getElementById('formImportarClientes');
    const input = document.getElementById('inputImportarArquivo');
    if (!form || !input) return;
    form.addEventListener('submit', async function (e) {
        e.preventDefault();
        const file = input.files && input.files[0];
        if (!file) {
            mostrarNotificacao('❌ Selecione um arquivo .csv ou .xlsx antes de importar.', 'error');
            return;
        }
        const fd = new FormData(form);
        try {
            mostrarNotificacao('⏳ Importando...', 'info');
            const r = await fetch('/api/clientes/importar', {
                method: 'POST',
                credentials: 'same-origin',
                body: fd
            });
            if (r.status === 401) {
                window.location.href = '/login';
                return;
            }
            const data = await r.json().catch(() => ({}));
            if (!r.ok) {
                mostrarNotificacao('❌ Erro: ' + (data.error || r.statusText), 'error');
                return;
            }
            let msg = `✅ ${data.criados || 0} criado(s), ${data.atualizados || 0} atualizado(s).`;
            if (data.erros && data.erros.length) msg += ` ${data.erros.length} linha(s) com erro.`;
            mostrarNotificacao(msg, 'success');
            form.reset();
            await carregarClientes();
        } catch (e) {
            console.error('Erro ao importar:', e);
            mostrarNotificacao('❌ Erro ao importar: ' + (e.message || 'Falha na requisição.'), 'error');
        }
    });
}

function setupImportarProdutos() {
    const form = document.getElementById('formImportarProdutos');
    const input = document.getElementById('inputImportarProdutos');
    if (!form || !input) return;
    form.addEventListener('submit', async function (e) {
        e.preventDefault();
        const file = input.files && input.files[0];
        if (!file) {
            mostrarNotificacao('❌ Selecione um arquivo .csv antes de importar.', 'error');
            return;
        }
        const fd = new FormData(form);
        try {
            mostrarNotificacao('⏳ Importando produtos...', 'info');
            const r = await fetch('/api/produtos/importar', {
                method: 'POST',
                credentials: 'same-origin',
                body: fd
            });
            if (r.status === 401) {
                window.location.href = '/login';
                return;
            }
            const data = await r.json().catch(() => ({}));
            if (!r.ok) {
                mostrarNotificacao('❌ Erro: ' + (data.error || r.statusText), 'error');
                return;
            }
            let msg = `✅ ${data.criados || 0} produto(s) importado(s) com sucesso.`;
            if (data.erros && data.erros.length) msg += ` ${data.erros.length} linha(s) com erro.`;
            mostrarNotificacao(msg, 'success');
            form.reset();
            await carregarProdutos();
        } catch (e) {
            console.error('Erro ao importar produtos:', e);
            mostrarNotificacao('❌ Erro ao importar: ' + (e.message || 'Falha na requisição.'), 'error');
        }
    });
}

// Variáveis globais para importação de vendas
let arquivoVendasSelecionado = null;
let dadosPreviewVendas = null;

/**
 * Valida se o arquivo CSV contém todas as colunas obrigatórias
 * @param {File} file - Arquivo CSV
 * @returns {Promise<{valido: boolean, colunasFaltando: string[], headers: string[]}>}
 */
async function validarColunasCSV(file) {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const text = e.target.result;
                const linhas = text.split('\n').filter(l => l.trim());
                if (linhas.length === 0) {
                    resolve({ valido: false, colunasFaltando: ['Arquivo vazio'], headers: [] });
                    return;
                }
                
                // Ler primeira linha (cabeçalho)
                const primeiraLinha = linhas[0];
                const separador = primeiraLinha.includes(';') ? ';' : ',';
                const headers = primeiraLinha.split(separador).map(h => h.trim().toUpperCase().replace(/"/g, ''));
                
                // Colunas obrigatórias (case-insensitive)
                const colunasObrigatorias = [
                    'CLIENTE', 'NF', 'PRODUTO', 'PREÇO VENDA', 'PRECO VENDA', 'PREÇO_VENDA', 'PRECO_VENDA',
                    'QUANTIDADE', 'TOTAL_VENDAS', 'TOTAL', 'TOTAL VENDA', 'TOTAL_VENDA',
                    'DATA', 'DATA VENDA', 'DATA_VENDA',
                    'EMPRESA FATURADORA', 'EMPRESA_FATURADORA', 'EMPRESA', 'FATURADORA',
                    'PREÇO CUSTO', 'PRECO CUSTO', 'PREÇO_CUSTO', 'PRECO_CUSTO', 'CUSTO'
                ];
                
                // Normalizar colunas obrigatórias para comparação
                const colunasObrigatoriasNormalizadas = [
                    'CLIENTE', 'NF', 'PRODUTO', 'PRECO VENDA', 'QUANTIDADE', 'TOTAL', 'DATA', 'EMPRESA FATURADORA', 'PRECO CUSTO'
                ];
                
                // Verificar quais colunas obrigatórias estão presentes
                const colunasFaltando = [];
                const colunasEncontradas = {};
                
                // Mapear aliases para nomes normalizados
                const mapeamentoAliases = {
                    'CLIENTE': ['CLIENTE', 'NOME CLIENTE', 'NOME_CLIENTE'],
                    'NF': ['NF', 'NOTA FISCAL', 'NOTA_FISCAL', 'NUMERO_NF'],
                    'PRODUTO': ['PRODUTO', 'NOME PRODUTO', 'NOME_PRODUTO'],
                    'PRECO VENDA': ['PRECO VENDA', 'PREÇO VENDA', 'PRECO_VENDA', 'PREÇO_VENDA', 'PRECO', 'PREÇO', 'VALOR VENDA'],
                    'QUANTIDADE': ['QUANTIDADE', 'QTD'],
                    'TOTAL': ['TOTAL', 'TOTAL_VENDAS', 'TOTAL VENDA', 'TOTAL_VENDA', 'VALOR TOTAL'],
                    'DATA': ['DATA', 'DATA VENDA', 'DATA_VENDA', 'DATA DE VENDA'],
                    'EMPRESA FATURADORA': ['EMPRESA FATURADORA', 'EMPRESA_FATURADORA', 'EMPRESA', 'FATURADORA'],
                    'PRECO CUSTO': ['PRECO CUSTO', 'PREÇO CUSTO', 'PRECO_CUSTO', 'PREÇO_CUSTO', 'CUSTO']
                };
                
                // Verificar cada coluna obrigatória
                for (const [colunaNormalizada, aliases] of Object.entries(mapeamentoAliases)) {
                    let encontrada = false;
                    for (const alias of aliases) {
                        if (headers.some(h => h === alias || h.includes(alias) || alias.includes(h))) {
                            encontrada = true;
                            colunasEncontradas[colunaNormalizada] = true;
                            break;
                        }
                    }
                    if (!encontrada) {
                        colunasFaltando.push(colunaNormalizada);
                    }
                }
                
                resolve({
                    valido: colunasFaltando.length === 0,
                    colunasFaltando,
                    headers: headers
                });
            } catch (error) {
                console.error('Erro ao validar CSV:', error);
                resolve({ valido: false, colunasFaltando: ['Erro ao ler arquivo: ' + error.message], headers: [] });
            }
        };
        reader.onerror = () => {
            resolve({ valido: false, colunasFaltando: ['Erro ao ler arquivo'], headers: [] });
        };
        reader.readAsText(file, 'UTF-8');
    });
}

/**
 * Parse CSV simples (lê apenas as primeiras linhas para preview)
 * @param {string} text - Texto do CSV
 * @param {number} maxRows - Número máximo de linhas para preview (padrão: 5)
 * @returns {{headers: string[], rows: string[][]}}
 */
function parseCSVPreview(text, maxRows = 5) {
    const linhas = text.split('\n').filter(l => l.trim());
    if (linhas.length === 0) return { headers: [], rows: [] };
    
    const primeiraLinha = linhas[0];
    const separador = primeiraLinha.includes(';') ? ';' : ',';
    
    // Parse simples (não trata aspas complexas, mas funciona para a maioria dos casos)
    const parseLinha = (linha) => {
        const resultado = [];
        let campoAtual = '';
        let dentroAspas = false;
        
        for (let i = 0; i < linha.length; i++) {
            const char = linha[i];
            if (char === '"') {
                dentroAspas = !dentroAspas;
            } else if (char === separador && !dentroAspas) {
                resultado.push(campoAtual.trim());
                campoAtual = '';
            } else {
                campoAtual += char;
            }
        }
        resultado.push(campoAtual.trim());
        return resultado;
    };
    
    const headers = parseLinha(primeiraLinha);
    const rows = linhas.slice(1, maxRows + 1).map(parseLinha);
    
    return { headers, rows, totalLinhas: linhas.length - 1 };
}

/**
 * Mostra o modal de preview com os dados do CSV
 * @param {File} file - Arquivo selecionado
 * @param {string} csvText - Texto do CSV
 */
function mostrarPreviewVendas(file, csvText) {
    const { headers, rows, totalLinhas } = parseCSVPreview(csvText, 5);
    
    // Armazenar dados para envio posterior
    arquivoVendasSelecionado = file;
    dadosPreviewVendas = csvText;
    
    // Atualizar informações do modal
    document.getElementById('previewNomeArquivo').textContent = file.name;
    document.getElementById('previewTotalLinhasNum').textContent = totalLinhas;
    
    // Preencher cabeçalho da tabela
    const thead = document.getElementById('previewHeaderVendas');
    thead.innerHTML = '<tr>' + headers.map(h => `<th class="px-3 py-2 border border-gray-300 bg-gray-100 font-semibold text-left">${h}</th>`).join('') + '</tr>';
    
    // Preencher corpo da tabela
    const tbody = document.getElementById('previewBodyVendas');
    if (rows.length === 0) {
        tbody.innerHTML = '<tr><td colspan="' + headers.length + '" class="px-3 py-2 border border-gray-300 text-center text-gray-500">Nenhuma linha de dados encontrada</td></tr>';
    } else {
        tbody.innerHTML = rows.map(row => {
            // Garantir que a linha tenha o mesmo número de colunas do cabeçalho
            while (row.length < headers.length) row.push('');
            return '<tr>' + row.slice(0, headers.length).map(cell => 
                `<td class="px-3 py-2 border border-gray-300">${cell || ''}</td>`
            ).join('') + '</tr>';
        }).join('');
    }
    
    // Mostrar modal
    document.getElementById('modalPreviewImportacaoVendas').classList.remove('hidden');
    
    // Resetar progresso
    document.getElementById('previewProgressoVendas').classList.add('hidden');
    document.getElementById('btnConfirmarImportacaoVendas').disabled = false;
    document.getElementById('btnConfirmarImportacaoVendas').innerHTML = '<i class="fas fa-check"></i> Confirmar e Enviar para o Servidor';
}

/**
 * Fecha o modal de preview
 */
function fecharModalPreviewVendas() {
    document.getElementById('modalPreviewImportacaoVendas').classList.add('hidden');
    arquivoVendasSelecionado = null;
    dadosPreviewVendas = null;
    const input = document.getElementById('inputImportarVendas');
    if (input) input.value = '';
}

/**
 * Confirma e envia a importação para o servidor com feedback de progresso
 */
function confirmarImportacaoVendas() {
    if (!arquivoVendasSelecionado) {
        mostrarNotificacao('❌ Nenhum arquivo selecionado', 'error');
        return;
    }
    
    const btn = document.getElementById('btnConfirmarImportacaoVendas');
    const progressoDiv = document.getElementById('previewProgressoVendas');
    const barraProgresso = document.getElementById('previewBarraProgresso');
    const textoProgresso = document.getElementById('previewTextoProgresso');
    
    // Desabilitar botão e mostrar progresso
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Importando...';
    progressoDiv.classList.remove('hidden');
    barraProgresso.style.width = '0%';
    textoProgresso.textContent = '⏳ Importando... (0%)';
    
    // Criar FormData
    const formData = new FormData();
    formData.append('file', arquivoVendasSelecionado);
    
    // Usar XMLHttpRequest para ter controle de progresso
    const xhr = new XMLHttpRequest();
    
    // Simular progresso (já que o servidor não envia eventos de progresso real)
    let progressoSimulado = 0;
    const intervaloProgresso = setInterval(() => {
        if (progressoSimulado < 90) {
            progressoSimulado += 10;
            barraProgresso.style.width = progressoSimulado + '%';
            textoProgresso.textContent = `⏳ Importando... (${progressoSimulado}%)`;
        }
    }, 200);
    
    xhr.onload = async function() {
        clearInterval(intervaloProgresso);
        barraProgresso.style.width = '100%';
        textoProgresso.textContent = '✅ Concluído!';
        
        if (xhr.status === 401) {
            window.location.href = '/login';
            return;
        }
        
        try {
            const data = JSON.parse(xhr.responseText);
            
            if (xhr.status >= 200 && xhr.status < 300) {
                let msg = `✅ ${data.criados || data.itens_criados || 0} venda(s) importada(s) com sucesso.`;
                if (data.pedidos_criados) {
                    msg += ` ${data.pedidos_criados} pedido(s) criado(s).`;
                }
                if (data.erros && data.erros.length) {
                    msg += ` ${data.erros.length} linha(s) ignorada(s) por erro.`;
                    console.warn('Erros na importação:', data.erros);
                }
                if (data.avisos && data.avisos.length) {
                    msg += ` ${data.avisos.length} aviso(s).`;
                    console.warn('Avisos na importação:', data.avisos);
                }
                
                mostrarNotificacao(msg, 'success');
                
                // Fechar modal após 1 segundo
                setTimeout(() => {
                    fecharModalPreviewVendas();
                    carregarVendas();
                    carregarProdutos();
                    atualizarDashboard();
                }, 1000);
            } else {
                throw new Error(data.error || xhr.statusText);
            }
        } catch (error) {
            console.error('Erro ao processar resposta:', error);
            mostrarNotificacao('❌ Erro: ' + (error.message || xhr.statusText), 'error');
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-check"></i> Confirmar e Enviar para o Servidor';
            progressoDiv.classList.add('hidden');
        }
    };
    
    xhr.onerror = function() {
        clearInterval(intervaloProgresso);
        mostrarNotificacao('❌ Erro de conexão ao importar vendas', 'error');
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-check"></i> Confirmar e Enviar para o Servidor';
        progressoDiv.classList.add('hidden');
    };
    
    xhr.open('POST', '/api/vendas/importar');
    xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
    xhr.withCredentials = true;
    xhr.send(formData);
}

function setupImportarVendas() {
    const form = document.getElementById('formImportarVendas');
    const input = document.getElementById('inputImportarVendas');
    if (!form || !input) return;
    
    input.addEventListener('change', async function (e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        
        // Validar extensão
        if (!file.name.toLowerCase().endsWith('.csv')) {
            mostrarNotificacao('❌ Formato inválido. Selecione um arquivo CSV.', 'error');
            input.value = '';
            return;
        }
        
        // Validar colunas obrigatórias ANTES de mostrar preview
        try {
            const validacao = await validarColunasCSV(file);
            
            if (!validacao.valido) {
                const colunasFaltandoStr = validacao.colunasFaltando.join(', ');
                const mensagemErro = `❌ Colunas obrigatórias faltando no CSV:\n\n${colunasFaltandoStr}\n\nColunas encontradas: ${validacao.headers.join(', ')}`;
                
                // Mostrar erro de validação
                alert(mensagemErro);
                mostrarNotificacao('❌ Arquivo CSV inválido. Verifique as colunas obrigatórias.', 'error');
                
                input.value = '';
                return;
            }
            
            // Se validação passou, ler arquivo e mostrar preview
            const reader = new FileReader();
            reader.onload = (e) => {
                mostrarPreviewVendas(file, e.target.result);
            };
            reader.onerror = () => {
                mostrarNotificacao('❌ Erro ao ler arquivo CSV', 'error');
                input.value = '';
            };
            reader.readAsText(file, 'UTF-8');
            
        } catch (error) {
            console.error('Erro ao validar CSV:', error);
            mostrarNotificacao('❌ Erro ao validar arquivo: ' + error.message, 'error');
            input.value = '';
        }
    });
}

// ============================================
// MÓDULO DE PRODUTOS
// ============================================

let produtoIdCounter = 1;

/**
 * Adapta o formulário baseado no tipo de produto selecionado
 * @param {boolean} limparCampos - Se true, limpa campos de preço e quantidade (padrão: true)
 */
function adaptarFormularioPorTipo(limparCampos = true) {
    const tipo = document.getElementById('produtoTipo').value;
    const campoTamanho = document.getElementById('produtoTamanho');
    const campoMarca = document.getElementById('produtoMarca');
    const campoCaminhoneiro = document.getElementById('produtoCaminhoneiro');
    const campoNacionalidade = document.getElementById('produtoNacionalidade');
    const campoPrecoCusto = document.getElementById('produtoPrecoCusto');
    const campoQuantidade = document.getElementById('produtoQuantidade');
    const campoDataChegada = document.getElementById('produtoDataChegada');
    const produtoId = document.getElementById('produtoId').value;
    
    // Sempre atualizar data de chegada para hoje (padrão) apenas se não estiver editando
    if (!produtoId) {
        campoDataChegada.value = new Date().toISOString().split('T')[0];
    }
    
    // Limpar campos de preço e quantidade ao trocar o tipo (apenas se não estiver editando)
    if (limparCampos && !produtoId) {
        campoPrecoCusto.value = '';
        campoQuantidade.value = '';
        document.getElementById('produtoTotal').value = '';
    }
    
    // Salvar valores atuais antes de atualizar o dropdown
    const tamanhoAtual = campoTamanho.value;
    const campoFornecedor = document.getElementById('produtoFornecedor');
    
    if (tipo === 'SACOLA') {
        // Atualizar opções de Tamanho para P, M, G
        const divTamanho = document.getElementById('divTamanho');
        if (divTamanho) {
            divTamanho.style.display = '';
        }
        campoTamanho.innerHTML = `
            <option value="">Selecione...</option>
            <option value="P">P</option>
            <option value="M">M</option>
            <option value="G">G</option>
        `;
        campoTamanho.disabled = false;
        campoTamanho.required = true;
        
        // Restaurar valor selecionado se existir
        if (tamanhoAtual && ['P', 'M', 'G'].includes(tamanhoAtual)) {
            campoTamanho.value = tamanhoAtual;
        }
        
        // Para SACOLA: Nacionalidade sempre é NACIONAL e fica desabilitada
        campoNacionalidade.value = 'NACIONAL';
        campoNacionalidade.disabled = true;
        campoNacionalidade.style.backgroundColor = '#f3f4f6';
        campoNacionalidade.style.cursor = 'not-allowed';
        
        // Fornecedor habilitado para SACOLA
        campoFornecedor.disabled = false;
        campoFornecedor.style.backgroundColor = '';
        campoFornecedor.style.cursor = '';
        campoFornecedor.required = true;
        
        // Sugerir valores para SACOLA (apenas se campos estiverem vazios e não estiver editando)
        if (!produtoId) {
            if (!campoMarca.value || campoMarca.value.trim() === '') {
                campoMarca.value = 'SOPACK';
            }
            if (!campoCaminhoneiro.value || campoCaminhoneiro.value.trim() === '') {
                campoCaminhoneiro.value = 'ALEXANDRE';
            }
        }
    } else if (tipo === 'CAFE') {
        // Para CAFE: Tamanho não é usado - esconder campo e label
        const divTamanho = document.getElementById('divTamanho');
        if (divTamanho) {
            divTamanho.style.display = 'none';
        }
        campoTamanho.innerHTML = '<option value="">N/A</option>';
        campoTamanho.value = '';
        campoTamanho.required = false;
        
        // Para CAFE: Nacionalidade sempre é NACIONAL e fica desabilitada
        campoNacionalidade.value = 'NACIONAL';
        campoNacionalidade.disabled = true;
        campoNacionalidade.style.backgroundColor = '#f3f4f6';
        campoNacionalidade.style.cursor = 'not-allowed';
        
        // Para CAFE: Fornecedor sempre é SERVE BEM e fica bloqueado
        campoFornecedor.value = 'SERVE BEM';
        campoFornecedor.disabled = true;
        campoFornecedor.style.backgroundColor = '#f3f4f6';
        campoFornecedor.style.cursor = 'not-allowed';
        campoFornecedor.required = false;
        
        // Limpar sugestões de marca e caminhoneiro para CAFE
        if (!produtoId) {
            campoMarca.value = '';
            campoCaminhoneiro.value = '';
        }
    } else {
        // ALHO: Restaurar opções de Tamanho para 4-10
        const divTamanho = document.getElementById('divTamanho');
        if (divTamanho) {
            divTamanho.style.display = '';
        }
        campoTamanho.innerHTML = `
            <option value="">Selecione...</option>
            <option value="4">4</option>
            <option value="5">5</option>
            <option value="6">6</option>
            <option value="7">7</option>
            <option value="8">8</option>
            <option value="9">9</option>
            <option value="10">10</option>
        `;
        campoTamanho.disabled = false;
        campoTamanho.required = true;
        
        // Restaurar valor selecionado se existir
        if (tamanhoAtual && ['4', '5', '6', '7', '8', '9', '10'].includes(tamanhoAtual)) {
            campoTamanho.value = tamanhoAtual;
        }
        
        // Para ALHO: Nacionalidade é habilitada novamente
        campoNacionalidade.disabled = false;
        campoNacionalidade.style.backgroundColor = '';
        campoNacionalidade.style.cursor = '';
        
        // Fornecedor habilitado para ALHO
        campoFornecedor.disabled = false;
        campoFornecedor.style.backgroundColor = '';
        campoFornecedor.style.cursor = '';
        campoFornecedor.required = true;
    }
    
    // Atualizar nome do produto
    atualizarComposicaoProduto();
}

/**
 * Nome automático do produto: TIPO + NACIONALIDADE + MARCA + TAMANHO + ' (' + DATA_CHEGADA + ')'.
 * A data (DD/MM/YYYY) diferencia lotes iguais e evita mistura de estoque.
 * Ex.: ALHO ARGENTINO IMPORFOZ 8 (24/01/2026)
 */
function atualizarComposicaoProduto() {
    const tipo = document.getElementById('produtoTipo').value || 'ALHO';
    const nacionalidade = document.getElementById('produtoNacionalidade').value || '';
    const marca = document.getElementById('produtoMarca').value || '';
    const tamanho = document.getElementById('produtoTamanho').value || '';
    const dataChegadaRaw = document.getElementById('produtoDataChegada').value || '';
    
    let partesNome = [tipo, nacionalidade, marca];
    if (tipo !== 'CAFE' && tamanho) {
        partesNome.push(tamanho);
    }
    const base = partesNome.filter(p => p && p !== 'N/A').join(' ');
    
    let dataFormatada = '';
    if (dataChegadaRaw) {
        const [y, m, d] = dataChegadaRaw.split('-');
        if (d && m && y) dataFormatada = `${d}/${m}/${y}`;
    }
    const produtoNome = dataFormatada ? `${base} (${dataFormatada})` : base;
    document.getElementById('produtoNome').value = produtoNome;
    
    calcularTotalProduto();
}

function calcularTotalProduto() {
    // Extrair valor numérico do campo formatado
    const precoCusto = extrairValorNumerico(document.getElementById('produtoPrecoCusto').value);
    const quantidade = parseInt(document.getElementById('produtoQuantidade').value) || 0;
    const total = precoCusto * quantidade;
    
    document.getElementById('produtoTotal').value = total.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    });
}


let produtosFiltrados = [];
let paginaAtualProdutos = 1;
const itensPorPaginaProdutos = 20;

async function carregarProdutos() {
    const todosProdutos = await Storage.getProdutos();
    
    if (todosProdutos.length > 0) {
        produtoIdCounter = Math.max(...todosProdutos.map(p => p.id)) + 1;
    }
    
    produtosFiltrados = todosProdutos;
    paginaAtualProdutos = 1;
    await renderizarProdutos();
}

async function renderizarProdutos() {
    const tabela = document.getElementById('tabelaProdutos');
    tabela.innerHTML = '';
    
    if (produtosFiltrados.length === 0) {
        tabela.innerHTML = '<tr><td colspan="11" class="px-4 py-2 text-center text-gray-500">Nenhuma entrada de produto registrada</td></tr>';
        document.getElementById('paginacaoProdutos').innerHTML = '';
        atualizarBotaoExcluirProdutos();
        return;
    }
    
    const totalPaginas = Math.ceil(produtosFiltrados.length / itensPorPaginaProdutos);
    const inicio = (paginaAtualProdutos - 1) * itensPorPaginaProdutos;
    const fim = inicio + itensPorPaginaProdutos;
    const produtosPagina = produtosFiltrados.slice(inicio, fim);
    
    const vendas = await Storage.getVendas();
    
    // Calcular vendas por produto (agrupar por nome do produto)
    const vendasPorProduto = {};
    vendas.forEach(venda => {
        const nomeProduto = venda.produto;
        if (!vendasPorProduto[nomeProduto]) {
            vendasPorProduto[nomeProduto] = 0;
        }
        vendasPorProduto[nomeProduto] += venda.quantidade || 0;
    });
    
    // Calcular entradas por produto (agrupar por nome do produto)
    const entradasPorProduto = {};
    produtosFiltrados.forEach(produto => {
        const nomeProduto = produto.nome;
        if (!entradasPorProduto[nomeProduto]) {
            entradasPorProduto[nomeProduto] = 0;
        }
        entradasPorProduto[nomeProduto] += produto.quantidade || 0;
    });
    
    const isViewer = (window.userRole || '').toLowerCase() === 'viewer';
    const selectAll = document.getElementById('produtosSelectAll');
    if (selectAll) {
        selectAll.classList.toggle('hidden', isViewer);
        selectAll.checked = false;
        selectAll.indeterminate = false;
    }
    
    // Processar cada entrada de produto da página atual
    produtosPagina.forEach((produto, index) => {
        if (!produto.precoCusto && produto.preco_custo) {
            produto.precoCusto = produto.preco_custo;
        }
        if (!produto.dataChegada && produto.data_chegada) {
            produto.dataChegada = produto.data_chegada;
        }
        
        const nomeProduto = produto.nome;
        const totalEntrado = entradasPorProduto[nomeProduto] || 0;
        const totalVendido = vendasPorProduto[nomeProduto] || 0;
        const estoqueDisponivel = totalEntrado - totalVendido;
        const estaEsgotado = estoqueDisponivel <= 0;
        
        const row = document.createElement('tr');
        if (estaEsgotado) {
            row.className = 'bg-red-50 hover:bg-red-100';
        } else {
            row.className = index % 2 === 0 ? 'bg-white hover:bg-gray-50' : 'bg-gray-50 hover:bg-gray-100';
        }
        
        const corTexto = estaEsgotado ? 'text-red-700 font-semibold' : 'text-gray-900';
        const statusTexto = estaEsgotado ? '<span class="px-2 py-1 bg-red-600 text-white text-xs font-bold rounded">ESGOTADO</span>' : '<span class="px-2 py-1 bg-green-600 text-white text-xs font-semibold rounded">DISPONÍVEL</span>';
        const estoqueTexto = estaEsgotado ? `<span class="text-red-700 font-bold">0</span>` : `<span class="text-gray-900">${estoqueDisponivel}</span>`;
        const acoesProd = isViewer ? '<span class="text-gray-400 text-sm">—</span>' : `
            <button onclick="editarProduto(${produto.id})" class="btn-icon text-green-600 hover:text-green-800 mr-2 transition-all duration-300" title="Editar produto">
                <i class="fas fa-edit"></i> Editar
            </button>
            <button onclick="excluirProduto(${produto.id})" class="btn-icon text-red-600 hover:text-red-800 transition-all duration-300" title="Excluir produto">
                <i class="fas fa-trash"></i> Excluir
            </button>
        `;
        
        const checkboxClasse = isViewer ? 'hidden' : '';
        const checkboxDisabled = isViewer ? 'disabled' : '';
        const nomeSeguro = (produto.nome || '').replace(/'/g, "\\'");
        
        row.innerHTML = `
            <td class="px-4 py-2 whitespace-nowrap text-sm text-gray-900">
                <input type="checkbox" class="produto-checkbox ${checkboxClasse}" value="${produto.id}" ${checkboxDisabled}>
            </td>
            <td class="px-4 py-2 whitespace-nowrap text-sm ${corTexto}">${produto.id || ''}</td>
            <td class="px-4 py-2 whitespace-nowrap text-sm ${corTexto}">
                <button onclick="abrirHistoricoProduto('${nomeSeguro}')" class="text-green-600 hover:text-green-800 font-semibold hover:underline cursor-pointer" title="Ver histórico e destino do produto">
                    ${produto.nome || ''}
                </button>
            </td>
            <td class="px-4 py-2 whitespace-nowrap text-sm ${corTexto}">${(produto.precoCusto || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
            <td class="px-4 py-2 whitespace-nowrap text-sm ${corTexto}">${produto.quantidade || 0}</td>
            <td class="px-4 py-2 whitespace-nowrap text-sm ${corTexto}">${(produto.total || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
            <td class="px-4 py-2 whitespace-nowrap text-sm ${corTexto}">${formatarData(produto.dataChegada || produto.data_chegada || '')}</td>
            <td class="px-4 py-2 whitespace-nowrap text-sm ${corTexto}">${produto.fornecedor || ''}</td>
            <td class="px-4 py-2 whitespace-nowrap text-sm ${corTexto}" title="Total Entrado: ${totalEntrado} | Total Vendido: ${totalVendido}">
                ${estoqueTexto}
            </td>
            <td class="px-4 py-2 whitespace-nowrap text-sm">
                ${statusTexto}
            </td>
            <td class="px-4 py-2 whitespace-nowrap text-sm font-medium">
                ${acoesProd}
            </td>
        `;
        tabela.appendChild(row);
    });

    inicializarCheckboxesProdutos();
    renderizarPaginacaoProdutos(totalPaginas);
}

function inicializarCheckboxesProdutos() {
    const selectAll = document.getElementById('produtosSelectAll');
    const checkboxes = Array.from(document.querySelectorAll('.produto-checkbox'));

    if (selectAll) {
        selectAll.checked = checkboxes.length > 0 && checkboxes.every(cb => cb.checked);
    }

    checkboxes.forEach(cb => {
        cb.addEventListener('change', atualizarBotaoExcluirProdutos);
    });

    atualizarBotaoExcluirProdutos();
}

function atualizarBotaoExcluirProdutos() {
    const btn = document.getElementById('btnExcluirProdutosSelecionados');
    const selectAll = document.getElementById('produtosSelectAll');
    const checkboxes = Array.from(document.querySelectorAll('.produto-checkbox'));
    const anyChecked = checkboxes.some(cb => cb.checked);

    if (btn) {
        btn.hidden = !anyChecked;
    }
    if (selectAll) {
        selectAll.checked = checkboxes.length > 0 && checkboxes.every(cb => cb.checked);
        selectAll.indeterminate = !selectAll.checked && anyChecked;
    }
}

function renderizarPaginacaoProdutos(totalPaginas) {
    const container = document.getElementById('paginacaoProdutos');
    if (!container) return;
    
    if (totalPaginas <= 1) {
        container.innerHTML = '';
        return;
    }
    
    const anterior = paginaAtualProdutos > 1 ? `
        <button type="button" onclick="irParaPaginaProdutos(${paginaAtualProdutos - 1})" class="px-3 py-1 border border-gray-300 rounded-md bg-white text-gray-700 hover:bg-gray-100 transition-all duration-300">
            <i class="fas fa-chevron-left"></i> Anterior
        </button>
    ` : `
        <button type="button" disabled class="px-3 py-1 border border-gray-200 rounded-md bg-gray-100 text-gray-400 cursor-not-allowed">
            <i class="fas fa-chevron-left"></i> Anterior
        </button>
    `;
    
    const proximo = paginaAtualProdutos < totalPaginas ? `
        <button type="button" onclick="irParaPaginaProdutos(${paginaAtualProdutos + 1})" class="px-3 py-1 border border-gray-300 rounded-md bg-white text-gray-700 hover:bg-gray-100 transition-all duration-300">
            Próximo <i class="fas fa-chevron-right"></i>
        </button>
    ` : `
        <button type="button" disabled class="px-3 py-1 border border-gray-200 rounded-md bg-gray-100 text-gray-400 cursor-not-allowed">
            Próximo <i class="fas fa-chevron-right"></i>
        </button>
    `;
    
    container.innerHTML = `
        ${anterior}
        <span class="px-4 py-1 text-sm font-medium text-gray-700">Página ${paginaAtualProdutos} de ${totalPaginas}</span>
        ${proximo}
    `;
}

async function irParaPaginaProdutos(pagina) {
    const totalPaginas = Math.ceil(produtosFiltrados.length / itensPorPaginaProdutos);
    if (pagina < 1 || pagina > totalPaginas) return;
    paginaAtualProdutos = pagina;
    await renderizarProdutos();
}

async function excluirProdutosSelecionados() {
    const checkboxes = document.querySelectorAll('.produto-checkbox:checked');
    const ids = Array.from(checkboxes).map(cb => cb.value);
    console.log('IDs para excluir:', ids);
    if (ids.length === 0) return;

    const mensagem = ids.length === 1
        ? 'Tem certeza que deseja excluir este produto selecionado?'
        : `Tem certeza que deseja excluir estes ${ids.length} produtos selecionados?`;
    if (!confirm(mensagem)) { return; }

    const btn = document.getElementById('btnExcluirProdutosSelecionados');
    const textoOriginal = btn ? btn.textContent : '';
    if (btn) {
        btn.textContent = 'Excluindo...';
        btn.disabled = true;
    }

    try {
        const response = await fetch('/api/produtos/excluir-massa', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ ids })
        });

        if (response.status === 401) {
            window.location.href = '/login';
            return;
        }

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Erro ao excluir produtos');
        }

        await carregarProdutos();
        if (btn) btn.hidden = true;
        mostrarNotificacao('Produtos excluídos com sucesso!', 'success');
    } catch (error) {
        mostrarNotificacao(error.message || 'Erro ao excluir produtos.', 'error');
    } finally {
        if (btn) {
            btn.textContent = textoOriginal || 'Excluir Selecionados';
            btn.disabled = false;
        }
    }
}

async function salvarProduto(e) {
    e.preventDefault();
    console.log('Função salvarProduto chamada');
    
    try {
        const id = document.getElementById('produtoId').value;
        const precoCusto = extrairValorNumerico(document.getElementById('produtoPrecoCusto').value);
        const quantidade = parseInt(document.getElementById('produtoQuantidade').value);
        const total = precoCusto * quantidade;
        
        const produto = {
            tipo: document.getElementById('produtoTipo').value,
            nacionalidade: document.getElementById('produtoNacionalidade').value,
            marca: document.getElementById('produtoMarca').value,
            tamanho: document.getElementById('produtoTamanho').value,
            nome: document.getElementById('produtoNome').value,
            precoCusto: precoCusto,
            quantidade: quantidade,
            total: total,
            dataChegada: document.getElementById('produtoDataChegada').value,
            caminhoneiro: document.getElementById('produtoCaminhoneiro').value,
            fornecedor: document.getElementById('produtoFornecedor').value
        };
        
        console.log('Dados do produto coletados:', produto);
        
        if (id) {
            produto.id = parseInt(id);
        }
        
        const resultado = await Storage.saveProduto(produto);
        console.log('Resultado do save:', resultado);
        
        if (resultado) {
            await carregarProdutos();
            limparFormProduto();
            mostrarNotificacao('Entrada de produto salva com sucesso!', 'success');
            
            // Atualizar estoque se estiver no dashboard
            const dashboardSection = document.getElementById('dashboard');
            if (dashboardSection && !dashboardSection.classList.contains('hidden')) {
                await atualizarEstoque();
                await atualizarValorTotalEstoque();
                await atualizarLucroTotal();
            }
        }
    } catch (error) {
        console.error('Erro em salvarProduto:', error);
        mostrarNotificacao('Erro ao salvar produto: ' + error.message, 'error');
    }
}

async function editarProduto(id) {
    const produtos = await Storage.getProdutos();
    const produto = produtos.find(p => p.id === id);
    
    if (produto) {
        document.getElementById('produtoId').value = produto.id;
        document.getElementById('produtoTipo').value = produto.tipo || 'ALHO';
        // Adaptar formulário para o tipo do produto sendo editado (sem limpar campos)
        adaptarFormularioPorTipo(false);
        document.getElementById('produtoNacionalidade').value = produto.nacionalidade;
        document.getElementById('produtoMarca').value = produto.marca;
        // Para CAFE, tamanho deve ser vazio
        if (produto.tipo === 'CAFE') {
            document.getElementById('produtoTamanho').value = '';
        } else {
            document.getElementById('produtoTamanho').value = produto.tamanho || '';
        }
        document.getElementById('produtoPrecoCusto').value = formatarMoeda(produto.precoCusto);
        document.getElementById('produtoQuantidade').value = produto.quantidade;
        document.getElementById('produtoDataChegada').value = produto.dataChegada;
        document.getElementById('produtoCaminhoneiro').value = produto.caminhoneiro || '';
        document.getElementById('produtoFornecedor').value = produto.fornecedor || '';
        
        atualizarComposicaoProduto();
        
        // Scroll para o formulário
        document.getElementById('formProduto').scrollIntoView({ behavior: 'smooth' });
    }
}

async function excluirProduto(id) {
    if (confirm('Tem certeza que deseja excluir esta entrada de produto?')) {
        if (await Storage.deleteProduto(id)) {
            await carregarProdutos();
            mostrarNotificacao('Produto excluído com sucesso!', 'success');
            
            // Atualizar estoque se estiver no dashboard
            const dashboardSection = document.getElementById('dashboard');
            if (dashboardSection && !dashboardSection.classList.contains('hidden')) {
                await atualizarEstoque();
                await atualizarValorTotalEstoque();
                await atualizarLucroTotal();
            }
        }
    }
}

function limparFormProduto() {
    document.getElementById('formProduto').reset();
    document.getElementById('produtoId').value = '';
    document.getElementById('produtoTipo').value = 'ALHO';
    document.getElementById('produtoDataChegada').value = new Date().toISOString().split('T')[0];
    // Adaptar formulário para o tipo padrão (ALHO)
    adaptarFormularioPorTipo();
}

// ============================================
// MÓDULO DE VENDAS
// ============================================

// Carrinho de vendas (array de itens temporários)
let carrinhoVendas = [];

// Função para filtrar clientes em tempo real
function filtrarClientes(termo) {
    const sugestoesDiv = document.getElementById('vendaClienteSugestoes');
    if (!sugestoesDiv) return;
    sugestoesDiv.innerHTML = '';
    
    const clientes = window.clientesDisponiveis || [];
    
    if (!termo || termo.length === 0) {
        sugestoesDiv.classList.add('hidden');
        return;
    }
    
    const clientesFiltrados = clientes.filter(cliente => {
        const nome = (cliente.nome || '').toLowerCase();
        const razaoSocial = (cliente.razaoSocial || '').toLowerCase();
        return nome.includes(termo) || razaoSocial.includes(termo);
    });
    
    if (clientesFiltrados.length === 0) {
        sugestoesDiv.classList.add('hidden');
        return;
    }
    
    sugestoesDiv.classList.remove('hidden');
    
    // Limitar a 10 sugestões
    clientesFiltrados.slice(0, 10).forEach(cliente => {
        const item = document.createElement('div');
        item.className = 'px-4 py-2 hover:bg-green-50 cursor-pointer border-b border-gray-100 last:border-b-0';
        item.innerHTML = `
            <div class="font-medium text-gray-900">${cliente.nome}</div>
            <div class="text-sm text-gray-500">${cliente.razaoSocial || ''}</div>
        `;
        item.addEventListener('click', () => {
            selecionarCliente(cliente);
        });
        sugestoesDiv.appendChild(item);
    });
}

// Função para selecionar cliente
function selecionarCliente(cliente) {
    const inputCliente = document.getElementById('vendaClienteInput');
    const hiddenClienteId = document.getElementById('vendaCliente');
    const sugestoesDiv = document.getElementById('vendaClienteSugestoes');
    
    inputCliente.value = `${cliente.nome} - ${cliente.razaoSocial || ''}`;
    hiddenClienteId.value = cliente.id;
    sugestoesDiv.classList.add('hidden');
    
    // Adicionar classe de sucesso visual
    inputCliente.classList.add('border-green-500');
    setTimeout(() => {
        inputCliente.classList.remove('border-green-500');
    }, 1000);
}

// Função para sincronizar ID do cliente quando o usuário digita/seleciona
function sincronizarClienteId() {
    const inputCliente = document.getElementById('vendaClienteInput');
    const hiddenClienteId = document.getElementById('vendaCliente');
    const valorDigitado = inputCliente.value.trim();
    const clientes = window.clientesDisponiveis || [];
    
    if (!valorDigitado) {
        hiddenClienteId.value = '';
        return;
    }
    
    // Tentar encontrar cliente pelo nome completo ou parcial
    const clienteEncontrado = clientes.find(cliente => {
        const nomeCompleto = `${cliente.nome} - ${cliente.razaoSocial || ''}`;
        return nomeCompleto === valorDigitado || cliente.nome === valorDigitado;
    });
    
    if (clienteEncontrado) {
        hiddenClienteId.value = clienteEncontrado.id;
    } else {
        // Se não encontrou exato, tentar por nome parcial
        const clienteParcial = clientes.find(cliente => {
            const nome = (cliente.nome || '').toLowerCase();
            const valor = valorDigitado.toLowerCase();
            return nome.startsWith(valor) || nome === valor;
        });
        
        if (clienteParcial) {
            hiddenClienteId.value = clienteParcial.id;
            inputCliente.value = `${clienteParcial.nome} - ${clienteParcial.razaoSocial || ''}`;
        } else {
            hiddenClienteId.value = '';
        }
    }
}

let vendaIdCounter = 1;

// Função para verificar estoque disponível (deve estar antes das outras funções que a usam)
async function verificarEstoqueDisponivel(nomeProduto, quantidadeDesejada, vendaIdExcluir = null) {
    try {
        return await Storage.verificarEstoque(nomeProduto, quantidadeDesejada, vendaIdExcluir);
    } catch (error) {
        // Fallback: calcular localmente se API falhar
        const produtos = await Storage.getProdutos();
        const vendas = await Storage.getVendas();
        
        // Calcular total de entradas do produto
        let totalEntrado = 0;
        produtos.forEach(produto => {
            if (produto.nome === nomeProduto) {
                totalEntrado += produto.quantidade;
            }
        });
        
        // Calcular total de vendas do produto (excluindo a venda que está sendo editada, se houver)
        let totalVendido = 0;
        vendas.forEach(venda => {
            if (venda.produto === nomeProduto && venda.id !== vendaIdExcluir) {
                totalVendido += venda.quantidade;
            }
        });
        
        // Calcular estoque disponível
        const estoqueDisponivel = totalEntrado - totalVendido;
        
        return {
            disponivel: estoqueDisponivel,
            suficiente: quantidadeDesejada <= estoqueDisponivel,
            totalEntrado: totalEntrado,
            totalVendido: totalVendido
        };
    }
}

async function atualizarSelectsVenda() {
    // Atualizar campo de busca de clientes (datalist)
    const datalistCliente = document.getElementById('vendaClienteList');
    const inputCliente = document.getElementById('vendaClienteInput');
    const hiddenClienteId = document.getElementById('vendaCliente');
    const clientes = await Storage.getClientes();
    
    // Limpar datalist
    datalistCliente.innerHTML = '';
    
    // Armazenar lista de clientes globalmente para filtro
    window.clientesDisponiveis = clientes;
    
    // Adicionar opções ao datalist
    clientes.forEach(cliente => {
        const option = document.createElement('option');
        option.value = `${cliente.nome} - ${cliente.razaoSocial || ''}`;
        option.setAttribute('data-id', cliente.id);
        option.setAttribute('data-nome', cliente.nome);
        datalistCliente.appendChild(option);
    });
    
    // Configurar evento de input para filtro e sincronização
    if (inputCliente && !inputCliente.hasAttribute('data-listener-added')) {
        inputCliente.setAttribute('data-listener-added', 'true');
        
        // Evento de input para filtro em tempo real
        inputCliente.addEventListener('input', (e) => {
            const valorDigitado = e.target.value.toLowerCase().trim();
            filtrarClientes(valorDigitado);
        });
        
        // Evento de blur para sincronizar ID quando selecionar
        inputCliente.addEventListener('blur', () => {
            sincronizarClienteId();
        });
        
        // Evento de change para quando selecionar do datalist
        inputCliente.addEventListener('change', () => {
            sincronizarClienteId();
        });
        
        // Fechar sugestões ao clicar fora
        document.addEventListener('click', (e) => {
            const sugestoesDiv = document.getElementById('vendaClienteSugestoes');
            if (sugestoesDiv && !inputCliente.contains(e.target) && !sugestoesDiv.contains(e.target)) {
                sugestoesDiv.classList.add('hidden');
            }
        });
    }
    
    // Atualizar select de produtos - FILTRAR APENAS PRODUTOS COM ESTOQUE > 0
    const selectProduto = document.getElementById('vendaProduto');
    const produtos = await Storage.getProdutos();
    const vendas = await Storage.getVendas();
    
    // Obter produtos únicos (por nome) e calcular estoque
    const produtosUnicos = {};
    produtos.forEach(produto => {
        if (!produtosUnicos[produto.nome]) {
            produtosUnicos[produto.nome] = {
                nome: produto.nome,
                precoCusto: produto.precoCusto,
                totalEntrado: 0
            };
        }
        produtosUnicos[produto.nome].totalEntrado += produto.quantidade;
    });
    
    // Calcular total vendido por produto
    const vendasPorProduto = {};
    vendas.forEach(venda => {
        if (!vendasPorProduto[venda.produto]) {
            vendasPorProduto[venda.produto] = 0;
        }
        vendasPorProduto[venda.produto] += venda.quantidade;
    });
    
    // Filtrar apenas produtos com estoque > 0
    const produtosComEstoque = Object.values(produtosUnicos).filter(produto => {
        const totalVendido = vendasPorProduto[produto.nome] || 0;
        const estoqueDisponivel = produto.totalEntrado - totalVendido;
        return estoqueDisponivel > 0;
    });
    
    // Salvar produto selecionado antes de limpar (se houver)
    const produtoSelecionado = selectProduto.value;
    
    selectProduto.innerHTML = '<option value="">Selecione um produto...</option>';
    
    if (produtosComEstoque.length === 0) {
        const option = document.createElement('option');
        option.value = '';
        option.textContent = '⚠️ Nenhum produto com estoque disponível';
        option.disabled = true;
        selectProduto.appendChild(option);
    } else {
        produtosComEstoque.forEach(produto => {
            const totalVendido = vendasPorProduto[produto.nome] || 0;
            const estoqueDisponivel = produto.totalEntrado - totalVendido;
            
            const option = document.createElement('option');
            option.value = produto.nome;
            option.setAttribute('data-preco-custo', String(produto.precoCusto ?? 0));
            option.setAttribute('data-estoque', String(estoqueDisponivel));
            option.textContent = `${produto.nome} (Estoque: ${estoqueDisponivel})`;
            selectProduto.appendChild(option);
        });
        
        // Restaurar seleção se o produto ainda tiver estoque
        if (produtoSelecionado) {
            const produtoAindaDisponivel = produtosComEstoque.find(p => p.nome === produtoSelecionado);
            if (produtoAindaDisponivel) {
                selectProduto.value = produtoSelecionado;
            } else {
                // Produto zerou - mostrar feedback
                mostrarNotificacao(`⚠️ O produto "${produtoSelecionado}" ficou sem estoque e foi removido da lista.`, 'warning');
            }
        }
    }
}

function atualizarInfoEstoque() {
    const selectProduto = document.getElementById('vendaProduto');
    const quantidadeInput = document.getElementById('vendaQuantidade');
    const infoEstoque = document.getElementById('estoqueDisponivelInfo');
    
    if (!selectProduto || !infoEstoque || !quantidadeInput) return;
    
    const produtoSelecionado = selectProduto.value;
    if (!produtoSelecionado) {
        infoEstoque.classList.add('hidden');
        window.estoqueAtualProdutoSelecionado = 0;
        return;
    }
    
    const selectedOption = selectProduto.options[selectProduto.selectedIndex];
    if (!selectedOption || !selectedOption.hasAttribute('data-estoque')) {
        infoEstoque.classList.add('hidden');
        window.estoqueAtualProdutoSelecionado = 0;
        return;
    }
    const estoqueDisponivel = parseInt(selectedOption.getAttribute('data-estoque'), 10) || 0;
    window.estoqueAtualProdutoSelecionado = estoqueDisponivel;
    
    infoEstoque.classList.remove('hidden');
    quantidadeInput.disabled = false;
    quantidadeInput.setAttribute('max', String(estoqueDisponivel));
    quantidadeInput.classList.remove('border-red-500', 'ring-2', 'ring-red-300');
    
    const quantidadeDigitada = parseInt(quantidadeInput.value, 10) || 0;
    
    if (estoqueDisponivel <= 0) {
        infoEstoque.className = 'mt-1 text-sm text-red-600 font-semibold';
        infoEstoque.innerHTML = `Disponível: 0 unidades`;
        quantidadeInput.setAttribute('max', '0');
        quantidadeInput.disabled = true;
        return;
    }
    
    if (quantidadeDigitada > estoqueDisponivel) {
        quantidadeInput.classList.add('border-red-500', 'ring-2', 'ring-red-300');
        infoEstoque.className = 'mt-1 text-sm text-red-600 font-semibold';
        infoEstoque.innerHTML = `⚠️ Estoque esgotado! Quantidade excede o disponível (máx. ${estoqueDisponivel})`;
        return;
    }
    
    if (estoqueDisponivel <= ESTOQUE_BAIXO_LIMITE) {
        infoEstoque.className = 'mt-1 text-sm text-orange-600 font-semibold';
        infoEstoque.innerHTML = `⚠️ Estoque baixo! Disponível: ${estoqueDisponivel} unidades`;
    } else {
        infoEstoque.className = 'mt-1 text-sm text-green-600';
        infoEstoque.innerHTML = `✓ Estoque disponível: ${estoqueDisponivel} unidades`;
    }
}

async function calcularVenda() {
    // Extrair valor numérico do campo formatado
    const precoVenda = extrairValorNumerico(document.getElementById('vendaPrecoVenda').value);
    const quantidade = parseInt(document.getElementById('vendaQuantidade').value) || 0;
    const totalVenda = precoVenda * quantidade;
    
    // Calcular lucro
    const selectProduto = document.getElementById('vendaProduto');
    const selectedOption = selectProduto.options[selectProduto.selectedIndex];
    
    // Tentar obter preço de custo do atributo data-preco-custo do select
    let precoCusto = selectedOption ? parseFloat(selectedOption.getAttribute('data-preco-custo') || 0) : 0;
    
    // Se não encontrou no select, tentar buscar do produto diretamente
    if (!precoCusto && selectProduto.value) {
        const produtos = await Storage.getProdutos();
        const produtoEncontrado = produtos.find(p => p.nome === selectProduto.value);
        if (produtoEncontrado) {
            precoCusto = parseFloat(produtoEncontrado.precoCusto) || 0;
        }
    }
    
    const lucro = (precoVenda - precoCusto) * quantidade;
    
    // Atualizar campos formatados
    document.getElementById('vendaTotal').value = totalVenda.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    });
    
    document.getElementById('vendaLucro').value = lucro.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    });
    
    // Validar estoque em tempo real
    await atualizarInfoEstoque();
}

let vendasFiltradas = [];
let paginaAtualVendas = 1;
const itensPorPaginaVendas = 20;

async function carregarVendas() {
    const todasVendas = await Storage.getVendas();
    
    if (todasVendas.length > 0) {
        vendaIdCounter = Math.max(...todasVendas.map(v => v.id)) + 1;
    }
    
    // Ordenar por NF DESC, ID DESC (mesma lógica do backend)
    todasVendas.sort((a, b) => {
        const nfA = a.nf || '';
        const nfB = b.nf || '';
        if (nfA !== nfB) {
            return nfB.localeCompare(nfA);
        }
        return (b.id || 0) - (a.id || 0);
    });
    
    vendasFiltradas = todasVendas;
    paginaAtualVendas = 1;
    await renderizarVendas();
}

async function renderizarVendas() {
    const tabela = document.getElementById('tabelaVendas');
    tabela.innerHTML = '';
    
    if (vendasFiltradas.length === 0) {
        tabela.innerHTML = '<tr><td colspan="10" class="px-4 py-1 text-center text-xs text-gray-500">Nenhuma venda registrada</td></tr>';
        document.getElementById('paginacaoVendas').innerHTML = '';
        atualizarBotaoExcluirVendas();
        return;
    }
    
    const totalPaginas = Math.ceil(vendasFiltradas.length / itensPorPaginaVendas);
    const inicio = (paginaAtualVendas - 1) * itensPorPaginaVendas;
    const fim = inicio + itensPorPaginaVendas;
    const vendasPagina = vendasFiltradas.slice(inicio, fim);
    
    // Carregar clientes e produtos de forma assíncrona
    const [clientes, produtos] = await Promise.all([
        Storage.getClientes(),
        Storage.getProdutos()
    ]);
    const isViewer = (window.userRole || '').toLowerCase() === 'viewer';
    
    const selectAll = document.getElementById('vendasSelectAll');
    if (selectAll) {
        selectAll.classList.toggle('hidden', isViewer);
        selectAll.checked = false;
        selectAll.indeterminate = false;
    }
    
    vendasPagina.forEach((venda, index) => {
        if (!venda.clienteId && venda.cliente_id) venda.clienteId = venda.cliente_id;
        if (!venda.precoVenda && venda.preco_venda) venda.precoVenda = venda.preco_venda;
        if (!venda.totalVenda && venda.total_venda) venda.totalVenda = venda.total_venda;
        if (!venda.empresaFaturadora && venda.empresa_faturadora) venda.empresaFaturadora = venda.empresa_faturadora;
        if (!venda.precoCusto && venda.preco_custo) venda.precoCusto = venda.preco_custo;
        
        const cliente = clientes.find(c => c.id === venda.clienteId || c.id === venda.cliente_id);
        const clienteNome = cliente ? cliente.nome : 'Cliente não encontrado';
        const acoes = isViewer ? '<span class="text-gray-400 text-sm">—</span>' : `
            <button onclick="editarVenda(${venda.id})" class="btn-icon text-green-600 hover:text-green-800 mr-2 transition-all duration-300" title="Editar venda">
                <i class="fas fa-edit"></i> Editar
            </button>
            <button onclick="excluirVenda(${venda.id})" class="btn-icon text-red-600 hover:text-red-800 mr-2 transition-all duration-300" title="Excluir venda">
                <i class="fas fa-trash"></i> Excluir
            </button>
            <button onclick="imprimirRecibo(${venda.id})" class="btn-icon text-blue-600 hover:text-blue-800 no-print font-medium transition-all duration-300" title="Imprimir Recibo">
                <i class="fas fa-print"></i> Recibo
            </button>
        `;
        
        const row = document.createElement('tr');
        const rowClass = venda.row_class || (index % 2 === 0 ? 'bg-white' : 'bg-gray-50');
        row.className = `${rowClass} hover:bg-gray-100`;
        const checkboxClasse = isViewer ? 'hidden' : '';
        const checkboxDisabled = isViewer ? 'disabled' : '';
        const produtoNome = venda.produto || '';
        const produtoNomeSeguro = produtoNome.replace(/'/g, "&#39;").replace(/"/g, "&quot;");
        row.innerHTML = `
            <td class="px-4 py-1 whitespace-nowrap text-xs text-gray-900">
                <input type="checkbox" class="venda-checkbox ${checkboxClasse}" value="${venda.id}" ${checkboxDisabled}>
            </td>
            <td class="px-4 py-1 whitespace-nowrap text-xs text-gray-900">${clienteNome}</td>
            <td class="px-4 py-1 whitespace-nowrap text-xs text-gray-900">${venda.nf || ''}</td>
            <td class="px-4 py-1 text-xs text-gray-900 truncate max-w-[200px]" title="${produtoNomeSeguro}">${produtoNome}</td>
            <td class="px-4 py-1 whitespace-nowrap text-xs text-gray-900 text-right">${(venda.precoVenda || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
            <td class="px-4 py-1 whitespace-nowrap text-xs text-gray-900 text-right">${venda.quantidade || 0}</td>
            <td class="px-4 py-1 whitespace-nowrap text-xs text-gray-900 text-right">${(venda.totalVenda || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
            <td class="px-4 py-1 whitespace-nowrap text-xs ${(venda.lucro || 0) >= 0 ? 'lucro-positivo' : 'lucro-negativo'} text-right">${(venda.lucro || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
            <td class="px-4 py-1 whitespace-nowrap text-xs text-gray-900">${formatarData(venda.data || '')}</td>
            <td class="px-4 py-1 whitespace-nowrap text-xs font-medium">${acoes}</td>
        `;
        tabela.appendChild(row);
    });

    inicializarCheckboxesVendas();
    renderizarPaginacaoVendas(totalPaginas);
}

function inicializarCheckboxesVendas() {
    const selectAll = document.getElementById('vendasSelectAll');
    const checkboxes = Array.from(document.querySelectorAll('.venda-checkbox'));

    if (selectAll) {
        selectAll.checked = checkboxes.length > 0 && checkboxes.every(cb => cb.checked);
    }

    checkboxes.forEach(cb => {
        cb.addEventListener('change', atualizarBotaoExcluirVendas);
    });

    atualizarBotaoExcluirVendas();
}

function atualizarBotaoExcluirVendas() {
    const btn = document.getElementById('btnExcluirVendasSelecionadas');
    const selectAll = document.getElementById('vendasSelectAll');
    const checkboxes = Array.from(document.querySelectorAll('.venda-checkbox'));
    const anyChecked = checkboxes.some(cb => cb.checked);

    if (btn) {
        btn.hidden = !anyChecked;
    }
    if (selectAll) {
        selectAll.checked = checkboxes.length > 0 && checkboxes.every(cb => cb.checked);
        selectAll.indeterminate = !selectAll.checked && anyChecked;
    }
}

function renderizarPaginacaoVendas(totalPaginas) {
    const container = document.getElementById('paginacaoVendas');
    if (!container) return;
    
    if (totalPaginas <= 1) {
        container.innerHTML = '';
        return;
    }
    
    const anterior = paginaAtualVendas > 1 ? `
        <button type="button" onclick="irParaPaginaVendas(${paginaAtualVendas - 1})" class="px-3 py-1 border border-gray-300 rounded-md bg-white text-gray-700 hover:bg-gray-100 transition-all duration-300">
            <i class="fas fa-chevron-left"></i> Anterior
        </button>
    ` : `
        <button type="button" disabled class="px-3 py-1 border border-gray-200 rounded-md bg-gray-100 text-gray-400 cursor-not-allowed">
            <i class="fas fa-chevron-left"></i> Anterior
        </button>
    `;
    
    const proximo = paginaAtualVendas < totalPaginas ? `
        <button type="button" onclick="irParaPaginaVendas(${paginaAtualVendas + 1})" class="px-3 py-1 border border-gray-300 rounded-md bg-white text-gray-700 hover:bg-gray-100 transition-all duration-300">
            Próximo <i class="fas fa-chevron-right"></i>
        </button>
    ` : `
        <button type="button" disabled class="px-3 py-1 border border-gray-200 rounded-md bg-gray-100 text-gray-400 cursor-not-allowed">
            Próximo <i class="fas fa-chevron-right"></i>
        </button>
    `;
    
    container.innerHTML = `
        ${anterior}
        <span class="px-4 py-1 text-sm font-medium text-gray-700">Página ${paginaAtualVendas} de ${totalPaginas}</span>
        ${proximo}
    `;
}

async function irParaPaginaVendas(pagina) {
    const totalPaginas = Math.ceil(vendasFiltradas.length / itensPorPaginaVendas);
    if (pagina < 1 || pagina > totalPaginas) return;
    paginaAtualVendas = pagina;
    await renderizarVendas();
}

async function excluirVendasSelecionadas() {
    const checkboxes = document.querySelectorAll('.venda-checkbox:checked');
    const ids = Array.from(checkboxes).map(cb => cb.value);
    console.log('IDs para excluir:', ids);
    if (ids.length === 0) return;

    const mensagem = ids.length === 1
        ? 'Tem certeza que deseja excluir esta venda selecionada?'
        : `Tem certeza que deseja excluir estas ${ids.length} vendas selecionadas?`;
    if (!confirm(mensagem)) { return; }

    const btn = document.getElementById('btnExcluirVendasSelecionadas');
    const textoOriginal = btn ? btn.textContent : '';
    if (btn) {
        btn.textContent = 'Excluindo...';
        btn.disabled = true;
    }

    try {
        const response = await fetch('/api/vendas/excluir-massa', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ ids })
        });

        if (response.status === 401) {
            window.location.href = '/login';
            return;
        }

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Erro ao excluir vendas');
        }

        await carregarVendas();
        if (btn) btn.hidden = true;
        mostrarNotificacao('Vendas excluídas com sucesso!', 'success');
    } catch (error) {
        mostrarNotificacao(error.message || 'Erro ao excluir vendas.', 'error');
    } finally {
        if (btn) {
            btn.textContent = textoOriginal || 'Excluir Selecionadas';
            btn.disabled = false;
        }
    }
}

/**
 * Adiciona um item ao carrinho de vendas
 */
async function adicionarAoCarrinho() {
    try {
        const hiddenClienteId = document.getElementById('vendaCliente');
        const clienteId = parseInt(hiddenClienteId ? hiddenClienteId.value : 0);
        
        // Validar se cliente foi selecionado
        if (!clienteId || isNaN(clienteId)) {
            mostrarNotificacao('⚠️ Por favor, selecione um cliente válido.', 'warning');
            document.getElementById('vendaClienteInput')?.focus();
            return;
        }
        
        const produto = document.getElementById('vendaProduto').value;
        if (!produto) {
            mostrarNotificacao('⚠️ Por favor, selecione um produto.', 'warning');
            return;
        }
        
        const precoVenda = extrairValorNumerico(document.getElementById('vendaPrecoVenda').value);
        if (!precoVenda || precoVenda <= 0) {
            mostrarNotificacao('⚠️ Por favor, informe um preço de venda válido.', 'warning');
            return;
        }
        
        const quantidade = parseInt(document.getElementById('vendaQuantidade').value);
        if (!quantidade || quantidade <= 0) {
            mostrarNotificacao('⚠️ Por favor, informe uma quantidade válida.', 'warning');
            return;
        }
        
        // Validar estoque
        const estoqueInfo = await verificarEstoqueDisponivel(produto, quantidade, null);
        if (!estoqueInfo.suficiente) {
            mostrarNotificacao(`❌ Estoque insuficiente! Disponível: ${estoqueInfo.disponivel} unidades`, 'error');
            return;
        }
        
        // Obter preço de custo do produto
        const produtos = await Storage.getProdutos();
        const produtoEncontrado = produtos.find(p => p.nome === produto);
        const precoCusto = produtoEncontrado ? produtoEncontrado.precoCusto : 0;
        const lucro = (precoVenda - precoCusto) * quantidade;
        const subtotal = precoVenda * quantidade;
        
        // Criar item do carrinho
        const itemCarrinho = {
            produto: produto,
            quantidade: quantidade,
            precoVenda: precoVenda,
            precoCusto: precoCusto,
            subtotal: subtotal,
            lucro: lucro
        };
        
        // Adicionar ao carrinho
        carrinhoVendas.push(itemCarrinho);
        
        // Atualizar exibição do carrinho
        atualizarCarrinho();
        
        // Limpar apenas os campos de produto (mantém cliente, NF, data, empresa)
        document.getElementById('vendaProduto').value = '';
        document.getElementById('vendaPrecoVenda').value = '';
        document.getElementById('vendaQuantidade').value = '';
        document.getElementById('vendaTotal').value = '';
        document.getElementById('vendaLucro').value = '';
        document.getElementById('estoqueDisponivelInfo').classList.add('hidden');
        
        mostrarNotificacao('✅ Item adicionado ao carrinho!', 'success');
        
    } catch (error) {
        console.error('Erro ao adicionar ao carrinho:', error);
        mostrarNotificacao('Erro ao adicionar item ao carrinho: ' + error.message, 'error');
    }
}

/**
 * Atualiza a exibição do carrinho
 */
function atualizarCarrinho() {
    const carrinhoContainer = document.getElementById('carrinhoContainer');
    const carrinhoItens = document.getElementById('carrinhoItens');
    const carrinhoTotal = document.getElementById('carrinhoTotal');
    
    if (carrinhoVendas.length === 0) {
        carrinhoContainer.classList.add('hidden');
        return;
    }
    
    carrinhoContainer.classList.remove('hidden');
    carrinhoItens.innerHTML = '';
    
    let totalPedido = 0;
    
    carrinhoVendas.forEach((item, index) => {
        totalPedido += item.subtotal;
        
        const row = document.createElement('tr');
        row.className = 'hover:bg-gray-50 transition-colors duration-150';
        row.innerHTML = `
            <td class="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900">${item.produto}</td>
            <td class="px-4 py-3 whitespace-nowrap text-sm text-center text-gray-900 font-semibold">${item.quantidade}</td>
            <td class="px-4 py-3 whitespace-nowrap text-sm text-right text-gray-900">${item.precoVenda.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
            <td class="px-4 py-3 whitespace-nowrap text-sm text-right font-bold" style="color: #10b981;">${item.subtotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
            <td class="px-4 py-3 whitespace-nowrap text-sm text-center">
                <button onclick="removerDoCarrinho(${index})" class="btn-icon text-red-600 hover:text-red-800 transition-all duration-300 hover:scale-110" title="Remover item">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        `;
        carrinhoItens.appendChild(row);
    });
    
    // Atualizar total com estilo destacado
    carrinhoTotal.textContent = totalPedido.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/**
 * Remove um item do carrinho
 */
function removerDoCarrinho(index) {
    carrinhoVendas.splice(index, 1);
    atualizarCarrinho();
    mostrarNotificacao('Item removido do carrinho', 'info');
}

/**
 * Limpa o carrinho
 */
function limparCarrinho() {
    if (carrinhoVendas.length === 0) return;
    
    if (confirm('Tem certeza que deseja limpar o carrinho?')) {
        carrinhoVendas = [];
        atualizarCarrinho();
        mostrarNotificacao('Carrinho limpo', 'info');
    }
}

/**
 * Finaliza o pedido salvando todos os itens do carrinho
 */
async function finalizarPedido() {
    if (carrinhoVendas.length === 0) {
        mostrarNotificacao('⚠️ O carrinho está vazio!', 'warning');
        return;
    }
    
    try {
        const hiddenClienteId = document.getElementById('vendaCliente');
        const clienteId = parseInt(hiddenClienteId ? hiddenClienteId.value : 0);
        
        if (!clienteId || isNaN(clienteId)) {
            mostrarNotificacao('⚠️ Por favor, selecione um cliente válido.', 'warning');
            return;
        }
        
        const nf = document.getElementById('vendaNF').value;
        if (!nf || nf.trim() === '') {
            mostrarNotificacao('⚠️ Por favor, informe o número da Nota Fiscal.', 'warning');
            return;
        }
        
        const data = document.getElementById('vendaData').value;
        const empresaFaturadora = document.getElementById('vendaEmpresaFaturadora').value;
        
        if (!data) {
            mostrarNotificacao('⚠️ Por favor, informe a data da venda.', 'warning');
            return;
        }
        
        if (!empresaFaturadora) {
            mostrarNotificacao('⚠️ Por favor, selecione a empresa faturadora.', 'warning');
            return;
        }
        
        // Validar estoque de todos os itens antes de salvar
        for (const item of carrinhoVendas) {
            const estoqueInfo = await verificarEstoqueDisponivel(item.produto, item.quantidade, null);
            if (!estoqueInfo.suficiente) {
                mostrarNotificacao(`❌ Estoque insuficiente para ${item.produto}! Disponível: ${estoqueInfo.disponivel} unidades`, 'error');
                return;
            }
        }
        
        // Salvar cada item do carrinho como uma venda separada (mesma NF)
        let vendasSalvas = 0;
        let erros = [];
        
        for (const item of carrinhoVendas) {
            try {
                const venda = {
                    clienteId: clienteId,
                    nf: nf,
                    produto: item.produto,
                    precoVenda: item.precoVenda,
                    quantidade: item.quantidade,
                    totalVenda: item.subtotal,
                    lucro: item.lucro,
                    data: data,
                    empresaFaturadora: empresaFaturadora,
                    precoCusto: item.precoCusto || 0
                };
                
                const resultado = await Storage.saveVenda(venda);
                if (resultado) {
                    vendasSalvas++;
                }
            } catch (error) {
                console.error(`Erro ao salvar item ${item.produto}:`, error);
                erros.push(`${item.produto}: ${error.message}`);
            }
        }
        
        if (vendasSalvas > 0) {
            // Limpar carrinho e formulário
            carrinhoVendas = [];
            atualizarCarrinho();
            limparFormVenda();
            
            // Atualizar listas
            await carregarVendas();
            await atualizarSelectsVenda();
            await carregarProdutos();
            
            // Atualizar dashboard se estiver visível
            const dashboardSection = document.getElementById('dashboard');
            if (dashboardSection && !dashboardSection.classList.contains('hidden')) {
                await atualizarEstoque();
                await atualizarValorTotalEstoque();
                await atualizarVendasPorCliente();
                await atualizarVolumePorProduto();
                await atualizarLucroPorMes();
                await atualizarLucroTotal();
            }
            
            if (erros.length > 0) {
                mostrarNotificacao(`✅ ${vendasSalvas} item(ns) salvo(s). Erros: ${erros.join(', ')}`, 'warning');
            } else {
                mostrarNotificacao(`✅ Pedido finalizado! ${vendasSalvas} item(ns) salvo(s) com sucesso!`, 'success');
            }
        } else {
            mostrarNotificacao('❌ Nenhum item foi salvo. Erros: ' + erros.join(', '), 'error');
        }
        
    } catch (error) {
        console.error('Erro ao finalizar pedido:', error);
        mostrarNotificacao('Erro ao finalizar pedido: ' + error.message, 'error');
    }
}

async function salvarVenda(e) {
    e.preventDefault();
    console.log('Função salvarVenda chamada');
    
    try {
        const id = document.getElementById('vendaId').value;
        const hiddenClienteId = document.getElementById('vendaCliente');
        const clienteId = parseInt(hiddenClienteId ? hiddenClienteId.value : 0);
        
        // Validar se cliente foi selecionado
        if (!clienteId || isNaN(clienteId)) {
            mostrarNotificacao('⚠️ Por favor, selecione um cliente válido.', 'warning');
            document.getElementById('vendaClienteInput')?.focus();
            return;
        }
        
        const nf = document.getElementById('vendaNF').value;
        const produto = document.getElementById('vendaProduto').value;
        const precoVenda = extrairValorNumerico(document.getElementById('vendaPrecoVenda').value);
        const quantidade = parseInt(document.getElementById('vendaQuantidade').value);
        const data = document.getElementById('vendaData').value;
        const empresaFaturadora = document.getElementById('vendaEmpresaFaturadora').value;
        
        console.log('Dados da venda coletados:', { clienteId, nf, produto, precoVenda, quantidade, data, empresaFaturadora });
        
        // VALIDAÇÃO DE ESTOQUE
        const estoqueInfo = await verificarEstoqueDisponivel(produto, quantidade, id ? parseInt(id) : null);
        console.log('Estoque verificado:', estoqueInfo);
        
        if (!estoqueInfo.suficiente) {
            alert(`❌ ESTOQUE INSUFICIENTE!\n\n` +
                  `Produto: ${produto}\n` +
                  `Quantidade solicitada: ${quantidade}\n` +
                  `Estoque disponível: ${estoqueInfo.disponivel}\n\n` +
                  `Total Entrado: ${estoqueInfo.totalEntrado}\n` +
                  `Total Vendido: ${estoqueInfo.totalVendido}\n` +
                  `Saldo em Estoque: ${estoqueInfo.disponivel}\n\n` +
                  `Por favor, ajuste a quantidade ou cadastre mais entradas deste produto.`);
            return; // Impede salvar a venda
        }
        
        // Calcular valores
        const totalVenda = precoVenda * quantidade;
        
        // Obter preço de custo do produto
        const produtos = await Storage.getProdutos();
        const produtoEncontrado = produtos.find(p => p.nome === produto);
        const precoCusto = produtoEncontrado ? produtoEncontrado.precoCusto : 0;
        const lucro = (precoVenda - precoCusto) * quantidade;
        
        const venda = {
            clienteId: clienteId,
            nf: nf,
            produto: produto,
            precoVenda: precoVenda,
            quantidade: quantidade,
            totalVenda: totalVenda,
            lucro: lucro,
            data: data,
            empresaFaturadora: empresaFaturadora,
            precoCusto: precoCusto || 0
        };
        
        if (id) {
            venda.id = parseInt(id);
        }
        
        console.log('Venda preparada para salvar:', venda);
        
        const resultado = await Storage.saveVenda(venda);
        console.log('Resultado do save:', resultado);
        
        if (resultado) {
            await carregarVendas();
            limparFormVenda();
            mostrarNotificacao('Venda registrada com sucesso!', 'success');
            
            // Atualizar lista de produtos disponíveis (pode ter zerado estoque)
            await atualizarSelectsVenda();
            atualizarInfoEstoque();
            
            // Atualizar tabela de produtos para refletir novo estoque (tempo real)
            const produtosSection = document.getElementById('produtos');
            if (produtosSection && !produtosSection.classList.contains('hidden')) {
                await carregarProdutos();
            }
            
            // Atualizar dashboard se estiver visível
            const dashboardSection = document.getElementById('dashboard');
            if (dashboardSection && !dashboardSection.classList.contains('hidden')) {
                await atualizarEstoque();
                await atualizarValorTotalEstoque();
                await atualizarLucroTotal();
            }
        }
    } catch (error) {
        console.error('Erro em salvarVenda:', error);
        
        // Verificar se é erro de estoque do backend
        if (error.message && error.message.includes('Estoque insuficiente')) {
            mostrarNotificacao('❌ ' + error.message, 'error');
        } else if (error.message && error.message.includes('sem estoque')) {
            mostrarNotificacao('❌ ' + error.message, 'error');
            // Atualizar lista de produtos (produto pode ter zerado)
            await atualizarSelectsVenda();
            atualizarInfoEstoque();
        } else {
            mostrarNotificacao('Erro ao salvar venda: ' + error.message, 'error');
        }
    }
}

async function editarVenda(id) {
    const vendas = await Storage.getVendas();
    const venda = vendas.find(v => v.id === id);
    
    if (venda) {
        // Converter campos se necessário (snake_case para camelCase)
        if (!venda.clienteId && venda.cliente_id) {
            venda.clienteId = venda.cliente_id;
        }
        if (!venda.precoVenda && venda.preco_venda) {
            venda.precoVenda = venda.preco_venda;
        }
        if (!venda.totalVenda && venda.total_venda) {
            venda.totalVenda = venda.total_venda;
        }
        if (!venda.empresaFaturadora && venda.empresa_faturadora) {
            venda.empresaFaturadora = venda.empresa_faturadora;
        }
        if (!venda.precoCusto && venda.preco_custo) {
            venda.precoCusto = venda.preco_custo;
        }
        
        // Preencher campos do formulário
        document.getElementById('vendaId').value = venda.id;
        
        // Preencher campo de busca de cliente com nome e ID
        const clientes = await Storage.getClientes();
        const cliente = clientes.find(c => c.id === venda.clienteId);
        const inputCliente = document.getElementById('vendaClienteInput');
        const hiddenClienteId = document.getElementById('vendaCliente');
        
        if (cliente && inputCliente && hiddenClienteId) {
            inputCliente.value = `${cliente.nome} - ${cliente.razaoSocial || ''}`;
            hiddenClienteId.value = cliente.id;
        } else if (hiddenClienteId) {
            hiddenClienteId.value = venda.clienteId;
        }
        
        document.getElementById('vendaNF').value = venda.nf || '';
        document.getElementById('vendaProduto').value = venda.produto || '';
        document.getElementById('vendaPrecoVenda').value = formatarMoeda(venda.precoVenda || 0);
        document.getElementById('vendaQuantidade').value = venda.quantidade || 0;
        document.getElementById('vendaData').value = venda.data || '';
        document.getElementById('vendaEmpresaFaturadora').value = venda.empresaFaturadora || '';
        
        // Preencher campos calculados com os valores salvos (formatados)
        const totalVenda = parseFloat(venda.totalVenda) || 0;
        
        // Calcular lucro: usar valor salvo ou recalcular se não existir
        let lucro = parseFloat(venda.lucro);
        if (isNaN(lucro) || lucro === null || lucro === undefined) {
            // Se lucro não está salvo, calcular baseado em preço de venda, preço de custo e quantidade
            const precoVenda = parseFloat(venda.precoVenda) || 0;
            const precoCusto = parseFloat(venda.precoCusto) || 0;
            const quantidade = parseInt(venda.quantidade) || 0;
            lucro = (precoVenda - precoCusto) * quantidade;
        }
        
        // Formatar e preencher Total Venda
        document.getElementById('vendaTotal').value = totalVenda.toLocaleString('pt-BR', {
            style: 'currency',
            currency: 'BRL'
        });
        
        // Formatar e preencher Lucro (CORRIGIDO: usar venda.lucro calculado, não totalVenda)
        document.getElementById('vendaLucro').value = lucro.toLocaleString('pt-BR', {
            style: 'currency',
            currency: 'BRL'
        });
        
        // Aguardar um pouco para garantir que o select de produto foi atualizado
        await new Promise(resolve => setTimeout(resolve, 100));
        
        // Atualizar estoque
        await atualizarInfoEstoque();
        
        // IMPORTANTE: Não chamar calcularVenda() aqui, pois já preenchemos os valores corretos
        // O recálculo automático funcionará quando o usuário alterar preço ou quantidade
        
        // Scroll para o formulário
        document.getElementById('formVenda').scrollIntoView({ behavior: 'smooth' });
    }
}

async function excluirVenda(id) {
    if (confirm('Tem certeza que deseja excluir esta venda?')) {
        // Obter dados da venda antes de excluir para atualizar lista de produtos
        const vendas = await Storage.getVendas();
        const venda = vendas.find(v => v.id === id);
        
        if (await Storage.deleteVenda(id)) {
            await carregarVendas();
            mostrarNotificacao('Venda excluída com sucesso!', 'success');
            
            // Atualizar lista de produtos disponíveis (estoque pode ter aumentado)
            await atualizarSelectsVenda();
            atualizarInfoEstoque();
            
            // Atualizar tabela de produtos para refletir novo estoque (tempo real)
            const produtosSection = document.getElementById('produtos');
            if (produtosSection && !produtosSection.classList.contains('hidden')) {
                await carregarProdutos();
            }
            
            // Atualizar dashboard se estiver visível
            const dashboardSection = document.getElementById('dashboard');
            if (dashboardSection && !dashboardSection.classList.contains('hidden')) {
                await atualizarEstoque();
                await atualizarValorTotalEstoque();
                await atualizarLucroTotal();
            }
        }
    }
}

function limparFormVenda() {
    document.getElementById('formVenda').reset();
    document.getElementById('vendaId').value = '';
    document.getElementById('vendaData').value = new Date().toISOString().split('T')[0];
    
    // Limpar campo de busca de cliente
    const inputCliente = document.getElementById('vendaClienteInput');
    const hiddenClienteId = document.getElementById('vendaCliente');
    const sugestoesDiv = document.getElementById('vendaClienteSugestoes');
    if (inputCliente) inputCliente.value = '';
    if (hiddenClienteId) hiddenClienteId.value = '';
    if (sugestoesDiv) sugestoesDiv.classList.add('hidden');
    
    const infoEstoque = document.getElementById('estoqueDisponivelInfo');
    if (infoEstoque) {
        infoEstoque.classList.add('hidden');
        infoEstoque.innerHTML = '';
    }
    
    // Limpar carrinho também
    carrinhoVendas = [];
    atualizarCarrinho();
    
    calcularVenda();
}

// ============================================
// DASHBOARD
// ============================================

let chartUltimos7Dias = null;
let chartTopProdutos = null;

async function atualizarDashboardKPIsEGraficos() {
    const elFaturamento = document.getElementById('kpiFaturamento');
    const elTotalVendas = document.getElementById('kpiTotalVendas');
    const elTicketMedio = document.getElementById('kpiTicketMedio');
    const canvas7 = document.getElementById('chartUltimos7Dias');
    const canvasTop = document.getElementById('chartTopProdutos');
    if (!elFaturamento || !canvas7) return;
    try {
        const r = await fetch('/api/dashboard', { credentials: 'same-origin' });
        if (r.status === 401) { window.location.href = '/login'; return; }
        if (!r.ok) throw new Error('Erro ao carregar dashboard');
        const d = await r.json();
        const resumo = d.resumo || {};
        elFaturamento.textContent = (resumo.faturamentoMes ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
        elTotalVendas.textContent = (resumo.totalVendas ?? 0).toLocaleString('pt-BR');
        elTicketMedio.textContent = (resumo.ticketMedio ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
        const ultimos7 = d.ultimos7Dias || [];
        const topProd = d.topProdutos || [];
        if (typeof Chart !== 'undefined') {
            if (chartUltimos7Dias) { chartUltimos7Dias.destroy(); chartUltimos7Dias = null; }
            if (chartTopProdutos) { chartTopProdutos.destroy(); chartTopProdutos = null; }
            chartUltimos7Dias = new Chart(canvas7, {
                type: 'line',
                data: {
                    labels: ultimos7.map(x => x.label),
                    datasets: [{
                        label: 'Valor (R$)',
                        data: ultimos7.map(x => x.valor),
                        borderColor: '#2d5a27',
                        backgroundColor: 'rgba(45, 90, 39, 0.1)',
                        fill: true,
                        tension: 0.3
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                        y: { beginAtZero: true, ticks: { callback: v => 'R$ ' + v.toLocaleString('pt-BR') } }
                    }
                }
            });
            const cores = ['#2d5a27', '#4a7c3a', '#6b8e23', '#8fbc8f', '#9acd32', '#adff2f', '#7cfc00', '#00fa9a', '#3cb371', '#2e8b57'];
            chartTopProdutos = new Chart(canvasTop, {
                type: 'doughnut',
                data: {
                    labels: topProd.map(x => x.label),
                    datasets: [{
                        data: topProd.map(x => x.valor),
                        backgroundColor: topProd.map((_, i) => cores[i % cores.length]),
                        borderWidth: 1
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { position: 'right' }
                    }
                }
            });
        }
    } catch (e) {
        console.warn('Dashboard KPIs/gráficos:', e);
    }
}

async function atualizarDashboard() {
    await atualizarDashboardKPIsEGraficos();
    await atualizarVendasPorCliente();
    await atualizarVolumePorProduto();
    await atualizarLucroPorMes();
    await atualizarEstoque();
    await atualizarValorTotalEstoque();
    await atualizarLucroTotal();
}

async function calcularLucroPorCliente() {
    const vendas = await Storage.getVendas();
    const produtos = await Storage.getProdutos();
    const clientes = await Storage.getClientes();
    
    // Estrutura para armazenar dados por cliente
    const dadosPorCliente = {};
    
    // Inicializar estrutura para cada cliente
    clientes.forEach(cliente => {
        dadosPorCliente[cliente.id] = {
            nome: cliente.nome,
            totalVendas: 0,
            lucroTotal: 0
        };
    });
    
    // Processar cada venda
    vendas.forEach(venda => {
        const clienteId = venda.clienteId;
        
        // Se o cliente não existe mais, criar entrada temporária
        if (!dadosPorCliente[clienteId]) {
            const cliente = clientes.find(c => c.id === clienteId);
            dadosPorCliente[clienteId] = {
                nome: cliente ? cliente.nome : 'Cliente não encontrado',
                totalVendas: 0,
                lucroTotal: 0
            };
        }
        
        // Somar total de vendas
        dadosPorCliente[clienteId].totalVendas += venda.totalVenda || 0;
        
        // Calcular lucro da venda
        let lucroVenda = 0;
        
        // Se a venda já tem lucro calculado, usar ele
        if (venda.lucro !== undefined && venda.lucro !== null && !isNaN(venda.lucro)) {
            lucroVenda = parseFloat(venda.lucro);
        } else {
            // Calcular lucro buscando preço de custo do produto
            const produtoEncontrado = produtos.find(p => p.nome === venda.produto);
            
            if (produtoEncontrado && venda.precoVenda && venda.quantidade) {
                const precoVenda = parseFloat(venda.precoVenda) || 0;
                const precoCusto = parseFloat(produtoEncontrado.precoCusto) || 0;
                const quantidade = parseInt(venda.quantidade) || 0;
                lucroVenda = (precoVenda - precoCusto) * quantidade;
            } else if (venda.precoVenda && venda.precoCusto && venda.quantidade) {
                // Fallback: usar preço de custo salvo na venda
                const precoVenda = parseFloat(venda.precoVenda) || 0;
                const precoCusto = parseFloat(venda.precoCusto) || 0;
                const quantidade = parseInt(venda.quantidade) || 0;
                lucroVenda = (precoVenda - precoCusto) * quantidade;
            }
        }
        
        dadosPorCliente[clienteId].lucroTotal += lucroVenda;
    });
    
    return dadosPorCliente;
}

// Variáveis globais para paginação do ranking de clientes
let todosClientesRanking = [];
let paginaAtualRanking = 1;
const itensPorPaginaRanking = 10;

async function atualizarVendasPorCliente() {
    const tabela = document.getElementById('tabelaVendasPorCliente');
    const tabelaTotal = document.getElementById('tabelaVendasPorClienteTotal');
    
    // Calcular dados por cliente
    const dadosPorCliente = await calcularLucroPorCliente();
    
    // Filtrar apenas clientes com vendas
    todosClientesRanking = Object.entries(dadosPorCliente)
        .filter(([_, dados]) => dados.totalVendas > 0)
        .map(([clienteId, dados]) => ({
            id: parseInt(clienteId),
            ...dados
        }));
    
    // Ordenar por total de vendas (decrescente)
    todosClientesRanking.sort((a, b) => b.totalVendas - a.totalVendas);
    
    // Resetar para primeira página
    paginaAtualRanking = 1;
    
    // Renderizar tabela paginada
    renderTabelaRanking(paginaAtualRanking);
}

function renderTabelaRanking(pagina) {
    const tabela = document.getElementById('tabelaVendasPorCliente');
    const tabelaTotal = document.getElementById('tabelaVendasPorClienteTotal');
    
    if (!tabela || !tabelaTotal) return;
    
    tabela.innerHTML = '';
    tabelaTotal.innerHTML = '';
    
    if (todosClientesRanking.length === 0) {
        tabela.innerHTML = '<tr><td colspan="3" class="px-4 py-4 text-center text-gray-500">Nenhuma venda registrada</td></tr>';
        document.getElementById('paginacaoRankingClientes').innerHTML = '';
        return;
    }
    
    // Calcular índices da página atual
    const totalPaginas = Math.ceil(todosClientesRanking.length / itensPorPaginaRanking);
    const inicio = (pagina - 1) * itensPorPaginaRanking;
    const fim = inicio + itensPorPaginaRanking;
    const clientesPagina = todosClientesRanking.slice(inicio, fim);
    
    // Calcular totais gerais (de todos os clientes, não apenas da página)
    let totalGeralVendas = 0;
    let totalGeralLucro = 0;
    todosClientesRanking.forEach(cliente => {
        totalGeralVendas += cliente.totalVendas;
        totalGeralLucro += cliente.lucroTotal;
    });
    
    // Criar linhas da tabela apenas para a página atual
    clientesPagina.forEach(cliente => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td class="px-4 py-3 whitespace-nowrap text-sm font-medium">
                <button onclick="abrirHistoricoCliente(${cliente.id})" class="text-green-600 hover:text-green-800 font-semibold hover:underline cursor-pointer" title="Ver histórico completo">
                    ${cliente.nome}
                </button>
            </td>
            <td class="px-4 py-3 whitespace-nowrap text-sm text-right font-semibold valor-destaque text-gray-900">${cliente.totalVendas.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
            <td class="px-4 py-3 whitespace-nowrap text-sm text-right font-semibold ${cliente.lucroTotal >= 0 ? 'lucro-positivo' : 'lucro-negativo'}">${cliente.lucroTotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
        `;
        tabela.appendChild(row);
    });
    
    // Adicionar linha de total geral
    const rowTotal = document.createElement('tr');
    rowTotal.innerHTML = `
        <td class="px-4 py-3 whitespace-nowrap text-sm font-bold text-gray-900">TOTAL GERAL</td>
        <td class="px-4 py-3 whitespace-nowrap text-sm text-right font-bold text-gray-900">${totalGeralVendas.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
        <td class="px-4 py-3 whitespace-nowrap text-sm text-right font-bold ${totalGeralLucro >= 0 ? 'text-green-600' : 'text-red-600'}">${totalGeralLucro.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
    `;
    tabelaTotal.appendChild(rowTotal);
    
    // Renderizar controles de paginação
    renderPaginacaoRanking(totalPaginas, pagina);
}

function renderPaginacaoRanking(totalPaginas, paginaAtual) {
    const container = document.getElementById('paginacaoRankingClientes');
    if (!container) return;
    
    if (totalPaginas <= 1) {
        container.innerHTML = '';
        return;
    }
    
    // Calcular quais páginas mostrar (máximo 7 botões visíveis)
    let inicioPaginas = Math.max(1, paginaAtual - 3);
    let fimPaginas = Math.min(totalPaginas, paginaAtual + 3);
    
    // Ajustar se estiver no início ou fim
    if (fimPaginas - inicioPaginas < 6) {
        if (inicioPaginas === 1) {
            fimPaginas = Math.min(totalPaginas, inicioPaginas + 6);
        } else if (fimPaginas === totalPaginas) {
            inicioPaginas = Math.max(1, fimPaginas - 6);
        }
    }
    
    let html = '';
    
    // Botão "Anterior"
    if (paginaAtual > 1) {
        html += `
            <button type="button" onclick="irParaPaginaRanking(${paginaAtual - 1})" class="px-3 py-1 border border-gray-300 rounded-md bg-white text-gray-700 hover:bg-gray-100 transition-all duration-300">
                <i class="fas fa-chevron-left"></i>
            </button>
        `;
    } else {
        html += `
            <button type="button" disabled class="px-3 py-1 border border-gray-200 rounded-md bg-gray-100 text-gray-400 cursor-not-allowed">
                <i class="fas fa-chevron-left"></i>
            </button>
        `;
    }
    
    // Botão "1" se não estiver visível
    if (inicioPaginas > 1) {
        html += `
            <button type="button" onclick="irParaPaginaRanking(1)" class="px-3 py-1 border border-gray-300 rounded-md bg-white text-gray-700 hover:bg-gray-100 transition-all duration-300">
                1
            </button>
        `;
        if (inicioPaginas > 2) {
            html += `<span class="px-2 text-gray-500">...</span>`;
        }
    }
    
    // Botões numéricos das páginas
    for (let i = inicioPaginas; i <= fimPaginas; i++) {
        if (i === paginaAtual) {
            // Página atual: destaque verde escuro
            html += `
                <button type="button" disabled class="px-3 py-1 border border-green-700 rounded-md bg-green-700 text-white font-semibold cursor-default">
                    ${i}
                </button>
            `;
        } else {
            html += `
                <button type="button" onclick="irParaPaginaRanking(${i})" class="px-3 py-1 border border-gray-300 rounded-md bg-white text-gray-700 hover:bg-gray-100 transition-all duration-300">
                    ${i}
                </button>
            `;
        }
    }
    
    // Botão última página se não estiver visível
    if (fimPaginas < totalPaginas) {
        if (fimPaginas < totalPaginas - 1) {
            html += `<span class="px-2 text-gray-500">...</span>`;
        }
        html += `
            <button type="button" onclick="irParaPaginaRanking(${totalPaginas})" class="px-3 py-1 border border-gray-300 rounded-md bg-white text-gray-700 hover:bg-gray-100 transition-all duration-300">
                ${totalPaginas}
            </button>
        `;
    }
    
    // Botão "Próximo"
    if (paginaAtual < totalPaginas) {
        html += `
            <button type="button" onclick="irParaPaginaRanking(${paginaAtual + 1})" class="px-3 py-1 border border-gray-300 rounded-md bg-white text-gray-700 hover:bg-gray-100 transition-all duration-300">
                <i class="fas fa-chevron-right"></i>
            </button>
        `;
    } else {
        html += `
            <button type="button" disabled class="px-3 py-1 border border-gray-200 rounded-md bg-gray-100 text-gray-400 cursor-not-allowed">
                <i class="fas fa-chevron-right"></i>
            </button>
        `;
    }
    
    // Informação de página atual
    html += `
        <span class="px-3 py-1 text-sm text-gray-600">
            Página ${paginaAtual} de ${totalPaginas} (${todosClientesRanking.length} cliente${todosClientesRanking.length !== 1 ? 's' : ''})
        </span>
    `;
    
    container.innerHTML = html;
}

function irParaPaginaRanking(pagina) {
    const totalPaginas = Math.ceil(todosClientesRanking.length / itensPorPaginaRanking);
    if (pagina < 1 || pagina > totalPaginas) return;
    paginaAtualRanking = pagina;
    renderTabelaRanking(pagina);
    // Scroll suave até a tabela
    const tabela = document.getElementById('tabelaVendasPorCliente');
    if (tabela) {
        tabela.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

async function atualizarVolumePorProduto() {
    const vendas = await Storage.getVendas();
    const produtos = await Storage.getProdutos();
    const tabela = document.getElementById('tabelaVolumePorProduto');
    
    // Agrupar vendas por produto (quantidade e lucro)
    const dadosPorProduto = {};
    
    vendas.forEach(venda => {
        const produto = venda.produto;
        
        if (!dadosPorProduto[produto]) {
            dadosPorProduto[produto] = {
                quantidade: 0,
                lucroTotal: 0
            };
        }
        
        // Somar quantidade
        dadosPorProduto[produto].quantidade += venda.quantidade || 0;
        
        // Calcular lucro da venda
        let lucroVenda = 0;
        
        // Se a venda já tem lucro calculado, usar ele
        if (venda.lucro !== undefined && venda.lucro !== null && !isNaN(venda.lucro)) {
            lucroVenda = parseFloat(venda.lucro);
        } else {
            // Calcular lucro buscando preço de custo do produto
            const produtoEncontrado = produtos.find(p => p.nome === venda.produto);
            
            if (produtoEncontrado && venda.precoVenda && venda.quantidade) {
                const precoVenda = parseFloat(venda.precoVenda) || 0;
                const precoCusto = parseFloat(produtoEncontrado.precoCusto) || 0;
                const quantidade = parseInt(venda.quantidade) || 0;
                lucroVenda = (precoVenda - precoCusto) * quantidade;
            } else if (venda.precoVenda && venda.precoCusto && venda.quantidade) {
                // Fallback: usar preço de custo salvo na venda
                const precoVenda = parseFloat(venda.precoVenda) || 0;
                const precoCusto = parseFloat(venda.precoCusto) || 0;
                const quantidade = parseInt(venda.quantidade) || 0;
                lucroVenda = (precoVenda - precoCusto) * quantidade;
            }
        }
        
        dadosPorProduto[produto].lucroTotal += lucroVenda;
    });
    
    tabela.innerHTML = '';
    
    if (Object.keys(dadosPorProduto).length === 0) {
        tabela.innerHTML = '<tr><td colspan="3" class="px-4 py-4 text-center text-gray-500">Nenhuma venda registrada</td></tr>';
        return;
    }
    
    // Ordenar por volume (decrescente)
    const sorted = Object.entries(dadosPorProduto)
        .sort((a, b) => b[1].quantidade - a[1].quantidade)
        .map(([produto, dados]) => ({ 
            produto, 
            quantidade: dados.quantidade,
            lucroTotal: dados.lucroTotal
        }));
    
    sorted.forEach(item => {
        const row = document.createElement('tr');
        // Calcular se o estoque está baixo (precisamos buscar o estoque do produto)
        // Por enquanto, não temos acesso direto ao estoque aqui, então não aplicamos cor vermelha
        row.innerHTML = `
            <td class="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900">
                <button onclick="abrirHistoricoProduto('${item.produto.replace(/'/g, "\\'")}')" class="text-green-600 hover:text-green-800 font-semibold hover:underline cursor-pointer" title="Ver histórico e destino do produto">
                    ${item.produto}
                </button>
            </td>
            <td class="px-4 py-3 whitespace-nowrap text-sm text-right font-semibold valor-destaque text-gray-900">${item.quantidade}</td>
            <td class="px-4 py-3 whitespace-nowrap text-sm text-right font-semibold ${item.lucroTotal >= 0 ? 'lucro-positivo' : 'lucro-negativo'}">${item.lucroTotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
        `;
        tabela.appendChild(row);
    });
}

async function atualizarLucroPorMes() {
    const tabela = document.getElementById('tabelaLucroPorMes');
    const tabelaTotal = document.getElementById('tabelaLucroPorMesTotal');
    if (!tabela || !tabelaTotal) return;

    tabela.innerHTML = '';
    tabelaTotal.innerHTML = '';

    let lucroPorMes = [];
    try {
        const r = await fetch('/api/dashboard', { credentials: 'same-origin' });
        if (r.status === 401) { window.location.href = '/login'; return; }
        if (!r.ok) throw new Error('Erro ao carregar dashboard');
        const d = await r.json();
        lucroPorMes = d.lucroPorMes || [];
    } catch (e) {
        console.warn('atualizarLucroPorMes:', e);
        tabela.innerHTML = '<tr><td colspan="4" class="px-4 py-4 text-center text-gray-500">Erro ao carregar dados</td></tr>';
        return;
    }

    if (lucroPorMes.length === 0) {
        tabela.innerHTML = '<tr><td colspan="4" class="px-4 py-4 text-center text-gray-500">Nenhuma venda registrada</td></tr>';
        return;
    }

    let totalGeralVendas = 0;
    let totalGeralLucro = 0;

    lucroPorMes.forEach(item => {
        let mesAno = item.mes_ano;
        if (!mesAno || mesAno === 'null' || mesAno === undefined) {
            mesAno = 'Data Desconhecida';
        } else {
            mesAno = String(mesAno);
        }
        const totalVendas = Number(item.totalVendas) || 0;
        const lucroTotal = Number(item.lucroTotal) || 0;
        totalGeralVendas += totalVendas;
        totalGeralLucro += lucroTotal;
        const margemLucro = totalVendas > 0 ? (lucroTotal / totalVendas) * 100 : 0;

        const row = document.createElement('tr');
        row.innerHTML = `
            <td class="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900">${mesAno}</td>
            <td class="px-4 py-3 whitespace-nowrap text-sm text-right font-semibold valor-destaque text-gray-900">${totalVendas.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
            <td class="px-4 py-3 whitespace-nowrap text-sm text-right font-semibold ${lucroTotal >= 0 ? 'lucro-positivo' : 'lucro-negativo'}">${lucroTotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
            <td class="px-4 py-3 whitespace-nowrap text-sm text-right font-semibold ${margemLucro >= 0 ? 'lucro-positivo' : 'lucro-negativo'}">${margemLucro.toFixed(2)}%</td>
        `;
        tabela.appendChild(row);
    });

    const margemLucroGeral = totalGeralVendas > 0 ? (totalGeralLucro / totalGeralVendas) * 100 : 0;
    const rowTotal = document.createElement('tr');
    rowTotal.innerHTML = `
        <td class="px-4 py-3 whitespace-nowrap text-sm font-bold text-gray-900">TOTAL GERAL</td>
        <td class="px-4 py-3 whitespace-nowrap text-sm text-right font-bold text-gray-900">${totalGeralVendas.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
        <td class="px-4 py-3 whitespace-nowrap text-sm text-right font-bold ${totalGeralLucro >= 0 ? 'text-green-600' : 'text-red-600'}">${totalGeralLucro.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
        <td class="px-4 py-3 whitespace-nowrap text-sm text-right font-bold ${margemLucroGeral >= 0 ? 'text-green-600' : 'text-red-600'}">${margemLucroGeral.toFixed(2)}%</td>
    `;
    tabelaTotal.appendChild(rowTotal);
}

// ============================================
// CONTROLE DE ESTOQUE
// ============================================

async function atualizarEstoque() {
    const produtos = await Storage.getProdutos();
    const vendas = await Storage.getVendas();
    const tabela = document.getElementById('tabelaEstoque');
    
    // Agrupar entradas por nome do produto (chave única)
    const entradasPorProduto = {};
    const precoCustoPorProduto = {};
    
    produtos.forEach(produto => {
        const nomeProduto = produto.nome;
        if (!entradasPorProduto[nomeProduto]) {
            entradasPorProduto[nomeProduto] = 0;
            // Usar o preço de custo mais recente ou calcular média ponderada
            precoCustoPorProduto[nomeProduto] = produto.precoCusto;
        }
        entradasPorProduto[nomeProduto] += produto.quantidade;
        // Atualizar preço de custo (usar o mais recente)
        precoCustoPorProduto[nomeProduto] = produto.precoCusto;
    });
    
    // Agrupar vendas por nome do produto
    const vendasPorProduto = {};
    
    vendas.forEach(venda => {
        const nomeProduto = venda.produto;
        if (!vendasPorProduto[nomeProduto]) {
            vendasPorProduto[nomeProduto] = 0;
        }
        vendasPorProduto[nomeProduto] += venda.quantidade;
    });
    
    // Calcular estoque para cada produto
    const estoquePorProduto = [];
    
    // Processar produtos que têm entrada
    Object.keys(entradasPorProduto).forEach(nomeProduto => {
        const totalEntrado = entradasPorProduto[nomeProduto];
        const totalVendido = vendasPorProduto[nomeProduto] || 0;
        const saldoEstoque = totalEntrado - totalVendido;
        
        estoquePorProduto.push({
            produto: nomeProduto,
            totalEntrado: totalEntrado,
            totalVendido: totalVendido,
            saldoEstoque: saldoEstoque,
            precoCusto: precoCustoPorProduto[nomeProduto]
        });
    });
    
    // Ordenar por saldo (menor primeiro para destacar estoques baixos)
    estoquePorProduto.sort((a, b) => a.saldoEstoque - b.saldoEstoque);
    
    tabela.innerHTML = '';
    
    if (estoquePorProduto.length === 0) {
        tabela.innerHTML = '<tr><td colspan="5" class="px-4 py-4 text-center text-gray-500">Nenhum produto cadastrado</td></tr>';
        return;
    }
    
    estoquePorProduto.forEach(item => {
        const row = document.createElement('tr');
        const estoqueBaixo = item.saldoEstoque <= ESTOQUE_BAIXO_LIMITE;
        const estoqueNegativo = item.saldoEstoque < 0;
        
        // Aplicar estilo baseado no estoque
        let rowClass = '';
        let statusText = '';
        let statusClass = '';
        
        if (estoqueNegativo) {
            rowClass = 'bg-red-100';
            statusText = '⚠️ Estoque Negativo';
            statusClass = 'text-red-700 font-bold';
        } else if (estoqueBaixo) {
            rowClass = 'bg-red-50';
            statusText = '🔴 Estoque Baixo';
            statusClass = 'text-red-600 font-semibold';
        } else {
            statusText = '✅ Normal';
            statusClass = 'text-green-600';
        }
        
        row.className = rowClass;
        row.innerHTML = `
            <td class="px-4 py-3 whitespace-nowrap text-sm font-medium ${estoqueBaixo || estoqueNegativo ? 'text-red-900' : 'text-gray-900'}">
                <button onclick="abrirHistoricoProduto('${item.produto}')" class="text-green-600 hover:text-green-800 font-semibold hover:underline cursor-pointer" title="Ver histórico e destino do produto">
                    ${item.produto}
                </button>
            </td>
            <td class="px-4 py-3 whitespace-nowrap text-sm text-gray-900">${item.totalEntrado}</td>
            <td class="px-4 py-3 whitespace-nowrap text-sm text-gray-900">${item.totalVendido}</td>
            <td class="px-4 py-3 whitespace-nowrap text-sm font-bold ${estoqueNegativo ? 'text-red-700' : estoqueBaixo ? 'text-red-600' : 'text-gray-900'}">${item.saldoEstoque}</td>
            <td class="px-4 py-3 whitespace-nowrap text-sm ${statusClass}">${statusText}</td>
        `;
        tabela.appendChild(row);
    });
}

async function atualizarValorTotalEstoque() {
    const produtos = await Storage.getProdutos();
    const vendas = await Storage.getVendas();
    
    // Agrupar entradas por nome do produto e calcular preço médio ponderado
    const entradasPorProduto = {};
    const precoCustoMedioPorProduto = {}; // { nomeProduto: { totalValor: 0, totalQuantidade: 0 } }
    
    produtos.forEach(produto => {
        const nomeProduto = produto.nome;
        if (!entradasPorProduto[nomeProduto]) {
            entradasPorProduto[nomeProduto] = 0;
            precoCustoMedioPorProduto[nomeProduto] = { totalValor: 0, totalQuantidade: 0 };
        }
        entradasPorProduto[nomeProduto] += produto.quantidade;
        // Acumular para calcular média ponderada
        precoCustoMedioPorProduto[nomeProduto].totalValor += produto.precoCusto * produto.quantidade;
        precoCustoMedioPorProduto[nomeProduto].totalQuantidade += produto.quantidade;
    });
    
    // Agrupar vendas por nome do produto
    const vendasPorProduto = {};
    
    vendas.forEach(venda => {
        const nomeProduto = venda.produto;
        if (!vendasPorProduto[nomeProduto]) {
            vendasPorProduto[nomeProduto] = 0;
        }
        vendasPorProduto[nomeProduto] += venda.quantidade;
    });
    
    // Calcular valor total investido em estoque usando preço médio ponderado
    let valorTotalInvestido = 0;
    
    Object.keys(entradasPorProduto).forEach(nomeProduto => {
        const totalEntrado = entradasPorProduto[nomeProduto];
        const totalVendido = vendasPorProduto[nomeProduto] || 0;
        const saldoEstoque = totalEntrado - totalVendido;
        
        // Só considerar produtos que ainda estão em estoque (saldo > 0)
        if (saldoEstoque > 0) {
            // Calcular preço médio ponderado
            const dados = precoCustoMedioPorProduto[nomeProduto];
            const precoCustoMedio = dados.totalQuantidade > 0 
                ? dados.totalValor / dados.totalQuantidade 
                : 0;
            
            valorTotalInvestido += precoCustoMedio * saldoEstoque;
        }
    });
    
    // Atualizar elemento na tela
    const elementoValor = document.getElementById('valorTotalEstoque');
    if (elementoValor) {
        elementoValor.textContent = valorTotalInvestido.toLocaleString('pt-BR', {
            style: 'currency',
            currency: 'BRL'
        });
    }
}

async function atualizarLucroTotal() {
    const vendas = await Storage.getVendas();
    
    // Calcular lucro total de todas as vendas
    let lucroTotal = 0;
    
    if (!vendas || vendas.length === 0) {
        lucroTotal = 0;
    } else {
        vendas.forEach(venda => {
            // Se a venda tem lucro calculado, usar ele
            if (venda.lucro !== undefined && venda.lucro !== null && !isNaN(venda.lucro)) {
                lucroTotal += parseFloat(venda.lucro);
            } else if (venda.precoVenda && venda.precoCusto && venda.quantidade) {
                // Calcular lucro para vendas antigas que não têm o campo lucro
                const precoVenda = parseFloat(venda.precoVenda) || 0;
                const precoCusto = parseFloat(venda.precoCusto) || 0;
                const quantidade = parseInt(venda.quantidade) || 0;
                const lucroCalculado = (precoVenda - precoCusto) * quantidade;
                lucroTotal += lucroCalculado;
            }
        });
    }
    
    // Atualizar elemento na tela
    const elementoLucro = document.getElementById('lucroTotal');
    if (elementoLucro) {
        // Formatar o valor
        const valorFormatado = lucroTotal.toLocaleString('pt-BR', {
            style: 'currency',
            currency: 'BRL'
        });
        
        elementoLucro.textContent = valorFormatado;
        
        // Adicionar cor baseada no valor (verde se positivo, vermelho se negativo)
        if (lucroTotal >= 0) {
            elementoLucro.style.color = '#1b5e20'; // Verde escuro
        } else {
            elementoLucro.style.color = '#c62828'; // Vermelho escuro
        }
    } else {
        // Se o elemento não existe, tentar novamente após um pequeno delay
        // (pode estar oculto quando a função é chamada)
        setTimeout(() => {
            const elementoLucroRetry = document.getElementById('lucroTotal');
            if (elementoLucroRetry) {
                const valorFormatado = lucroTotal.toLocaleString('pt-BR', {
                    style: 'currency',
                    currency: 'BRL'
                });
                elementoLucroRetry.textContent = valorFormatado;
                if (lucroTotal >= 0) {
                    elementoLucroRetry.style.color = '#1b5e20';
                } else {
                    elementoLucroRetry.style.color = '#c62828';
                }
            }
        }, 200);
    }
}

// ============================================
// UTILITÁRIOS
// ============================================

function formatarData(dataString) {
    if (dataString == null || dataString === '') return '-';
    const iso = typeof dataString === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dataString)
        ? dataString.slice(0, 10) + 'T00:00:00'
        : dataString;
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '-';
    return date.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}

// Função para lidar com importação de arquivo
function handleImportFile(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    if (confirm('Isso irá substituir todos os dados atuais pelos dados do arquivo importado. Deseja continuar?')) {
        Storage.importData(file).then(async () => {
            // Recarregar todas as seções
            await carregarClientes();
            await carregarProdutos();
            await carregarVendas();
            await atualizarDashboard();
            mostrarNotificacao('Dados importados com sucesso! A página será recarregada.', 'success');
            setTimeout(() => location.reload(), 2000);
        }).catch(() => {
            // Erro já foi tratado na função importData
        });
    }
    
    // Limpar o input para permitir importar o mesmo arquivo novamente
    event.target.value = '';
}

// Função para mostrar notificações
function mostrarNotificacao(mensagem, tipo = 'success') {
    const toast = document.getElementById('toastNotification');
    const icon = document.getElementById('toastIcon');
    const message = document.getElementById('toastMessage');
    
    if (!toast || !icon || !message) return;
    
    // Definir ícone e cor baseado no tipo
    const tipos = {
        success: { icon: '✅', color: 'border-green-500' },
        error: { icon: '❌', color: 'border-red-500' },
        warning: { icon: '⚠️', color: 'border-yellow-500' },
        info: { icon: 'ℹ️', color: 'border-blue-500' }
    };
    
    const config = tipos[tipo] || tipos.success;
    icon.textContent = config.icon;
    
    // Aplicar cor na borda do container interno
    const container = toast.querySelector('div');
    if (container) {
        container.className = `bg-white rounded-lg shadow-lg p-4 border-l-4 min-w-[300px] ${config.color}`;
    }
    
    message.textContent = mensagem;
    
    // Mostrar notificação
    toast.classList.remove('hidden');
    
    // Fechar automaticamente após 3 segundos
    setTimeout(() => {
        fecharNotificacao();
    }, 3000);
}

// Função para fechar notificação
function fecharNotificacao() {
    const toast = document.getElementById('toastNotification');
    if (toast) {
        toast.classList.add('hidden');
    }
}

// ============================================
// MÓDULO DE HISTÓRICO DE PRODUTO
// ============================================

let produtoHistoricoAtual = null;

async function abrirHistoricoProduto(nomeProduto) {
    console.log('Abrindo histórico do produto:', nomeProduto);
    
    const modal = document.getElementById('modalHistoricoProduto');
    const tabela = document.getElementById('tabelaHistoricoProduto');
    const nomeElement = document.getElementById('modalProdutoNome');
    const infoElement = document.getElementById('modalProdutoInfo');
    const avisoElement = document.getElementById('modalProdutoAviso');
    
    if (!modal) {
        console.error('Modal de histórico de produto não encontrado');
        return;
    }
    
    produtoHistoricoAtual = nomeProduto;
    
    // Buscar informações do produto
    const produtos = await Storage.getProdutos();
    const produtoEncontrado = produtos.find(p => p.nome === nomeProduto);
    
    // Preencher cabeçalho do modal
    nomeElement.textContent = nomeProduto || 'Produto não encontrado';
    
    if (produtoEncontrado) {
        const marca = produtoEncontrado.marca || 'N/A';
        const precoCusto = (produtoEncontrado.precoCusto || 0).toLocaleString('pt-BR', {
            style: 'currency',
            currency: 'BRL'
        });
        infoElement.textContent = `Marca: ${marca} | Preço de Custo: ${precoCusto}`;
    } else {
        infoElement.textContent = 'Informações não disponíveis';
    }
    
    // Mostrar modal
    modal.classList.remove('hidden');
    
    // Mostrar loading
    tabela.innerHTML = '<tr><td colspan="6" class="px-4 py-4 text-center text-gray-500">Carregando histórico...</td></tr>';
    
    // Carregar histórico do produto
    await carregarHistoricoProduto(nomeProduto);
}

function fecharModalHistoricoProduto() {
    const modal = document.getElementById('modalHistoricoProduto');
    if (modal) {
        modal.classList.add('hidden');
    }
    produtoHistoricoAtual = null;
    window.vendasHistoricoProduto = null;
}

async function carregarHistoricoProduto(nomeProduto) {
    try {
        // Buscar vendas do produto via API
        const response = await fetch(`/api/produtos/historico?nome=${encodeURIComponent(nomeProduto)}`, { credentials: 'same-origin' });
        if (response.status === 401) { window.location.href = '/login'; return; }
        if (!response.ok) {
            throw new Error('Erro ao carregar histórico');
        }
        
        const dados = await response.json();
        console.log('Dados do produto:', dados);
        
        const vendas = dados.vendas || [];
        const resumo = dados.resumo || {};
        
        // Armazenar vendas para uso posterior
        window.vendasHistoricoProduto = vendas;
        
        // Atualizar resumo de estoque
        atualizarResumoProduto(resumo);
        
        // Verificar se está esgotado e mostrar aviso
        const avisoElement = document.getElementById('modalProdutoAviso');
        if (resumo.saldoEstoque <= 0) {
            avisoElement.classList.remove('hidden');
            avisoElement.innerHTML = `
                <div class="bg-red-100 border-l-4 border-red-600 p-3 rounded">
                    <p class="text-red-800 font-bold">⚠️ LOTE ESGOTADO</p>
                    <p class="text-red-700 text-sm">Este produto não possui mais unidades em estoque.</p>
                </div>
            `;
        } else {
            avisoElement.classList.add('hidden');
        }
        
        // Renderizar tabela de vendas
        renderizarHistoricoProduto(vendas);
        
        // Calcular e exibir totais
        calcularTotaisProduto(vendas);
        
    } catch (error) {
        console.error('Erro ao carregar histórico do produto:', error);
        const tabela = document.getElementById('tabelaHistoricoProduto');
        tabela.innerHTML = '<tr><td colspan="6" class="px-4 py-4 text-center text-red-500">Erro ao carregar histórico do produto</td></tr>';
        mostrarNotificacao('Erro ao carregar histórico: ' + error.message, 'error');
    }
}

function atualizarResumoProduto(resumo) {
    document.getElementById('totalCompradoProduto').textContent = resumo.totalEntrado || 0;
    document.getElementById('totalVendidoProduto').textContent = resumo.totalVendido || 0;
    document.getElementById('saldoEstoqueProduto').textContent = resumo.saldoEstoque || 0;
    
    // Destacar saldo se estiver zerado
    const saldoElement = document.getElementById('saldoEstoqueProduto');
    if (resumo.saldoEstoque <= 0) {
        saldoElement.classList.add('text-red-600');
    } else {
        saldoElement.classList.remove('text-red-600');
    }
}

function renderizarHistoricoProduto(vendas) {
    const tabela = document.getElementById('tabelaHistoricoProduto');
    
    if (!vendas || vendas.length === 0) {
        tabela.innerHTML = '<tr><td colspan="6" class="px-4 py-4 text-center text-gray-500">Nenhuma venda encontrada para este produto</td></tr>';
        return;
    }
    
    // Ordenar por data (mais recente primeiro)
    vendas.sort((a, b) => {
        const dataA = new Date(a.data || 0);
        const dataB = new Date(b.data || 0);
        return dataB - dataA;
    });
    
    tabela.innerHTML = '';
    
    vendas.forEach((venda, index) => {
        const row = document.createElement('tr');
        row.className = index % 2 === 0 ? 'bg-white hover:bg-gray-50' : 'bg-gray-50 hover:bg-gray-100';
        
        row.innerHTML = `
            <td class="px-4 py-3 whitespace-nowrap text-sm text-gray-900">${formatarData(venda.data || '')}</td>
            <td class="px-4 py-3 whitespace-nowrap text-sm text-gray-900">${venda.clienteNome || 'Cliente não encontrado'}</td>
            <td class="px-4 py-3 whitespace-nowrap text-sm text-gray-900">${venda.nf || ''}</td>
            <td class="px-4 py-3 whitespace-nowrap text-sm text-right text-gray-900">${venda.quantidade || 0}</td>
            <td class="px-4 py-3 whitespace-nowrap text-sm text-right font-semibold text-gray-900">${(venda.precoVenda || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
            <td class="px-4 py-3 whitespace-nowrap text-sm text-right font-semibold ${(venda.lucro || 0) >= 0 ? 'text-green-600' : 'text-red-600'}">${(venda.lucro || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
        `;
        tabela.appendChild(row);
    });
}

function calcularTotaisProduto(vendas) {
    let totalFaturamento = 0;
    let lucroTotal = 0;
    
    vendas.forEach(venda => {
        const totalVenda = parseFloat(venda.totalVenda || 0);
        const lucro = parseFloat(venda.lucro || 0);
        totalFaturamento += totalVenda;
        lucroTotal += lucro;
    });
    
    document.getElementById('totalFaturamentoProduto').textContent = totalFaturamento.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    });
    
    document.getElementById('lucroTotalProduto').textContent = lucroTotal.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    });
}

// Fechar modal ao clicar fora
document.addEventListener('click', (e) => {
    const modal = document.getElementById('modalHistoricoProduto');
    if (modal && !modal.classList.contains('hidden')) {
        const modalContent = modal.querySelector('div');
        if (modalContent && !modalContent.contains(e.target) && e.target === modal) {
            fecharModalHistoricoProduto();
        }
    }
});

// ============================================
// MÓDULO DE HISTÓRICO DE CLIENTE
// ============================================

let clienteHistoricoAtual = null;

async function abrirHistoricoCliente(clienteId) {
    console.log('Abrindo histórico do cliente:', clienteId);
    
    const modal = document.getElementById('modalHistoricoCliente');
    const tabela = document.getElementById('tabelaHistoricoCliente');
    const nomeElement = document.getElementById('modalClienteNome');
    const infoElement = document.getElementById('modalClienteInfo');
    const filtroAno = document.getElementById('filtroAnoHistorico');
    
    if (!modal) {
        console.error('Modal de histórico não encontrado');
        return;
    }
    
    // Buscar dados do cliente
    const clientes = await Storage.getClientes();
    const cliente = clientes.find(c => c.id === clienteId);
    
    if (!cliente) {
        mostrarNotificacao('Cliente não encontrado', 'error');
        return;
    }
    
    clienteHistoricoAtual = cliente;
    
    // Preencher cabeçalho do modal
    nomeElement.textContent = cliente.nome;
    infoElement.textContent = `CNPJ: ${cliente.cnpj || 'N/A'} | Cidade: ${cliente.cidade || 'N/A'}`;
    
    // Mostrar modal
    modal.classList.remove('hidden');
    
    // Mostrar loading
    tabela.innerHTML = '<tr><td colspan="6" class="px-4 py-4 text-center text-gray-500">Carregando histórico...</td></tr>';
    
    // Carregar vendas do cliente
    await carregarHistoricoCliente(clienteId);
    
    // Configurar filtro de ano (apenas uma vez)
    if (!filtroAno.hasAttribute('data-listener-added')) {
        filtroAno.setAttribute('data-listener-added', 'true');
        filtroAno.addEventListener('change', () => {
            const anoSelecionado = filtroAno.value;
            filtrarHistoricoPorAno(anoSelecionado);
        });
    }
}

function fecharModalHistoricoCliente() {
    const modal = document.getElementById('modalHistoricoCliente');
    if (modal) {
        modal.classList.add('hidden');
    }
    clienteHistoricoAtual = null;
    window.vendasHistoricoCliente = null;
}

// Fechar modal ao clicar fora
document.addEventListener('click', (e) => {
    const modal = document.getElementById('modalHistoricoCliente');
    if (modal && !modal.classList.contains('hidden')) {
        const modalContent = modal.querySelector('div');
        if (modalContent && !modalContent.contains(e.target) && e.target === modal) {
            fecharModalHistoricoCliente();
        }
    }
});

async function carregarHistoricoCliente(clienteId) {
    try {
        // Buscar vendas do cliente via API
        const response = await fetch(`/api/clientes/${clienteId}/vendas`, { credentials: 'same-origin' });
        if (response.status === 401) { window.location.href = '/login'; return; }
        if (!response.ok) {
            throw new Error('Erro ao carregar histórico');
        }
        
        const vendas = await response.json();
        console.log('Vendas do cliente:', vendas);
        
        // Armazenar vendas para filtro
        window.vendasHistoricoCliente = vendas;
        
        // Preencher filtro de ano
        preencherFiltroAno(vendas);
        
        // Renderizar tabela
        renderizarHistoricoCliente(vendas);
        
        // Calcular e exibir resumo
        calcularResumoHistorico(vendas);
        
    } catch (error) {
        console.error('Erro ao carregar histórico:', error);
        const tabela = document.getElementById('tabelaHistoricoCliente');
        tabela.innerHTML = '<tr><td colspan="6" class="px-4 py-4 text-center text-red-500">Erro ao carregar histórico do cliente</td></tr>';
        mostrarNotificacao('Erro ao carregar histórico: ' + error.message, 'error');
    }
}

function preencherFiltroAno(vendas) {
    const filtroAno = document.getElementById('filtroAnoHistorico');
    if (!filtroAno) return;
    
    // Obter anos únicos das vendas
    const anos = new Set();
    vendas.forEach(venda => {
        if (venda.data) {
            const ano = new Date(venda.data).getFullYear();
            anos.add(ano);
        }
    });
    
    // Ordenar anos (mais recente primeiro)
    const anosOrdenados = Array.from(anos).sort((a, b) => b - a);
    
    // Limpar e preencher select
    filtroAno.innerHTML = '<option value="todos">Todos os Anos</option>';
    anosOrdenados.forEach(ano => {
        const option = document.createElement('option');
        option.value = ano;
        option.textContent = ano;
        filtroAno.appendChild(option);
    });
    
    // Selecionar ano atual por padrão
    const anoAtual = new Date().getFullYear();
    if (anosOrdenados.includes(anoAtual)) {
        filtroAno.value = anoAtual;
    }
}

function filtrarHistoricoPorAno(ano) {
    const vendas = window.vendasHistoricoCliente || [];
    
    let vendasFiltradas = vendas;
    if (ano !== 'todos') {
        vendasFiltradas = vendas.filter(venda => {
            if (!venda.data) return false;
            const anoVenda = new Date(venda.data).getFullYear();
            return anoVenda === parseInt(ano);
        });
    }
    
    renderizarHistoricoCliente(vendasFiltradas);
    calcularResumoHistorico(vendasFiltradas);
}

function renderizarHistoricoCliente(vendas) {
    const tabela = document.getElementById('tabelaHistoricoCliente');
    
    if (!vendas || vendas.length === 0) {
        tabela.innerHTML = '<tr><td colspan="6" class="px-4 py-4 text-center text-gray-500">Nenhuma venda encontrada</td></tr>';
        return;
    }
    
    // Ordenar por data (mais recente primeiro)
    vendas.sort((a, b) => {
        const dataA = new Date(a.data || 0);
        const dataB = new Date(b.data || 0);
        return dataB - dataA;
    });
    
    tabela.innerHTML = '';
    
    vendas.forEach((venda, index) => {
        const row = document.createElement('tr');
        row.className = index % 2 === 0 ? 'bg-white hover:bg-gray-50' : 'bg-gray-50 hover:bg-gray-100';
        
        row.innerHTML = `
            <td class="px-4 py-3 whitespace-nowrap text-sm text-gray-900">${formatarData(venda.data || '')}</td>
            <td class="px-4 py-3 whitespace-nowrap text-sm text-gray-900">${venda.nf || ''}</td>
            <td class="px-4 py-3 whitespace-nowrap text-sm text-gray-900">${venda.produto || ''}</td>
            <td class="px-4 py-3 whitespace-nowrap text-sm text-right text-gray-900">${venda.quantidade || 0}</td>
            <td class="px-4 py-3 whitespace-nowrap text-sm text-right font-semibold text-gray-900">${(venda.totalVenda || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
            <td class="px-4 py-3 whitespace-nowrap text-sm text-right font-semibold ${(venda.lucro || 0) >= 0 ? 'text-green-600' : 'text-red-600'}">${(venda.lucro || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
        `;
        tabela.appendChild(row);
    });
}

function calcularResumoHistorico(vendas) {
    let totalComprado = 0;
    let lucroTotal = 0;
    
    vendas.forEach(venda => {
        totalComprado += parseFloat(venda.totalVenda || 0);
        lucroTotal += parseFloat(venda.lucro || 0);
    });
    
    document.getElementById('totalCompradoCliente').textContent = totalComprado.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    });
    
    document.getElementById('lucroTotalCliente').textContent = lucroTotal.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    });
}

// ============================================
// INICIALIZAÇÃO
// ============================================

document.addEventListener('DOMContentLoaded', async () => {
    console.log('🚀 Inicializando sistema...');
    
    // Event listeners
    const formCliente = document.getElementById('formCliente');
    const formProduto = document.getElementById('formProduto');
    const formVenda = document.getElementById('formVenda');
    
    console.log('Formulários encontrados:', {
        cliente: !!formCliente,
        produto: !!formProduto,
        venda: !!formVenda
    });
    
    if (formCliente) {
        formCliente.addEventListener('submit', (e) => {
            console.log('Submit do formulário de cliente detectado!');
            salvarCliente(e);
        });
        console.log('✅ Event listener de cliente adicionado');
    } else {
        console.error('❌ Formulário de cliente não encontrado!');
    }

    const selectAllClientes = document.getElementById('clientesSelectAll');
    if (selectAllClientes) {
        selectAllClientes.addEventListener('change', (e) => {
            const marcado = e.target.checked;
            document.querySelectorAll('.client-checkbox').forEach(cb => {
                cb.checked = marcado;
            });
            atualizarBotaoExcluirClientes();
        });
    }

    const btnExcluirClientesSelecionados = document.getElementById('btnExcluirClientesSelecionados');
    if (btnExcluirClientesSelecionados) {
        btnExcluirClientesSelecionados.addEventListener('click', excluirClientesSelecionados);
    }

    const buscaClientes = document.getElementById('buscaClientes');
    if (buscaClientes) {
        buscaClientes.addEventListener('input', (e) => {
            carregarClientes(e.target.value);
        });
    }

    const selectAllVendas = document.getElementById('vendasSelectAll');
    if (selectAllVendas) {
        selectAllVendas.addEventListener('change', (e) => {
            const marcado = e.target.checked;
            document.querySelectorAll('.venda-checkbox').forEach(cb => {
                cb.checked = marcado;
            });
            atualizarBotaoExcluirVendas();
        });
    }

    const btnExcluirVendasSelecionadas = document.getElementById('btnExcluirVendasSelecionadas');
    if (btnExcluirVendasSelecionadas) {
        btnExcluirVendasSelecionadas.addEventListener('click', excluirVendasSelecionadas);
    }

    const selectAllProdutos = document.getElementById('produtosSelectAll');
    if (selectAllProdutos) {
        selectAllProdutos.addEventListener('change', (e) => {
            const marcado = e.target.checked;
            document.querySelectorAll('.produto-checkbox').forEach(cb => {
                cb.checked = marcado;
            });
            atualizarBotaoExcluirProdutos();
        });
    }

    const btnExcluirProdutosSelecionados = document.getElementById('btnExcluirProdutosSelecionados');
    if (btnExcluirProdutosSelecionados) {
        btnExcluirProdutosSelecionados.addEventListener('click', excluirProdutosSelecionados);
    }
    
    if (formProduto) {
        formProduto.addEventListener('submit', (e) => {
            console.log('Submit do formulário de produto detectado!');
            salvarProduto(e);
        });
        console.log('✅ Event listener de produto adicionado');
    } else {
        console.error('❌ Formulário de produto não encontrado!');
    }
    
    if (formVenda) {
        // Prevenir submit padrão - agora usamos carrinho
        formVenda.addEventListener('submit', (e) => {
            e.preventDefault();
            console.log('Submit do formulário de venda bloqueado - use "Adicionar ao Carrinho"');
        });
        console.log('✅ Event listener de venda adicionado (bloqueado para usar carrinho)');
    } else {
        console.error('❌ Formulário de venda não encontrado!');
    }
    
    // Máscara CNPJ
    document.getElementById('clienteCNPJ').addEventListener('input', (e) => {
        aplicarMascaraCNPJ(e.target);
    });
    
    // Adaptar formulário quando o tipo mudar
    document.getElementById('produtoTipo').addEventListener('change', adaptarFormularioPorTipo);
    
    // Atualizar composição de produto
    document.getElementById('produtoNacionalidade').addEventListener('change', atualizarComposicaoProduto);
    document.getElementById('produtoMarca').addEventListener('input', atualizarComposicaoProduto);
    document.getElementById('produtoTamanho').addEventListener('change', atualizarComposicaoProduto);
    document.getElementById('produtoDataChegada').addEventListener('change', atualizarComposicaoProduto);
    document.getElementById('produtoDataChegada').addEventListener('input', atualizarComposicaoProduto);
    
    // Inicializar formulário com tipo padrão (ALHO)
    adaptarFormularioPorTipo();
    // Formatação de moeda em tempo real
    const campoPrecoCusto = document.getElementById('produtoPrecoCusto');
    if (campoPrecoCusto) {
        campoPrecoCusto.addEventListener('input', formatarMoedaInput);
        campoPrecoCusto.addEventListener('input', calcularTotalProduto);
    }
    
    document.getElementById('produtoQuantidade').addEventListener('input', calcularTotalProduto);
    
    // Calcular venda
    // Formatação de moeda em tempo real
    const campoPrecoVenda = document.getElementById('vendaPrecoVenda');
    if (campoPrecoVenda) {
        campoPrecoVenda.addEventListener('input', formatarMoedaInput);
        campoPrecoVenda.addEventListener('input', () => calcularVenda());
    }
    
    document.getElementById('vendaQuantidade').addEventListener('input', () => calcularVenda());
    document.getElementById('vendaProduto').addEventListener('change', async () => {
        await calcularVenda();
        await atualizarInfoEstoque();
    });
    
    // Data padrão
    document.getElementById('produtoDataChegada').value = new Date().toISOString().split('T')[0];
    document.getElementById('vendaData').value = new Date().toISOString().split('T')[0];
    atualizarComposicaoProduto();
    
    await verificarServidor();
    
    // Usuário logado: /api/me (role, username) para RBAC e UI
    try {
        const me = await fetch('/api/me', { credentials: 'same-origin' }).then(r => {
            if (r.status === 401) { window.location.href = '/login'; return null; }
            return r.ok ? r.json() : null;
        });
        if (me) {
            window.userRole = (me.role || 'editor').toLowerCase();
            window.userName = me.username || '';
            const navAdmin = document.getElementById('navAdmin');
            if (navAdmin && window.userRole === 'admin') navAdmin.classList.remove('hidden');
            if (window.userRole === 'viewer') {
                document.querySelectorAll('[data-viewer-hide]').forEach(el => { el.style.display = 'none'; });
            }
        }
    } catch (e) {
        console.warn('Não foi possível carregar /api/me:', e);
    }
    
    // Garantir que showSection está disponível globalmente
    if (typeof window.showSection === 'undefined') {
        console.error('❌ showSection não está definida!');
    } else {
        console.log('✅ showSection está disponível');
    }
    
    // Mostrar seção de clientes por padrão
    if (window.showSection) {
        window.showSection('clientes');
    } else {
        // Fallback: mostrar manualmente
        document.querySelectorAll('.section-content').forEach(s => s.classList.add('hidden'));
        const clientesSection = document.getElementById('clientes');
        if (clientesSection) {
            clientesSection.classList.remove('hidden');
        }
    }
    
    // Carregar dados iniciais
    await carregarClientes();
    setupImportarArquivo();
    setupImportarProdutos();
    setupImportarVendas();
    
    console.log('✅ Sistema inicializado com sucesso!');
});

// Verificar se o servidor está rodando
async function verificarServidor() {
    try {
        const response = await fetch('/api/health');
        if (response.ok) {
            console.log('✅ Servidor conectado');
            mostrarNotificacao('✅ Conectado ao servidor', 'success');
        }
    } catch (error) {
        console.warn('⚠️ Servidor não encontrado. Certifique-se de que o servidor está rodando (python app.py)');
        mostrarNotificacao('⚠️ Servidor não encontrado. Verifique se está rodando (python app.py)', 'warning');
    }
}

// ============================================
// MÓDULO DE GERAÇÃO DE RECIBO
// ============================================

// Dados das empresas
const dadosEmpresas = {
    PATY: {
        razaoSocial: 'PATY COMÉRCIO E DISTRIBUIÇÃO LTDA',
        cnpj: '12.345.678/0001-90',
        endereco: 'Rua das Flores, 123 - Centro - São Paulo/SP - CEP: 01234-567'
    },
    DESTAK: {
        razaoSocial: 'DESTAK LOGÍSTICA E TRANSPORTES LTDA',
        cnpj: '98.765.432/0001-10',
        endereco: 'Av. Principal, 456 - Bairro Industrial - São Paulo/SP - CEP: 01234-890'
    }
};

// Função para converter número para extenso
function numeroParaExtenso(valor) {
    const unidades = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove'];
    const dezenas = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
    const especiais = ['dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
    const centenas = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];

    if (valor === 0) return 'Zero reais';

    let reaisInt = Math.floor(valor);
    let centavos = Math.round((valor % 1) * 100);

    function converterGrupo(num) {
        if (num === 0) return '';
        
        let numStr = num.toString().padStart(3, '0');
        let c = parseInt(numStr[0]);
        let d = parseInt(numStr[1]);
        let u = parseInt(numStr[2]);
        let resultado = '';

        // Centenas
        if (c > 0) {
            if (c === 1 && d === 0 && u === 0) {
                resultado = 'cem';
            } else {
                resultado = centenas[c];
            }
        }

        // Dezenas e unidades
        if (d === 1) {
            if (resultado) resultado += ' e ';
            resultado += especiais[u];
        } else {
            if (d > 1) {
                if (resultado) resultado += ' e ';
                resultado += dezenas[d];
            }
            if (u > 0) {
                if (resultado) resultado += ' e ';
                resultado += unidades[u];
            }
        }

        return resultado;
    }

    let extenso = '';

    // Milhares
    if (reaisInt >= 1000) {
        let milhares = Math.floor(reaisInt / 1000);
        let resto = reaisInt % 1000;
        
        let milharesExtenso = converterGrupo(milhares);
        if (milharesExtenso) {
            extenso = milharesExtenso;
            if (milhares === 1) {
                extenso += ' mil';
            } else {
                extenso += ' mil';
            }
        }
        
        if (resto > 0) {
            let restoExtenso = converterGrupo(resto);
            if (restoExtenso) {
                if (extenso) extenso += ' e ';
                extenso += restoExtenso;
            }
        }
    } else {
        extenso = converterGrupo(reaisInt);
    }

    if (!extenso) extenso = 'zero';

    // Adicionar "real" ou "reais"
    if (reaisInt === 1) {
        extenso += ' real';
    } else {
        extenso += ' reais';
    }

    // Centavos
    if (centavos > 0) {
        let centavosExtenso = converterGrupo(centavos);
        if (centavosExtenso) {
            extenso += ' e ' + centavosExtenso;
            if (centavos === 1) {
                extenso += ' centavo';
            } else {
                extenso += ' centavos';
            }
        }
    }

    // Capitalizar primeira letra
    return extenso.charAt(0).toUpperCase() + extenso.slice(1);
}

async function gerarRecibo(vendaId) {
    const vendas = await Storage.getVendas();
    const clientes = await Storage.getClientes();
    
    const venda = vendas.find(v => v.id === vendaId);
    if (!venda) {
        alert('Venda não encontrada!');
        return '';
    }

    const cliente = clientes.find(c => c.id === venda.clienteId);
    if (!cliente) {
        alert('Cliente não encontrado!');
        return '';
    }

    // Buscar logo em base64
    let logoB64 = null;
    try {
        const logoResponse = await fetch('/api/logo-base64', { credentials: 'same-origin' });
        if (logoResponse.ok) {
            const logoData = await logoResponse.json();
            logoB64 = logoData.logo_b64;
        }
    } catch (e) {
        console.warn('Erro ao buscar logo:', e);
    }

    // Buscar todas as vendas com a mesma NF e cliente (recibo unificado)
    const vendasMesmaNF = vendas.filter(v => 
        v.nf === venda.nf && 
        v.clienteId === venda.clienteId &&
        v.data === venda.data
    );

    const empresa = dadosEmpresas[venda.empresaFaturadora] || dadosEmpresas.PATY;
    const dataEmissao = formatarData(venda.data);
    
    // Calcular total geral de todas as vendas da NF
    const totalGeral = vendasMesmaNF.reduce((sum, v) => sum + (v.totalVenda || 0), 0);
    const valorExtenso = numeroParaExtenso(totalGeral);
    
    // Gerar linhas da tabela para todos os produtos (layout limpo, sem bordas)
    const linhasProdutos = vendasMesmaNF.map(v => `
        <tr>
            <td style="padding: 3px; font-size: 10px; text-align: left;">${v.produto || 'Produto não especificado'}</td>
            <td style="padding: 3px; font-size: 10px; text-align: center;">${v.quantidade || 0}</td>
            <td style="padding: 3px; font-size: 10px; text-align: right;">${(v.precoVenda || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
            <td style="padding: 3px; font-size: 10px; text-align: right; font-weight: bold;">${(v.totalVenda || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
        </tr>
    `).join('');

    // Função auxiliar para gerar uma via completa (layout limpo anterior, compactado)
    const gerarVia = (tituloVia) => {
        const logoHTML = logoB64 
            ? `<img src="data:image/png;base64,${logoB64}" style="max-height: 50px; display: block; margin: 0 auto 3px auto;">`
            : `<span style="font-size: 20px;">🧄</span>`;
        
        return `
        <!-- ${tituloVia} -->
        <div style="width: 100%; margin-bottom: 5px;">
            <!-- Cabeçalho -->
            <div style="text-align: center; border-bottom: 2px solid #000; padding-bottom: 5px; margin-bottom: 5px;">
                <div style="margin-bottom: 3px;">
                    ${logoHTML}
                </div>
                <h1 style="font-size: 18px; font-weight: bold; margin: 3px 0 2px 0; color: #000;">MENINO DO ALHO</h1>
                <p style="font-size: 10px; margin-top: 2px; font-weight: 600;">RECIBO DE VENDA</p>
            </div>

            <!-- Dados da Empresa -->
            <div style="margin-bottom: 4px; font-size: 10px;">
                <p style="margin: 1px 0;"><strong>Empresa:</strong> ${empresa.razaoSocial}</p>
                <p style="margin: 1px 0;"><strong>CNPJ:</strong> ${empresa.cnpj}</p>
                <p style="margin: 1px 0;"><strong>Endereço:</strong> ${empresa.endereco}</p>
            </div>

            <!-- Dados da Venda -->
            <div style="margin-bottom: 4px; font-size: 10px;">
                <p style="margin: 1px 0;"><strong>Nota Fiscal:</strong> ${venda.nf || 'N/A'}</p>
                <p style="margin: 1px 0;"><strong>Data de Emissão:</strong> ${dataEmissao}</p>
                <p style="margin: 1px 0;"><strong>Quantidade de Itens:</strong> ${vendasMesmaNF.length}</p>
            </div>

            <!-- Dados do Cliente -->
            <div style="margin-bottom: 4px; background: #f5f5f5; padding: 4px; border: 1px solid #ddd; font-size: 10px;">
                <p style="margin: 1px 0;"><strong>Cliente:</strong> ${cliente.nome}</p>
                <p style="margin: 1px 0;"><strong>Razão Social:</strong> ${cliente.razaoSocial || cliente.nome}</p>
                <p style="margin: 1px 0;"><strong>CNPJ/CPF:</strong> ${cliente.cnpj || 'N/A'}</p>
                <p style="margin: 1px 0;"><strong>Cidade:</strong> ${cliente.cidade || 'N/A'}</p>
            </div>

            <!-- Tabela de Produtos (sem bordas, layout limpo) -->
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 4px; font-size: 10px;">
                <thead>
                    <tr style="border-bottom: 1px solid #000;">
                        <th style="padding: 3px; font-weight: bold; text-align: left;">Descrição do Produto</th>
                        <th style="padding: 3px; font-weight: bold; text-align: center; width: 60px;">Quantidade</th>
                        <th style="padding: 3px; font-weight: bold; text-align: right; width: 80px;">Preço Unitário</th>
                        <th style="padding: 3px; font-weight: bold; text-align: right; width: 80px;">Total</th>
                    </tr>
                </thead>
                <tbody>
                    ${linhasProdutos}
                </tbody>
            </table>

            <!-- Total -->
            <div style="text-align: right; font-size: 10px; font-weight: bold; margin-bottom: 4px;">
                <p style="margin: 0;"><strong>Total: ${totalGeral.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong></p>
            </div>

            <!-- Valor por Extenso -->
            <div style="margin-bottom: 5px; font-size: 10px; border-top: 1px solid #ddd; padding-top: 3px; padding-bottom: 3px;">
                <p style="margin: 0;"><strong>Valor por extenso:</strong> ${valorExtenso}</p>
            </div>

            <!-- Assinatura -->
            <div style="margin-top: 10px; text-align: center; border-top: 1px solid #ddd; padding-top: 5px;">
                <p style="margin: 8px 0 3px 0;">_________________________________</p>
                <p style="margin: 1px 0; font-weight: bold; font-size: 10px;">Assinatura do Recebedor</p>
            </div>
        </div>
    `;
    };

    const reciboHTML = `
        <div style="width: 200mm; height: 287mm; margin: 0; padding: 0; background: white; font-family: Arial, sans-serif; font-size: 10px; color: #000; box-sizing: border-box; overflow: hidden;">
            ${gerarVia('VIA DO CLIENTE')}
            
            <!-- Linha de Corte Pontilhada -->
            <div style="border-bottom: 2px dashed #999; margin: 3mm 0; width: 100%;"></div>
            
            ${gerarVia('VIA DO ENTREGADOR/ARQUIVO')}
        </div>
    `;

    return reciboHTML;
}

async function imprimirRecibo(vendaId) {
    try {
        // Buscar dados da venda e cliente para nomear o arquivo
        const vendas = await Storage.getVendas();
        const clientes = await Storage.getClientes();
        
        const venda = vendas.find(v => v.id === vendaId);
        if (!venda) {
            alert('Venda não encontrada!');
            return;
        }

        const cliente = clientes.find(c => c.id === venda.clienteId);
        if (!cliente) {
            alert('Cliente não encontrado!');
            return;
        }

        const reciboContent = document.getElementById('reciboContent');
        const reciboContainer = document.getElementById('reciboContainer');
        
        // Gerar HTML do recibo
        const reciboHTML = await gerarRecibo(vendaId);
        if (!reciboHTML) return;
        
        reciboContent.innerHTML = reciboHTML;
        
        // Mostrar container temporariamente para renderização
        reciboContainer.classList.remove('hidden');
        
        // Aguardar renderização completa
        await new Promise(resolve => setTimeout(resolve, 300));
        
        // Sanitizar nome do cliente para nome de arquivo (remover caracteres inválidos)
        const nomeClienteSanitizado = cliente.nome
            .replace(/[<>:"/\\|?*]/g, '') // Remove caracteres inválidos para nomes de arquivo
            .replace(/\s+/g, ' ') // Remove espaços múltiplos
            .trim();
        
        // Configurações do PDF (margens mínimas para caber tudo em uma página)
        const opt = {
            margin: [0, 0, 0, 0],
            filename: `Recibo - ${nomeClienteSanitizado}.pdf`,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: { 
                scale: 2,
                useCORS: true,
                logging: false,
                letterRendering: true,
                windowWidth: 794, // 210mm em pixels (96 DPI)
                windowHeight: 1123, // 297mm em pixels (96 DPI)
                allowTaint: false
            },
            jsPDF: { 
                unit: 'mm', 
                format: 'a4', 
                orientation: 'portrait',
                compress: true
            },
            pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
        };
        
        // Gerar e baixar PDF
        await html2pdf().set(opt).from(reciboContent).save();
        
        // Esconder container após gerar PDF
        reciboContainer.classList.add('hidden');
        
        // Mostrar notificação de sucesso
        mostrarNotificacao(`PDF gerado: Recibo - ${cliente.nome}.pdf`, 'success');
        
    } catch (error) {
        console.error('Erro ao gerar PDF:', error);
        alert('Erro ao gerar PDF. Por favor, tente novamente.');
        // Esconder container em caso de erro
        document.getElementById('reciboContainer').classList.add('hidden');
    }
}
