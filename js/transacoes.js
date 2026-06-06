const USUARIO_ID = localStorage.getItem('lumio_usuario_id') || 1;
const POR_PAGINA = 5;
let paginaAtual = 1;
let transacoes = [];
let editandoId = null;

function formatarMoeda(v) {
  return `R$ ${Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
}

function formatarData(d) {
  const [y, m, dia] = d.split('-');
  return `${dia}/${m}/${y}`;
}

async function carregarTransacoes() {
  const mes = document.getElementById('filtro-mes').value;
  const cat = document.getElementById('filtro-categoria').value;
  const tipo = document.getElementById('filtro-tipo').value;

  let url = `/api/transacoes?usuario_id=${USUARIO_ID}`;
  if (mes) { url += `&data_inicio=${mes}-01&data_fim=${mes}-31`; }
  if (cat) url += `&categoria=${encodeURIComponent(cat)}`;
  if (tipo) url += `&tipo=${tipo}`;

  try {
    const res = await fetch(url);
    const data = await res.json();
    transacoes = data.transacoes || [];
    paginaAtual = 1;
    renderizar();
  } catch {
    console.error('Erro ao carregar transações');
  }
}

function filtrar() {
  carregarTransacoes();
}

function renderizar() {
  const total = transacoes.length;
  const paginas = Math.ceil(total / POR_PAGINA);
  const slice = transacoes.slice((paginaAtual - 1) * POR_PAGINA, paginaAtual * POR_PAGINA);

  const tbody = document.getElementById('tbody');
  tbody.innerHTML = slice.map(t => `
    <tr>
      <td>${t.descricao}</td>
      <td>${t.categoria === '—' ? '—' : `<span class="badge badge--${t.tipo}">${t.categoria}</span>`}</td>
      <td>${formatarData(t.data)}</td>
      <td class="transactions-table__value transactions-table__value--${t.tipo}">
        ${t.tipo === 'receita' ? '+' : '−'}${formatarMoeda(t.valor)}
      </td>
      <td>
        <div style="display:flex;gap:6px;">
          <button class="btn btn--outline btn--sm" onclick="editarTransacao(${t.id})">Editar</button>
          <button class="btn btn--danger btn--sm" onclick="excluirTransacao(${t.id})">Excluir</button>
        </div>
      </td>
    </tr>
  `).join('') || '<tr><td colspan="5" style="text-align:center;color:#9B9A94;padding:2rem;">Nenhuma transação encontrada.</td></tr>';

  const pag = document.getElementById('paginacao');
  pag.innerHTML = Array.from({ length: paginas }, (_, i) => `
    <button class="pagination__btn ${i + 1 === paginaAtual ? 'pagination__btn--active' : ''}"
      onclick="irPara(${i + 1})">${i + 1}</button>
  `).join('');
}

function irPara(p) {
  paginaAtual = p;
  renderizar();
}

async function excluirTransacao(id) {
  if (!confirm('Deseja excluir esta transação?')) return;
  try {
    await fetch(`/api/transacoes/${id}`, { method: 'DELETE' });
    carregarTransacoes();
  } catch {
    alert('Erro ao excluir transação.');
  }
}

function editarTransacao(id) {
  const t = transacoes.find(x => x.id === id);
  if (!t) return;
  editandoId = id;

  document.querySelector('#form-transacao [name="tipo"]').value = t.tipo;
  document.querySelector('#form-transacao [name="descricao"]').value = t.descricao;
  document.querySelector('#form-transacao [name="valor"]').value = t.valor;
  document.querySelector('#form-transacao [name="categoria"]').value = t.categoria;
  document.querySelector('#form-transacao [name="data"]').value = t.data;

  document.querySelector('#modal-overlay h3').textContent = 'Editar transação';
  abrirModal();
}

function abrirModal() {
  editandoId = null;
  document.querySelector('#modal-overlay h3').textContent = 'Nova transação';
  document.getElementById('modal-overlay').style.display = 'flex';
}

function fecharModal() {
  document.getElementById('modal-overlay').style.display = 'none';
  document.getElementById('form-transacao').reset();
  editandoId = null;
}

document.getElementById('form-transacao').addEventListener('submit', async function (e) {
  e.preventDefault();
  const data = new FormData(this);
  const payload = {
    usuario_id: USUARIO_ID,
    descricao: data.get('descricao'),
    categoria: data.get('categoria'),
    tipo: data.get('tipo'),
    valor: parseFloat(data.get('valor')),
    data: data.get('data'),
  };

  try {
    if (editandoId) {
      await fetch(`/api/transacoes/${editandoId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } else {
      await fetch('/api/transacoes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    }
    fecharModal();
    carregarTransacoes();
  } catch {
    alert('Erro ao salvar transação.');
  }
});

document.getElementById('modal-overlay').addEventListener('click', function (e) {
  if (e.target === this) fecharModal();
});

carregarTransacoes();