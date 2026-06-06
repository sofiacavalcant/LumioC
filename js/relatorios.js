const USUARIO_ID = localStorage.getItem('lumio_usuario_id') || 1;

function fmt(v) {
  return `R$ ${Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
}

let chartComparativo = null;

async function carregarRelatorios() {
  const meses = [];
  const agora = new Date();

  for (let i = 2; i >= 0; i--) {
    const d = new Date(agora.getFullYear(), agora.getMonth() - i, 1);
    meses.push({
      mes: String(d.getMonth() + 1).padStart(2, '0'),
      ano: String(d.getFullYear()),
      label: d.toLocaleString('pt-BR', { month: 'long', year: 'numeric' })
        .replace(' de ', '/')
        .replace(/^\w/, c => c.toUpperCase())
    });
  }

  const resultados = await Promise.all(meses.map(async m => {
    try {
      const res = await fetch(`/api/transacoes/resumo?usuario_id=${USUARIO_ID}&mes=${m.mes}&ano=${m.ano}`);
      const data = await res.json();
      return { ...m, receitas: data.receita || 0, despesas: data.despesa || 0 };
    } catch {
      return { ...m, receitas: 0, despesas: 0 };
    }
  }));

  renderizarGrafico(resultados);
  renderizarHistorico(resultados.slice().reverse());
}

function renderizarGrafico(dados) {
  if (chartComparativo) chartComparativo.destroy();
  const ctx = document.getElementById('chart-comparativo').getContext('2d');
  chartComparativo = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: dados.map(d => d.label),
      datasets: [
        {
          label: 'Receitas',
          data: dados.map(d => d.receitas),
          backgroundColor: '#1D9E75',
          borderRadius: 6,
        },
        {
          label: 'Despesas',
          data: dados.map(d => d.despesas),
          backgroundColor: '#534AB7',
          borderRadius: 6,
        }
      ]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { position: 'bottom' },
        tooltip: {
          callbacks: {
            label: ctx => `${ctx.dataset.label}: R$ ${ctx.parsed.y.toLocaleString('pt-BR')}`
          }
        }
      },
      scales: {
        x: { grid: { display: false }, border: { display: false } },
        y: {
          grid: { color: 'rgba(0,0,0,0.06)' },
          border: { display: false },
          ticks: { callback: v => `R$ ${v.toLocaleString('pt-BR')}` }
        }
      }
    }
  });
}

function renderizarHistorico(dados) {
  const el = document.getElementById('historico');
  el.innerHTML = dados.map((h, i) => {
    const saldo = h.receitas - h.despesas;
    const anterior = dados[i + 1];
    let variacao = '';
    if (anterior && anterior.despesas > 0) {
      const diff = Math.round(((h.despesas - anterior.despesas) / anterior.despesas) * 100);
      variacao = diff > 0
        ? `<span style="color:#A32D2D;font-size:0.75rem;">▲ +${diff}% despesas</span>`
        : `<span style="color:#0F6E56;font-size:0.75rem;">▼ ${diff}% despesas</span>`;
    }

    return `
      <div class="report-row">
        <span class="report-row__month">${h.label}</span>
        <div class="report-row__vals">
          <span>Receitas <b>${fmt(h.receitas)}</b></span>
          <span>Despesas <b>${fmt(h.despesas)}</b></span>
          <span>Saldo <b style="color:#0F6E56;">${fmt(saldo)}</b></span>
          ${variacao}
        </div>
        <button class="btn btn--outline btn--sm" onclick="baixarPDF('${h.label}', '${h.mes}', '${h.ano}')">
          Baixar PDF
        </button>
      </div>
    `;
  }).join('');
}

function exportarPDF() {
  const agora = new Date();
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const ano = agora.getFullYear();
  gerarPDF(agora.toLocaleString('pt-BR', { month: 'long', year: 'numeric' }), mes, String(ano));
}

function baixarPDF(label, mes, ano) {
  gerarPDF(label, mes, ano);
}

async function gerarPDF(label, mes, ano) {
  try {
    const res = await fetch(`/api/transacoes/resumo?usuario_id=${USUARIO_ID}&mes=${mes}&ano=${ano}`);
    const data = await res.json();
    const nome = localStorage.getItem('lumio_usuario_nome') || 'Usuário';

    const conteudo = `
LUMIO — RELATÓRIO FINANCEIRO
==============================
Usuário: ${nome}
Período: ${label}

RESUMO
------
Receitas:  ${fmt(data.receita)}
Despesas:  ${fmt(data.despesa)}
Saldo:     ${fmt(data.saldo)}
Economia:  ${data.economia_percentual}%

GASTOS POR CATEGORIA
--------------------
${data.categorias.map(c => `${c.categoria}: ${fmt(c.total)}`).join('\n')}

ÚLTIMAS TRANSAÇÕES
------------------
${data.ultimas_transacoes.map(t =>
  `${t.data} | ${t.descricao} | ${t.categoria} | ${t.tipo === 'receita' ? '+' : '-'}${fmt(t.valor)}`
).join('\n')}
    `.trim();

    const blob = new Blob([conteudo], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lumio-relatorio-${mes}-${ano}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  } catch {
    alert('Erro ao gerar relatório.');
  }
}

carregarRelatorios();