// Inicialização
document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
});

// Inicializar aplicação
function initializeApp() {
    setupNavigation();
    setupClientes();
    setupProdutos();
    setupVendas();
    setupResultados();
    loadData();
    
    // Definir data de hoje por padrão
    const hoje = new Date().toISOString().split('T')[0];
    document.getElementById('dataChegada').value = hoje;
    document.getElementById('dataVenda').value = hoje;
}

// Navegação entre seções
function setupNavigation() {
    const navButtons = document.querySelectorAll('.nav-btn');
    const sections = document.querySelectorAll('.section');

    navButtons.forEach(button => {
        button.addEventListener('click', () => {
            const targetSection = button.getAttribute('data-section');
            
            // Atualizar botões ativos
            navButtons.forEach(btn => btn.classList.remove('active'));
            button.classList.add('active');
            
            // Atualizar seções visíveis
            sections.forEach(section => section.classList.remove('active'));
            document.getElementById(targetSection).classList.add('active');
            
            // Atualizar resultados quando acessar a seção
            if (targetSection === 'resultados') {
                updateResultados();
            }
            
            // Atualizar lista de clientes no formulário de vendas
            if (targetSection === 'vendas') {
                updateClientesSelect();
            }
        });
    });
}

// ========== CLIENTES ==========
let clientes = JSON.parse(localStorage.getItem('clientes')) || [];
let proximoNumeroCliente = parseInt(localStorage.getItem('proximoNumeroCliente')) || 1;
let clienteEditando = null;

function setupClientes() {
    const form = document.getElementById('formCliente');
    const cancelarBtn = document.getElementById('cancelarEdicaoCliente');
    
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        salvarCliente();
    });
    
    cancelarBtn.addEventListener('click', () => {
        cancelarEdicaoCliente();
    });
    
    renderClientes();
}

function salvarCliente() {
    const nome = document.getElementById('clienteNome').value;
    const razaoSocial = document.getElementById('razaoSocial').value;
    const cnpj = document.getElementById('cnpj').value;
    const cidade = document.getElementById('cidade').value;
    
    if (clienteEditando) {
        // Editar cliente existente
        const index = clientes.findIndex(c => c.numero === clienteEditando.numero);
        if (index !== -1) {
            clientes[index] = {
                ...clienteEditando,
                nome,
                razaoSocial,
                cnpj,
                cidade
            };
        }
        clienteEditando = null;
        document.getElementById('cancelarEdicaoCliente').style.display = 'none';
    } else {
        // Novo cliente
        const novoCliente = {
            numero: proximoNumeroCliente++,
            nome,
            razaoSocial,
            cnpj,
            cidade
        };
        clientes.push(novoCliente);
    }
    
    localStorage.setItem('clientes', JSON.stringify(clientes));
    localStorage.setItem('proximoNumeroCliente', proximoNumeroCliente.toString());
    
    document.getElementById('formCliente').reset();
    renderClientes();
    updateClientesSelect();
}

function editarCliente(numero) {
    const cliente = clientes.find(c => c.numero === numero);
    if (cliente) {
        clienteEditando = cliente;
        document.getElementById('clienteNome').value = cliente.nome;
        document.getElementById('razaoSocial').value = cliente.razaoSocial;
        document.getElementById('cnpj').value = cliente.cnpj;
        document.getElementById('cidade').value = cliente.cidade;
        document.getElementById('cancelarEdicaoCliente').style.display = 'inline-block';
    }
}

function excluirCliente(numero) {
    if (confirm('Tem certeza que deseja excluir este cliente?')) {
        clientes = clientes.filter(c => c.numero !== numero);
        localStorage.setItem('clientes', JSON.stringify(clientes));
        renderClientes();
        updateClientesSelect();
    }
}

function cancelarEdicaoCliente() {
    clienteEditando = null;
    document.getElementById('formCliente').reset();
    document.getElementById('cancelarEdicaoCliente').style.display = 'none';
}

