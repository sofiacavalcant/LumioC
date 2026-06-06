const USUARIO_ID = localStorage.getItem('lumio_usuario_id') || 1;
const USUARIO_NOME = localStorage.getItem('lumio_usuario_nome') || 'Usuário';

const agora = new Date();
const mes = String(agora.getMonth() + 1).padStart(2, '0');
const ano = agora.getFullYear();
const nomeMes = agora.toLocaleString('pt-BR', { month: 'long' });

document.querySelector('.page-header__title').textContent =
  `Olá, ${USUARIO_NOME} — ${nomeMes} de ${ano}`;

const iniciais = USUARIO_NOME.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
document.querySelector('.navbar__avatar').textContent = iniciais;

const categorias = ['Alimentação', 'Transporte', 'Lazer', 'Saúde', 'Outros'];
const cores = ['#534AB7', '#1D9E75', '#BA7517', '#D85A30', '#888780'];

let chartBarras = null;
let chartPizza = null;

function formatarBRL(v) {
  return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

async function carregarDados() {
  try {
    const res = await fetch(`/api/transacoes/resumo?usuario_id=${USUARIO_ID}&mes=${mes}&ano=${ano}`);
    const data = await res.json();

    document.getElementById('saldo').textContent = formatarBRL(data.saldo);
    document.getElementById('receitas').textContent = formatarBRL(data.receita);
    document.getElementById('despesas').textContent = formatarBRL(data.despesa);

    const labels = data.categorias.length ? data.categorias.map(c => c.categoria) : categorias;
    const valores = data.categorias.length ? data.categorias.map(c => c.total) : [0, 0, 0, 0, 0];

    renderizarGraficos(labels, valores);
    carregarConselho(data);
  } catch {
    document.getElementById('ia-conselho').textContent = 'Erro ao carregar dados.';
  }
}

function renderizarGraficos(labels, valores) {
  if (chartBarras) chartBarras.destroy();
  if (chartPizza) chartPizza.destroy();

  const ctxBarras = document.getElementById('chart-barras').getContext('2d');
  chartBarras = new Chart(ctxBarras, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'R$',
        data: valores,
        backgroundColor: cores,
        borderRadius: 6,
        borderSkipped: false,
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx => formatarBRL(ctx.parsed.y)
          }
        }
      },
      scales: {
        x: { grid: { display: false }, border: { display: false } },
        y: {
          grid: { color: 'rgba(0,0,0,0.06)' },
          border: { display: false },
          ticks: { callback: v => `R$ ${v}` }
        }
      }
    }
  });

  const ctxPizza = document.getElementById('chart-pizza').getContext('2d');
  chartPizza = new Chart(ctxPizza, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data: valores,
        backgroundColor: cores,
        borderWidth: 2,
        borderColor: '#fff',
      }]
    },
    options: {
      responsive: true,
      cutout: '60%',
      plugins: {
        legend: { position: 'bottom', labels: { font: { size: 12 }, padding: 12 } },
        tooltip: {
          callbacks: {
            label: ctx => {
              const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
              const pct = Math.round((ctx.parsed / total) * 100);
              return `${ctx.label}: ${formatarBRL(ctx.parsed)} (${pct}%)`;
            }
          }
        }
      }
    }
  });
}

async function carregarConselho(data) {
  const el = document.getElementById('ia-conselho');
  if (!data || data.despesa === 0) {
    el.textContent = 'Nenhuma transação registrada ainda. Adicione suas despesas para receber análises personalizadas!';
    return;
  }
  try {
    const res = await fetch('/api/gemini/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-session-id': 'dashboard' },
      body: JSON.stringify({
        mensagem: 'Dê um conselho financeiro resumido baseado nos meus dados.',
        dadosFinanceiros: data
      })
    });
    const json = await res.json();
    el.textContent = json.resposta || 'Sem análise disponível.';
  } catch {
    el.textContent = 'Assessor temporariamente indisponível.';
  }
}

carregarDados();