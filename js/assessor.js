const USUARIO_ID = localStorage.getItem('lumio_usuario_id') || 1;
const SESSION_ID = crypto.randomUUID();

const messagesEl = document.getElementById('chat-messages');
const inputEl = document.getElementById('chat-input');

function addBubble(texto, tipo) {
  const wrap = document.createElement('div');
  wrap.style.alignSelf = tipo === 'ia' ? 'flex-start' : 'flex-end';

  if (tipo === 'ia') {
    wrap.innerHTML = `
      <div style="font-size:0.7rem;color:#9B9A94;margin-bottom:3px;">Assessor Lumio</div>
      <div class="chat__bubble chat__bubble--ia">${texto}</div>
    `;
  } else {
    wrap.innerHTML = `
      <div style="font-size:0.7rem;color:#9B9A94;margin-bottom:3px;text-align:right;">Você</div>
      <div class="chat__bubble chat__bubble--user">${texto}</div>
    `;
  }

  messagesEl.appendChild(wrap);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function addLoading() {
  const el = document.createElement('div');
  el.id = 'loading-bubble';
  el.style.alignSelf = 'flex-start';
  el.innerHTML = `
    <div class="chat__bubble chat__bubble--ia" style="color:#AFA9EC;">
      Analisando...
    </div>
  `;
  messagesEl.appendChild(el);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function removeLoading() {
  const el = document.getElementById('loading-bubble');
  if (el) el.remove();
}

async function buscarResumoFinanceiro() {
  try {
    const res = await fetch(`/api/transacoes/resumo?usuario_id=${USUARIO_ID}`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function enviarMensagem() {
  const texto = inputEl.value.trim();
  if (!texto) return;

  addBubble(texto, 'user');
  inputEl.value = '';
  addLoading();

  const dadosFinanceiros = await buscarResumoFinanceiro();

  try {
    const res = await fetch('/api/gemini/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-session-id': SESSION_ID
      },
      body: JSON.stringify({ mensagem: texto, dadosFinanceiros })
    });

    const data = await res.json();
    removeLoading();

    if (!res.ok) {
      addBubble(data.erro || 'Erro ao processar sua mensagem.', 'ia');
    } else {
      addBubble(data.resposta, 'ia');
    }
  } catch {
    removeLoading();
    addBubble('Não foi possível conectar ao servidor. Verifique se ele está rodando.', 'ia');
  }
}

inputEl.addEventListener('keydown', e => {
  if (e.key === 'Enter') enviarMensagem();
});