function renderClientes() {
    const tbody = document.getElementById('tbodyClientes');
    tbody.innerHTML = '';
    
    clientes.forEach(cliente => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${cliente.numero}</td>
            <td>${cliente.nome}</td>
            <td>${cliente.razaoSocial}</td>
            <td>${cliente.cnpj}</td>
            <td>${cliente.cidade}</td>
            <td>
                <button class="btn-edit" onclick="editarCliente(${cliente.numero})">Editar</button>
                <button class="btn-delete" onclick="excluirCliente(${cliente.numero})">Excluir</button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function updateClientesSelect() {
    const select = document.getElementById('clienteVenda');
    select.innerHTML = '<option value="">Selecione um cliente</option>';
    
    clientes.forEach(cliente => {
        const option = document.createElement('option');
        option.value = cliente.numero;
        option.textContent = `${cliente.nome} - ${cliente.razaoSocial}`;
        select.appendChild(option);
    });
}

// ========== PRODUTOS ==========
let produtos = JSON.parse(localStorage.getItem('produtos')) || [];
let produtoEditando = null;

function setupProdutos() {
    const form = document.getElementById('formProduto');
    const cancelarBtn = document.getElementById('cancelarEdicaoProduto');
    
    // Atualizar nome do produto automaticamente
    const tipo = document.getElementById('tipo');
    const nacionalidade = document.getElementById('nacionalidade');
    const marca = document.getElementById('marca');
    const tamanho = document.getElementById('tamanho');
    const produtoNome = document.getElementById('produtoNome');
    
    [tipo, nacionalidade, marca, tamanho].forEach(input => {
        input.addEventListener('input', atualizarNomeProduto);
    });
    
    // Calcular total automaticamente
    const precoCusto = document.getElementById('precoCusto');
    const quantidadeEntrada = document.getElementById('quantidadeEntrada');
    const totalProduto = document.getElementById('totalProduto');
    
    [precoCusto, quantidadeEntrada].forEach(input => {
        input.addEventListener('input', () => {
            const preco = parseFloat(precoCusto.value) || 0;
            const qtd = parseFloat(quantidadeEntrada.value) || 0;
            totalProduto.value = (preco * qtd).toFixed(2);
        });
    });
    
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        salvarProduto();
    });
    
    cancelarBtn.addEventListener('click', () => {
        cancelarEdicaoProduto();
    });
    
    renderProdutos();
}

function atualizarNomeProduto() {
    const tipo = document.getElementById('tipo').value;
    const nacionalidade = document.getElementById('nacionalidade').value;
    const marca = document.getElementById('marca').value;
    const tamanho = document.getElementById('tamanho').value;
    
    const produtoNome = `${tipo} ${nacionalidade} ${marca} ${tamanho}`;
    document.getElementById('produtoNome').value = produtoNome;
}

function salvarProduto() {
    const tipo = document.getElementById('tipo').value;
    const nacionalidade = document.getElementById('nacionalidade').value;
    const marca = document.getElementById('marca').value;
    const tamanho = document.getElementById('tamanho').value;
    const produto = document.getElementById('produtoNome').value;
    const precoCusto = parseFloat(document.getElementById('precoCusto').value);
    const quantidadeEntrada = parseFloat(document.getElementById('quantidadeEntrada').value);
    const total = parseFloat(document.getElementById('totalProduto').value);
    const dataChegada = document.getElementById('dataChegada').value;
    const caminhoneiro = document.getElementById('caminhoneiro').value;
    const fornecedor = document.getElementById('fornecedor').value;
    
    if (produtoEditando) {
        // Editar produto existente
        const index = produtos.findIndex(p => p.id === produtoEditando.id);
        if (index !== -1) {
            produtos[index] = {
                ...produtoEditando,
                tipo,
                nacionalidade,
                marca,
                tamanho,
                produto,
                precoCusto,
                quantidadeEntrada,
                total,
                dataChegada,
                caminhoneiro,
                fornecedor
            };
        }
        produtoEditando = null;
        document.getElementById('cancelarEdicaoProduto').style.display = 'none';
    } else {
        // Novo produto
        const novoProduto = {
            id: Date.now(),
            tipo,
            nacionalidade,
            marca,
            tamanho,
            produto,
            precoCusto,
            quantidadeEntrada,
            total,
            dataChegada,
            caminhoneiro,
            fornecedor
        };
        produtos.push(novoProduto);
    }
    
    localStorage.setItem('produtos', JSON.stringify(produtos));
    
    document.getElementById('formProduto').reset();
    document.getElementById('tipo').value = 'ALHO';
    document.getElementById('marca').value = 'IMPORFOZ';
    document.getElementById('caminhoneiro').value = 'ALEXANDRE';
    const hoje = new Date().toISOString().split('T')[0];
    document.getElementById('dataChegada').value = hoje;
    atualizarNomeProduto();
    renderProdutos();
}

function editarProduto(id) {
    const produto = produtos.find(p => p.id === id);
    if (produto) {
        produtoEditando = produto;
        document.getElementById('produtoId').value = produto.id;
        document.getElementById('tipo').value = produto.tipo;
        document.getElementById('nacionalidade').value = produto.nacionalidade;
        document.getElementById('marca').value = produto.marca;
        document.getElementById('tamanho').value = produto.tamanho;
        document.getElementById('produtoNome').value = produto.produto;
        document.getElementById('precoCusto').value = produto.precoCusto;
        document.getElementById('quantidadeEntrada').value = produto.quantidadeEntrada;
        document.getElementById('totalProduto').value = produto.total.toFixed(2);
        document.getElementById('dataChegada').value = produto.dataChegada;
        document.getElementById('caminhoneiro').value = produto.caminhoneiro;
        document.getElementById('fornecedor').value = produto.fornecedor;
        document.getElementById('cancelarEdicaoProduto').style.display = 'inline-block';
    }
}

function excluirProduto(id) {
    if (confirm('Tem certeza que deseja excluir este produto?')) {
        produtos = produtos.filter(p => p.id !== id);
        localStorage.setItem('produtos', JSON.stringify(produtos));
        renderProdutos();
    }
}

function copiarProduto(id) {
    const produto = produtos.find(p => p.id === id);
    if (produto) {
        document.getElementById('produtoVenda').value = produto.produto;
        document.getElementById('precoCustoVenda').value = produto.precoCusto;
    }
}

function cancelarEdicaoProduto() {
    produtoEditando = null;
    document.getElementById('formProduto').reset();
    document.getElementById('tipo').value = 'ALHO';
    document.getElementById('marca').value = 'IMPORFOZ';
    document.getElementById('caminhoneiro').value = 'ALEXANDRE';
    const hoje = new Date().toISOString().split('T')[0];
    document.getElementById('dataChegada').value = hoje;
    atualizarNomeProduto();
    document.getElementById('cancelarEdicaoProduto').style.display = 'none';
}

function renderProdutos() {
    const tbody = document.getElementById('tbodyProdutos');
    tbody.innerHTML = '';
    
    produtos.forEach(produto => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${produto.produto}</td>
            <td>R$ ${produto.precoCusto.toFixed(2)}</td>
            <td>${produto.quantidadeEntrada}</td>
            <td>R$ ${produto.total.toFixed(2)}</td>
            <td>${formatarData(produto.dataChegada)}</td>
            <td>${produto.fornecedor}</td>
            <td>
                <button class="btn-edit" onclick="editarProduto(${produto.id})">Editar</button>
                <button class="btn-delete" onclick="excluirProduto(${produto.id})">Excluir</button>
                <button class="btn-copy" onclick="copiarProduto(${produto.id})">Copiar</button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// ========== VENDAS ==========
let vendas = JSON.parse(localStorage.getItem('vendas')) || [];
let vendaEditando = null;

function setupVendas() {
    const form = document.getElementById('formVenda');
    const cancelarBtn = document.getElementById('cancelarEdicaoVenda');
    const copiarBtn = document.getElementById('copiarProduto');
    
    // Calcular lucro e total automaticamente
    const precoVenda = document.getElementById('precoVenda');
    const quantidadeVenda = document.getElementById('quantidadeVenda');
    const precoCustoVenda = document.getElementById('precoCustoVenda');
    const lucro = document.getElementById('lucro');
    const totalVenda = document.getElementById('totalVenda');
    
    [precoVenda, quantidadeVenda, precoCustoVenda].forEach(input => {
        input.addEventListener('input', () => {
            const precoV = parseFloat(precoVenda.value) || 0;
            const qtdV = parseFloat(quantidadeVenda.value) || 0;
            const precoC = parseFloat(precoCustoVenda.value) || 0;
            
            const lucroCalculado = (precoV - precoC) * qtdV;
            const totalCalculado = precoV * qtdV;
            
            lucro.value = lucroCalculado.toFixed(2);
            totalVenda.value = totalCalculado.toFixed(2);
        });
    });
    
    copiarBtn.addEventListener('click', () => {
        mostrarModalProdutos();
    });
    
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        salvarVenda();
    });
    
    cancelarBtn.addEventListener('click', () => {
        cancelarEdicaoVenda();
    });
    
    renderVendas();
}

function mostrarModalProdutos() {
    if (produtos.length === 0) {
        alert('Não há produtos cadastrados para copiar.');
        return;
    }
    
    let lista = 'Selecione um produto para copiar:\n\n';
    produtos.forEach((produto, index) => {
        lista += `${index + 1}. ${produto.produto} - R$ ${produto.precoCusto.toFixed(2)}\n`;
    });
    
    const escolha = prompt(lista + '\nDigite o número do produto:');
    const index = parseInt(escolha) - 1;
    
    if (index >= 0 && index < produtos.length) {
        const produto = produtos[index];
        document.getElementById('produtoVenda').value = produto.produto;
        document.getElementById('precoCustoVenda').value = produto.precoCusto;
        
        // Recalcular lucro e total
        const precoV = parseFloat(document.getElementById('precoVenda').value) || 0;
        const qtdV = parseFloat(document.getElementById('quantidadeVenda').value) || 0;
        if (precoV > 0 && qtdV > 0) {
            const lucroCalculado = (precoV - produto.precoCusto) * qtdV;
            const totalCalculado = precoV * qtdV;
            document.getElementById('lucro').value = lucroCalculado.toFixed(2);
            document.getElementById('totalVenda').value = totalCalculado.toFixed(2);
        }
    }
}

function salvarVenda() {
    const clienteNumero = parseInt(document.getElementById('clienteVenda').value);
    const cliente = clientes.find(c => c.numero === clienteNumero);
    const clienteNome = cliente ? cliente.nome : '';
    const nf = document.getElementById('nf').value;
    const produto = document.getElementById('produtoVenda').value;
    const precoVenda = parseFloat(document.getElementById('precoVenda').value);
    const quantidadeVenda = parseFloat(document.getElementById('quantidadeVenda').value);
    const precoCustoVenda = parseFloat(document.getElementById('precoCustoVenda').value);
    const lucro = parseFloat(document.getElementById('lucro').value);
    const totalVenda = parseFloat(document.getElementById('totalVenda').value);
    const dataVenda = document.getElementById('dataVenda').value;
    const empresa = document.getElementById('empresa').value;
    
    if (vendaEditando) {
        // Editar venda existente
        const index = vendas.findIndex(v => v.id === vendaEditando.id);
        if (index !== -1) {
            vendas[index] = {
                ...vendaEditando,
                clienteNumero,
                clienteNome,
                nf,
                produto,
                precoVenda,
                quantidadeVenda,
                precoCustoVenda,
                lucro,
                totalVenda,
                dataVenda,
                empresa
            };
        }
        vendaEditando = null;
        document.getElementById('cancelarEdicaoVenda').style.display = 'none';
    } else {
        // Nova venda
        const novaVenda = {
            id: Date.now(),
            clienteNumero,
            clienteNome,
            nf,
            produto,
            precoVenda,
            quantidadeVenda,
            precoCustoVenda,
            lucro,
            totalVenda,
            dataVenda,
            empresa
        };
        vendas.push(novaVenda);
    }
    
    localStorage.setItem('vendas', JSON.stringify(vendas));
    
    document.getElementById('formVenda').reset();
    const hoje = new Date().toISOString().split('T')[0];
    document.getElementById('dataVenda').value = hoje;
    updateClientesSelect();
    renderVendas();
}

function editarVenda(id) {
    const venda = vendas.find(v => v.id === id);
    if (venda) {
        vendaEditando = venda;
        document.getElementById('vendaId').value = venda.id;
        document.getElementById('clienteVenda').value = venda.clienteNumero;
        document.getElementById('nf').value = venda.nf;
        document.getElementById('produtoVenda').value = venda.produto;
        document.getElementById('precoVenda').value = venda.precoVenda;
        document.getElementById('quantidadeVenda').value = venda.quantidadeVenda;
        document.getElementById('precoCustoVenda').value = venda.precoCustoVenda;
        document.getElementById('lucro').value = venda.lucro.toFixed(2);
        document.getElementById('totalVenda').value = venda.totalVenda.toFixed(2);
        document.getElementById('dataVenda').value = venda.dataVenda;
        document.getElementById('empresa').value = venda.empresa;
        document.getElementById('cancelarEdicaoVenda').style.display = 'inline-block';
    }
}

function excluirVenda(id) {
    if (confirm('Tem certeza que deseja excluir esta venda?')) {
        vendas = vendas.filter(v => v.id !== id);
        localStorage.setItem('vendas', JSON.stringify(vendas));
        renderVendas();
    }
}

function cancelarEdicaoVenda() {
    vendaEditando = null;
    document.getElementById('formVenda').reset();
    const hoje = new Date().toISOString().split('T')[0];
    document.getElementById('dataVenda').value = hoje;
    updateClientesSelect();
    document.getElementById('cancelarEdicaoVenda').style.display = 'none';
}

function renderVendas() {
    const tbody = document.getElementById('tbodyVendas');
    tbody.innerHTML = '';
    
    vendas.forEach(venda => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${venda.clienteNome}</td>
            <td>${venda.nf}</td>
            <td>${venda.produto}</td>
            <td>R$ ${venda.precoVenda.toFixed(2)}</td>
            <td>${venda.quantidadeVenda}</td>
            <td>R$ ${venda.lucro.toFixed(2)}</td>
            <td>R$ ${venda.totalVenda.toFixed(2)}</td>
            <td>${formatarData(venda.dataVenda)}</td>
            <td>${venda.empresa}</td>
            <td>
                <button class="btn-edit" onclick="editarVenda(${venda.id})">Editar</button>
                <button class="btn-delete" onclick="excluirVenda(${venda.id})">Excluir</button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// ========== RESULTADOS ==========
function setupResultados() {
    updateResultados();
}

function updateResultados() {
    updateResultadosClientes();
    updateResultadosProdutos();
}

function updateResultadosClientes() {
    const tbody = document.getElementById('tbodyResultadosClientes');
    tbody.innerHTML = '';
    
    const vendasPorCliente = {};
    
    vendas.forEach(venda => {
        if (!vendasPorCliente[venda.clienteNome]) {
            vendasPorCliente[venda.clienteNome] = 0;
        }
        vendasPorCliente[venda.clienteNome] += venda.totalVenda;
    });
    
    const clientesOrdenados = Object.entries(vendasPorCliente)
        .sort((a, b) => b[1] - a[1]);
    
    clientesOrdenados.forEach(([cliente, total]) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${cliente}</td>
            <td>R$ ${total.toFixed(2)}</td>
        `;
        tbody.appendChild(tr);
    });
    
    if (clientesOrdenados.length === 0) {
        const tr = document.createElement('tr');
        tr.innerHTML = '<td colspan="2">Nenhuma venda registrada</td>';
        tbody.appendChild(tr);
    }
}

function updateResultadosProdutos() {
    const tbody = document.getElementById('tbodyResultadosProdutos');
    tbody.innerHTML = '';
    
    const vendasPorProduto = {};
    
    vendas.forEach(venda => {
        if (!vendasPorProduto[venda.produto]) {
            vendasPorProduto[venda.produto] = 0;
        }
        vendasPorProduto[venda.produto] += venda.totalVenda;
    });
    
    const produtosOrdenados = Object.entries(vendasPorProduto)
        .sort((a, b) => b[1] - a[1]);
    
    produtosOrdenados.forEach(([produto, total]) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${produto}</td>
            <td>R$ ${total.toFixed(2)}</td>
        `;
        tbody.appendChild(tr);
    });
    
    if (produtosOrdenados.length === 0) {
        const tr = document.createElement('tr');
        tr.innerHTML = '<td colspan="2">Nenhuma venda registrada</td>';
        tbody.appendChild(tr);
    }
}

// ========== UTILITÁRIOS ==========
function formatarData(data) {
    if (!data) return '';
    const d = new Date(data + 'T00:00:00');
    return d.toLocaleDateString('pt-BR');
}

function loadData() {
    clientes = JSON.parse(localStorage.getItem('clientes')) || [];
    produtos = JSON.parse(localStorage.getItem('produtos')) || [];
    vendas = JSON.parse(localStorage.getItem('vendas')) || [];
    proximoNumeroCliente = parseInt(localStorage.getItem('proximoNumeroCliente')) || 1;
    
    renderClientes();
    renderProdutos();
    renderVendas();
    updateClientesSelect();
}

// Tornar funções globais para uso em onclick
window.editarCliente = editarCliente;
window.excluirCliente = excluirCliente;
window.editarProduto = editarProduto;
window.excluirProduto = excluirProduto;
window.copiarProduto = copiarProduto;
window.editarVenda = editarVenda;
window.excluirVenda = excluirVenda;
