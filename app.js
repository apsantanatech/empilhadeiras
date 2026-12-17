/* ============ Gestão de Empilhadeiras — interface ============ */
const S = { token: null, boot: null, emp: null, view: null, filtro: {}, cache: {} };
const $ = sel => document.querySelector(sel);
const esc = v => String(v === null || v === undefined ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return S['_' + k] || null; } },
  set(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { S['_' + k] = v; } }
};

const API_URL = (window.APP_CONFIG || {}).API_URL || '';
function tratar_(r, res, rej) {
  if (r && r.ok) return res(r.data);
  if (r && r.erro === 'SESSAO') { sair(true); return rej(new Error(r.msg)); }
  rej(new Error((r && r.msg) || 'Erro inesperado.'));
}
function call(acao, params) {
  if (API_URL) {
    // versão hospedada no GitHub: fala com o Apps Script pelo doPost
    return new Promise((res, rej) => {
      fetch(API_URL, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ token: S.token, acao: acao, params: params || {} }) })
        .then(r => { if (!r.ok) throw new Error('Servidor respondeu ' + r.status); return r.json(); })
        .then(r => tratar_(r, res, rej))
        .catch(e => rej(new Error(/fetch|network|Failed/i.test(e.message) ? 'Sem conexão com o servidor. Verifique a internet e tente de novo.' : e.message)));
    });
  }
  return new Promise((res, rej) => {
    google.script.run
      .withSuccessHandler(r => {
        if (r && r.ok) return res(r.data);
        if (r && r.erro === 'SESSAO') { sair(true); return rej(new Error(r.msg)); }
        rej(new Error((r && r.msg) || 'Erro inesperado.'));
      })
      .withFailureHandler(e => rej(new Error(e && e.message ? e.message : 'Falha de comunicação. Tente de novo.')))
      .api(S.token, acao, params || {});
  });
}

/* ---------- formatação ---------- */
const d0 = v => { if (!v) return null; const d = new Date(v); return isNaN(d) ? null : d; };
const fData = v => { const d = d0(v); return d ? d.toLocaleDateString('pt-BR') : ''; };
const fDH = v => { const d = d0(v); return d ? d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : ''; };
const fN = (v, c) => (v === null || v === undefined || v === '') ? '' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: c === undefined ? 1 : c });
const fR = v => (v === null || v === undefined || v === '') ? '' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const isoDia = d => { const z = n => ('0' + n).slice(-2); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); };
const curto = id => String(id || '').slice(0, 6).toUpperCase();
const chip = (txt, cor) => '<span class="chip ' + (cor || 'cinza') + '">' + esc(txt) + '</span>';
const corGrav = g => g === 'Perigoso' ? 'vermelho' : g === 'Sério' ? 'amarelo' : 'cinza';
const corSt = s => ({ 'Aberto': 'azul', 'Aberta': 'azul', 'Em atendimento': 'azul', 'Em execução': 'azul', 'Aguardando peça': 'amarelo',
  'Resolvido': 'verde', 'Concluída': 'verde', 'Encerrado': 'cinza', 'Cancelado': 'cinza', 'Cancelada': 'cinza', 'Migrado': 'cinza',
  'Operando': 'verde', 'Bloqueada': 'vermelho', 'Inativa': 'cinza', 'Solicitada': 'azul', 'Em cotação': 'azul', 'Comprada': 'amarelo',
  'Recebida': 'verde', 'Instalada': 'cinza' }[s] || 'cinza');
const barra = (pct, cor) => '<div class="barra"><i class="' + cor + '" style="width:' + Math.max(0, Math.min(100, pct || 0)) + '%"></i></div>';
const opts = (lista, sel, vazio) => (vazio !== undefined ? '<option value="">' + esc(vazio) + '</option>' : '') +
  lista.map(o => { const v = typeof o === 'object' ? o.v : o, t = typeof o === 'object' ? o.t : o;
    return '<option value="' + esc(v) + '"' + (String(v) === String(sel === undefined || sel === null ? '' : sel) ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('');
const tem = perfis => perfis.indexOf(S.boot.usuario.perfil) >= 0;
const vazio = (msg, cols) => cols ? '<tr><td colspan="' + cols + '" class="vazio">' + esc(msg) + '</td></tr>' : '<div class="vazio">' + esc(msg) + '</div>';

function toast(msg, erro) {
  const t = $('#toast'); t.textContent = msg; t.className = 'toast' + (erro ? ' erro' : ''); t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => t.hidden = true, erro ? 6000 : 3200);
}
function abrirModal(html, grande) {
  const m = $('#modal');
  m.innerHTML = '<div class="box' + (grande ? ' lg' : '') + '" role="dialog" aria-modal="true">' + html + '</div>';
  m.hidden = false;
  m.onclick = e => { if (e.target === m) fecharModal(); };
}
function fecharModal() { pararLeitor(); $('#modal').hidden = true; $('#modal').innerHTML = ''; }
const cabModal = t => '<div class="mh"><h2>' + t + '</h2><button class="btn sm" onclick="fecharModal()" aria-label="Fechar">✕</button></div>';
function carregando(alvo) { (alvo || $('#conteudo')).innerHTML = '<div class="carregando"><div class="spin"></div>Carregando…</div>'; }
async function acao(btn, fn) {
  if (btn) btn.disabled = true;
  try { return await fn(); } catch (e) { toast(e.message, true); } finally { if (btn) btn.disabled = false; }
}
function val(id) { const el = document.getElementById(id); return el ? el.value : undefined; }

/* ---------- login ---------- */
async function iniciar() {
  if (API_URL && !/^https:\/\//.test(API_URL)) {
    $('#app').innerHTML = '<div class="login"><div class="card"><h2>Configuração pendente</h2><p class="muted" style="margin:0">Abra o arquivo <b>config.js</b> no GitHub e cole em API_URL o endereço do app da Web do Apps Script (termina em /exec).</p></div></div>';
    return;
  }
  S.token = store.get('emp_token');
  if (S.token) {
    let bootSalvo = null;
    try { bootSalvo = JSON.parse(store.get('emp_boot') || 'null'); } catch (e) { bootSalvo = null; }
    if (bootSalvo) {
      // abre na hora com o último boot e confirma a sessão em segundo plano
      iniciarCom(bootSalvo);
      call('boot').then(b => { S.boot = b; store.set('emp_boot', JSON.stringify(b)); }).catch(() => {});
      return;
    }
    try { await entrar(); return; } catch (e) { S.token = null; }
  }
  try {
    const st = await call('auth.status');
    telaLogin(st.precisaSetup);
  } catch (e) { $('#app').innerHTML = '<div class="vazio">' + esc(e.message) + '</div>'; }
}

function telaLogin(setup) {
  $('#app').innerHTML = '<div class="login"><form class="card" onsubmit="return false">' +
    '<div class="marca" style="color:var(--ink)">' + icone() + 'Empilhadeiras</div>' +
    (setup ? '<div class="alerta info">Primeiro acesso: crie o administrador geral do sistema.</div>' +
      '<label class="campo"><span>Nome</span><input id="lg_nome" autocomplete="name"></label>' : '<p class="muted" style="margin:0">Entre com seu e-mail e senha.</p>') +
    '<label class="campo"><span>E-mail</span><input id="lg_email" type="email" autocomplete="username"></label>' +
    '<label class="campo"><span>Senha</span><input id="lg_senha" type="password" autocomplete="' + (setup ? 'new-password' : 'current-password') + '"></label>' +
    '<button class="btn pri" id="lg_btn" type="submit">' + (setup ? 'Criar e entrar' : 'Entrar') + '</button>' +
    '<p class="muted peq" style="margin:0">Esqueceu a senha? Peça ao gestor da sua filial para definir uma nova.</p></form></div>';
  $('#lg_btn').onclick = () => acao($('#lg_btn'), async () => {
    const p = { email: val('lg_email'), senha: val('lg_senha') };
    let r;
    if (setup) { p.nome = val('lg_nome'); r = await call('auth.setup', p); } else r = await call('auth.login', p);
    S.token = r.token; store.set('emp_token', r.token);
    await entrar();
  });
}

async function entrar() {
  const b = await call('boot');
  store.set('emp_boot', JSON.stringify(b));
  iniciarCom(b);
}

function iniciarCom(b) {
  S.boot = b;
  const salvo = store.get('emp_filial');
  S.emp = (S.boot.empresas.find(e => e.idEmpresa === salvo) || S.boot.empresas[0] || {}).idEmpresa;
  if (!S.emp) throw new Error('Seu usuário não tem filial liberada.');
  montar();
  if (S.boot.usuario.trocarSenha) trocarSenha(true);
  preCarregar();
}

/** Busca em segundo plano o que o usuário provavelmente vai abrir em seguida. */
function preCarregar() {
  const emp = S.emp;
  if (!S.cache['form_' + emp]) call('checklist.form', { idEmpresa: emp }).then(d => S.cache['form_' + emp] = d).catch(() => {});
}

function sair(silencioso) {
  if (!silencioso && S.token) call('auth.logout').catch(() => {});
  S.token = null; store.set('emp_token', null); store.set('emp_boot', null); S.cache = {}; fecharModal();
  telaLogin(false);
}

function trocarSenha(obrigatorio) {
  abrirModal(cabModal(obrigatorio ? 'Defina sua senha' : 'Trocar senha') +
    (obrigatorio ? '<div class="alerta warn">Sua senha é provisória. Escolha uma senha sua para continuar.</div>' : '') +
    '<div class="form"><label class="campo full"><span>Senha atual</span><input id="ts_a" type="password"></label>' +
    '<label class="campo"><span>Nova senha (mín. 6)</span><input id="ts_n" type="password"></label>' +
    '<label class="campo"><span>Repita a nova senha</span><input id="ts_r" type="password"></label></div>' +
    '<div class="acoes"><button class="btn pri" id="ts_b">Salvar senha</button></div>');
  $('#ts_b').onclick = () => acao($('#ts_b'), async () => {
    if (val('ts_n') !== val('ts_r')) throw new Error('As senhas não conferem.');
    await call('auth.trocarSenha', { atual: val('ts_a'), nova: val('ts_n') });
    S.boot.usuario.trocarSenha = false; fecharModal(); toast('Senha alterada.');
  });
}

/* ---------- estrutura ---------- */
function icone() {
  return '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#F2B53A" stroke-width="2" aria-hidden="true"><path d="M4 18V6h6l3 6h3"/><path d="M16 4v14"/><path d="M16 14h5"/><circle cx="7" cy="19" r="2"/><circle cx="13" cy="19" r="2"/></svg>';
}
const ABAS = [
  { id: 'painel', t: 'Painel', p: ['Admin', 'Gestor', 'Técnico', 'Líder'] },
  { id: 'checklist', t: 'Novo checklist', p: ['Admin', 'Gestor', 'Técnico', 'Líder', 'Operador'] },
  { id: 'historico', t: 'Checklists', p: ['Admin', 'Gestor', 'Técnico', 'Líder'] },
  { id: 'chamados', t: 'Chamados', p: ['Admin', 'Gestor', 'Técnico', 'Líder'] },
  { id: 'manutencao', t: 'Manutenção / OS', p: ['Admin', 'Gestor', 'Técnico', 'Líder'] },
  { id: 'pecas', t: 'Peças', p: ['Admin', 'Gestor', 'Técnico'] },
  { id: 'baterias', t: 'Baterias', p: ['Admin', 'Gestor', 'Técnico', 'Líder'] },
  { id: 'cadastros', t: 'Cadastros', p: ['Admin', 'Gestor', 'Líder', 'Técnico'] },
  { id: 'parametros', t: 'Parâmetros', p: ['Admin', 'Gestor'] }
];
function abasDoUsuario() {
  return ABAS.filter(a => tem(a.p) && (a.id !== 'cadastros' || S.boot.cad.length));
}

function montar() {
  const u = S.boot.usuario, abas = abasDoUsuario();
  if (!S.view || !abas.find(a => a.id === S.view)) S.view = abas[0].id;
  $('#app').innerHTML = '<header class="topo"><div class="in"><div class="l1">' +
    '<div class="marca">' + icone() + 'Empilhadeiras</div>' +
    '<div class="filiais" role="group" aria-label="Filial">' + S.boot.empresas.map(e =>
      '<button class="' + (e.idEmpresa === S.emp ? 'on' : '') + '" onclick="trocaFilial(\'' + esc(e.idEmpresa) + '\')" title="' + esc(e.empresa) + '">' + esc(e.sigla || e.empresa) + '</button>').join('') + '</div>' +
    '<div class="usuario"><span class="nome">' + esc(u.nome) + ' · ' + esc(u.perfil) + '</span>' +
    '<button class="link" onclick="trocarSenha()">Senha</button><button class="link" onclick="sair()">Sair</button><span class="peq" style="opacity:.6">v' + esc(S.boot.versao || '') + '</span></div></div>' +
    '<nav class="abas" aria-label="Módulos">' + abas.map(a => '<button class="' + (a.id === S.view ? 'on' : '') + '" onclick="ir(\'' + a.id + '\')">' + a.t + '</button>').join('') + '</nav>' +
    '</div></header><main id="conteudo"></main>';
  render();
}
function trocaFilial(id) {
  S.emp = id; store.set('emp_filial', id);
  Object.keys(S.cache).forEach(k => { if (!/^(painel|form)_/.test(k)) delete S.cache[k]; });
  montar(); preCarregar();
}
function ir(v, filtro) { S.view = v; if (filtro) S.filtro[v] = Object.assign(S.filtro[v] || {}, filtro); montar(); window.scrollTo(0, 0); }
function nomeFilial() { const e = S.boot.empresas.find(x => x.idEmpresa === S.emp) || {}; return (e.sigla ? e.sigla + ' · ' : '') + (e.empresa || ''); }

function render() {
  carregando();
  const f = { painel: vPainel, checklist: vChecklist, historico: vHistorico, chamados: vChamados, manutencao: vManutencao,
    pecas: vPecas, baterias: vBaterias, cadastros: vCadastros, parametros: vParametros }[S.view];
  Promise.resolve(f()).catch(e => { $('#conteudo').innerHTML = '<div class="alerta bad">' + esc(e.message) + '</div>'; });
}

/* ================= PAINEL ================= */
async function vPainel() {
  const emp = S.emp, chave = 'painel_' + emp, salvo = S.cache[chave];
  if (salvo) {
    desenharPainel(salvo);
    call('painel', { idEmpresa: emp }).then(d => { S.cache[chave] = d; if (S.view === 'painel' && S.emp === emp && !$('#modal').innerHTML) desenharPainel(d); }).catch(() => {});
    return;
  }
  const d = await call('painel', { idEmpresa: emp });
  S.cache[chave] = d;
  desenharPainel(d);
}

function desenharPainel(d) {
  S.cache.frota = d.frota;
  const k = d.kpi;
  const bloq = d.frota.filter(f => f.status === 'Bloqueada');
  const atras = d.chamados.filter(c => c.atrasado);
  let h = '<div class="titulo"><h1>Painel · ' + esc(nomeFilial()) + '</h1><div class="acoes">' +
    '<button class="btn" onclick="render()">Atualizar</button><button class="btn pri" onclick="ir(\'checklist\')">Novo checklist</button></div></div>';
  bloq.forEach(f => h += '<div class="alerta bad" role="alert"><b>' + esc(f.codigo) + ' bloqueada</b><span>— chamado aberto com item crítico. Só volta a operar com a liberação do gestor.</span>' +
    '<button class="link" style="margin-left:auto" onclick="ir(\'chamados\')">Ver chamados</button></div>');
  if (atras.length) h += '<div class="alerta warn"><b>' + atras.length + ' chamado(s) com prazo estourado.</b><button class="link" style="margin-left:auto" onclick="ir(\'chamados\')">Ver</button></div>';
  if (!d.turnosConfigurados) h += '<div class="alerta info">Os horários dos turnos desta filial ainda não foram cadastrados. ' +
    (tem(['Admin', 'Gestor']) ? '<button class="link" onclick="ir(\'parametros\')">Cadastrar em Parâmetros</button>' : 'Peça ao gestor para cadastrar em Parâmetros.') + '</div>';
  h += '<div class="kpis">' +
    kpi('Disponíveis', k.operando + ' de ' + k.total, k.total ? Math.round(k.operando / k.total * 100) + '% da frota' : '') +
    kpi('Preventivas vencidas', k.vencidas, 'acima de ' + fN(d.params.intervalo, 0) + ' h', k.vencidas ? 'var(--badbar)' : '') +
    kpi('Preventivas próximas', k.proximas, 'a partir de ' + fN(d.params.alerta, 0) + ' h', k.proximas ? 'var(--warnbar)' : '') +
    kpi('Chamados abertos', k.chamados, k.porGravidade.Perigoso + ' perigoso · ' + k.porGravidade['Sério'] + ' sério · ' + k.porGravidade.Moderado + ' moderado') +
    kpi('Checklists do dia', k.checklistsDia + ' de ' + k.checklistsEsperados, 'desde ' + fDH(d.inicioDia)) +
    kpi('OS abertas', k.osAbertas, '') + '</div>';
  h += '<section class="titulo"><h2>Frota e preventiva de ' + fN(d.params.intervalo, 0) + ' h</h2><span class="muted peq">Clique numa máquina para ver as opções</span></section>';
  h += d.frota.length ? '<div class="grid">' + d.frota.map(cardMaquina).join('') + '</div>' : vazio('Nenhuma empilhadeira cadastrada nesta filial.');
  h += '<div class="cols"><section style="display:flex;flex-direction:column;gap:8px"><h2>Checklists do dia por turno</h2>' + gradeTurnos(d) + '</section>' +
    '<section style="display:flex;flex-direction:column;gap:8px"><h2>Chamados abertos</h2>' + listaChamadosCurta(d.chamados) + '</section></div>';
  $('#conteudo').innerHTML = h;
}
const kpi = (r, v, s, cor) => '<div class="card kpi"><div class="r">' + esc(r) + '</div><div class="v"' + (cor ? ' style="color:' + cor + '"' : '') + '>' + esc(v) + '</div><div class="r peq">' + esc(s) + '</div></div>';

function cardMaquina(f) {
  const p = f.prev;
  const corChip = f.status === 'Bloqueada' ? 'vermelho' : f.status === 'Inativa' ? 'cinza' : 'verde';
  let linhaPrev;
  if (p.desde !== null) linhaPrev = '<div><div class="lin peq" style="margin-bottom:4px"><span>' + fN(p.desde, 0) + ' h desde a preventiva</span><b>' +
    (p.situacao === 'Vencida' ? '<span style="color:var(--badbar)">Vencida</span>' : p.pct + '%') + '</b></div>' + barra(p.pct, p.cor) + '</div>';
  else linhaPrev = '<div class="alerta info peq" style="padding:6px 10px">' + esc(p.situacao === 'Verificar horímetro' ? 'Horímetro atual menor que o da última preventiva: registre a troca do horímetro ou corrija em Cadastros.' :
    p.situacao === 'Sem leitura' ? 'Sem leitura de horímetro ainda.' : 'Sem preventiva registrada: informe a última em Cadastros > Empilhadeiras.') + '</div>';
  const prevTxt = p.situacao === 'Vencida' ? (f.osPreventiva ? 'OS preventiva ' + curto(f.osPreventiva) + ' aberta' : 'Gerar OS preventiva') :
    (p.previsaoDias ? 'Previsão: ≈ ' + p.previsaoDias + ' dia(s)' + (f.media ? ' (' + fN(f.media) + ' h/dia)' : '') : (f.media ? fN(f.media) + ' h/dia' : ''));
  return '<div class="card maq' + (f.status === 'Bloqueada' ? ' bloq' : '') + '" tabindex="0" role="button" onclick="menuMaquina(\'' + f.idEmpilhadeira + '\')">' +
    '<div class="cab"><div><div class="cod">' + esc(f.codigo) + '</div><div class="muted peq">' + esc([f.modelo, f.ano].filter(Boolean).join(' · ')) + '</div></div>' + chip(f.status, corChip) + '</div>' +
    '<div class="lin"><span class="muted">Horímetro</span><b>' + (p.atual !== null ? fN(p.atual, 0) + ' h' : '—') + '</b></div>' + linhaPrev +
    '<div class="muted peq">' + [prevTxt ? esc(prevTxt) : '', f.ultimoChecklist ? 'Último checklist ' + esc(fDH(f.ultimoChecklist.data)) + (f.ultimoChecklist.bateria ? ' · bateria ' + esc(f.ultimoChecklist.bateria) : '') : '',
      f.chamados ? '<b style="color:' + (f.perigoso ? 'var(--badbar)' : 'var(--warn)') + '">' + f.chamados + ' chamado(s)</b>' : ''].filter(Boolean).join(' · ') + '</div></div>';
}

function menuMaquina(id) {
  const f = (S.cache.frota || []).find(x => x.idEmpilhadeira === id); if (!f) return;
  const p = f.prev;
  abrirModal(cabModal(esc(f.codigo)) +
    '<div class="muted">' + esc([f.marca, f.modelo, f.serie, f.ano].filter(Boolean).join(' · ')) + '</div>' +
    '<div class="kpis">' + kpi('Situação', f.status, '') + kpi('Horímetro', p.atual !== null ? fN(p.atual, 0) + ' h' : '—', '') +
    kpi('Desde a preventiva', p.desde !== null ? fN(p.desde, 0) + ' h' : '—', p.situacao) + kpi('Média de uso', f.media ? fN(f.media) + ' h/dia' : '—', 'últimos 60 dias') + '</div>' +
    '<div class="acoes">' +
    (f.status !== 'Bloqueada' ? '<button class="btn pri" onclick="fecharModal();ir(\'checklist\',{maquina:\'' + id + '\'})">Fazer checklist</button>' : '') +
    (tem(['Admin', 'Gestor', 'Líder', 'Técnico']) ? '<button class="btn" onclick="novoChamado(\'' + id + '\')">Abrir chamado</button>' : '') +
    (tem(['Admin', 'Gestor', 'Técnico']) ? (f.osPreventiva ? '<button class="btn" onclick="verOS(\'' + f.osPreventiva + '\')">Ver OS preventiva</button>' :
      '<button class="btn" onclick="novaOS(\'' + id + '\',\'Preventiva\')">Abrir OS preventiva</button>') +
      '<button class="btn" onclick="novaOS(\'' + id + '\',\'Corretiva\')">Abrir OS corretiva</button>' : '') +
    '<button class="btn" onclick="fecharModal();ir(\'historico\',{idEmpilhadeira:\'' + id + '\'})">Ver checklists</button>' +
    (f.status === 'Bloqueada' && tem(['Admin', 'Gestor']) ? '<button class="btn bad" onclick="ir(\'chamados\');fecharModal()">Liberar pelo chamado</button>' : '') +
    '</div>');
}

function gradeTurnos(d) {
  const ts = d.turnos.length ? d.turnos : ['Sem turno'];
  const extra = d.grade.some(g => g.turnos['Sem turno']) && ts.indexOf('Sem turno') < 0 ? ['Sem turno'] : [];
  const cols = ts.concat(extra);
  if (!d.grade.length) return vazio('Sem máquinas.');
  return '<div class="tbl-box"><table class="t"><thead><tr><th scope="col">Máquina</th>' + cols.map(t => '<th scope="col">' + esc(t) + '</th>').join('') + '</tr></thead><tbody>' +
    d.grade.map(g => '<tr><th scope="row">' + esc(g.codigo) + '</th>' + cols.map(t => {
      const c = g.turnos[t];
      if (c) return '<td><span style="color:' + (c.nok ? 'var(--badbar)' : 'var(--ok)') + ';font-weight:600">' + (c.nok ? 'NOK ' : '✓ ') + esc(c.hora) + '</span> <span class="muted">' + esc(String(c.operador || '').split(' ')[0]) + '</span></td>';
      if (g.status === 'Bloqueada') return '<td><span class="muted">Bloqueada</span></td>';
      const est = (d.estadoTurno || {})[t];
      return '<td>' + (est === 'passado' ? '<span style="color:var(--badbar);font-weight:600">Não feito</span>' : est === 'futuro' ? '<span class="muted">—</span>' :
        '<span style="color:var(--warn);font-weight:600">Pendente</span>') + '</td>';
    }).join('') + '</tr>').join('') + '</tbody></table></div>';
}

function listaChamadosCurta(l) {
  if (!l.length) return '<div class="card muted">Nenhum chamado aberto.</div>';
  return '<div class="card" style="padding:0">' + l.slice(0, 8).map((c, i) => '<div style="padding:10px 14px;display:flex;gap:10px;align-items:center;cursor:pointer;' + (i ? 'border-top:1px solid var(--line2)' : '') +
    '" onclick="verChamado(\'' + c.idChamado + '\')">' + chip(c.gravidade, corGrav(c.gravidade)) + '<div style="flex:1;min-width:0"><b>' + esc(c.empilhadeira) + '</b> · ' + esc(c.status) +
    '<div class="muted peq" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(c.descricao) + '</div></div>' +
    (c.atrasado ? '<b style="color:var(--badbar)">atrasado</b>' : '<span class="muted peq">até ' + esc(fDH(c.prazo)) + '</span>') + '</div>').join('') + '</div>';
}

/* ================= NOVO CHECKLIST ================= */
async function vChecklist() {
  const emp = S.emp, chave = 'form_' + emp;
  const daMemoria = !!S.cache[chave];
  const d = S.cache[chave] || await call('checklist.form', { idEmpresa: emp });
  S.cache[chave] = d;
  if (daMemoria) {
    // atualiza horímetros e situação em segundo plano, sem apagar o que o operador já marcou
    call('checklist.form', { idEmpresa: emp }).then(n => {
      S.cache[chave] = n;
      if (!S.ck || S.ck.form !== d) return;
      S.ck.form = n;
      if (!S.ck.maq) n.empilhadeiras.forEach(e => { const b = document.getElementById('mq_' + e.idEmpilhadeira); if (b) b.disabled = e.status === 'Bloqueada'; });
      else ckMaquina(S.ck.maq, true);
    }).catch(() => {});
  }
  const pre = (S.filtro.checklist || {}).maquina;
  S.ck = { form: d, maq: null, resp: {}, obs: {}, fotos: [], id: novoIdLocal() };
  S.filtro.checklist = {};
  let h = '<div class="ck"><div class="titulo"><h1>Checklist · ' + esc(nomeFilial()) + '</h1></div>';
  if (!d.empilhadeiras.length) { $('#conteudo').innerHTML = h + vazio('Nenhuma empilhadeira cadastrada nesta filial.') + '</div>'; return; }
  h += secaoLeitura('OPE', '1. Operador', 'Leia o QR do crachá ou digite a matrícula',
    '<select id="ck_op" onchange="ckAplicar(\'OPE\',this.value,true)">' + opts(d.operadores.map(o => ({ v: o.idOperador, t: o.nome + (o.matricula ? ' (' + o.matricula + ')' : '') })), '', 'Ou escolha na lista…') + '</select>');
  h += secaoLeitura('EMP', '2. Empilhadeira', 'Leia o QR da máquina ou digite o código',
    '<div class="maqs">' + d.empilhadeiras.map(e =>
    '<button id="mq_' + e.idEmpilhadeira + '" onclick="ckMaquina(\'' + e.idEmpilhadeira + '\')"' + (e.status === 'Bloqueada' ? ' disabled title="Bloqueada"' : '') + '><b>' + esc(e.codigo) + '</b>' +
    '<span class="peq ' + (e.status === 'Bloqueada' ? '' : 'muted') + '" style="' + (e.status === 'Bloqueada' ? 'color:var(--badbar);font-weight:600' : '') + '">' +
    (e.status === 'Bloqueada' ? 'Bloqueada' : (e.prev.situacao === 'Vencida' ? 'Preventiva vencida' : e.prev.faltam !== null ? 'Preventiva em ' + fN(e.prev.faltam, 0) + ' h' : (e.modelo || ''))) + '</span></button>').join('') + '</div>');
  h += secaoLeitura('BAT', '3. Bateria', 'Leia o QR da bateria ou digite o código',
    '<select id="ck_bat" onchange="ckAplicar(\'BAT\',this.value,true)">' + opts(d.baterias.map(b => ({ v: b.idBateria, t: b.codigo })), '', 'Ou escolha na lista…') + '</select>');
  h += '<section class="card" style="display:flex;flex-direction:column;gap:10px"><h3>4. Turno e horímetro</h3><div class="form">' +
    '<label class="campo"><span>Turno</span><select id="ck_turno">' + (d.turnos.length ? opts(d.turnos, d.turnoAtual || '', d.turnosConfigurados ? undefined : 'Selecione…') : '<option value="">—</option>') + '</select></label>' +
    '<label class="campo"><span>Carga na saída</span><select id="ck_carga">' + opts(['100%', '75%', '50%', '25%'], '100%') + '</select></label>' +
    '<label class="campo full"><span>Horímetro</span><input id="ck_h" inputmode="decimal" autocomplete="off" enterkeyhint="done" style="font-size:20px;font-weight:600"><small id="ck_hint" class="muted"></small></label>' +
    '</div></section>';
  const grupos = ['Funcional', 'Visual'];
  h += '<section style="display:flex;flex-direction:column;gap:10px"><h3>5. Itens · marque OK ou NOK em cada um</h3>' + grupos.map(g => {
    const its = d.itens.filter(i => i.grupo === g); if (!its.length) return '';
    return '<div class="itens"><div class="gh"><b>' + g + '</b><span class="muted peq">' + its.length + ' itens</span></div>' + its.map(i =>
      '<div class="it" id="it_' + i.idItem + '"><div class="row"><div class="nm"><span>' + esc(i.item) + '</span>' + (i.critico ? '<small>Crítico: NOK bloqueia a máquina</small>' : '') + '</div>' +
      '<button class="okn ok" onclick="ckResp(\'' + i.idItem + '\',\'OK\')">OK</button><button class="okn nok" onclick="ckResp(\'' + i.idItem + '\',\'NOK\')">NOK</button></div>' +
      '<input id="io_' + i.idItem + '" placeholder="Descreva o problema" hidden oninput="S.ck.obs[\'' + i.idItem + '\']=this.value"></div>').join('') + '</div>';
  }).join('') + '</section>';
  h += '<section class="card" style="display:flex;flex-direction:column;gap:10px"><h3>6. Observações e fotos</h3>' +
    '<div id="ck_grav_box" hidden><label class="campo"><span>Gravidade do problema</span><select id="ck_grav">' + opts(['Moderado', 'Sério', 'Perigoso'], 'Moderado') + '</select></label></div>' +
    '<label class="campo"><span>Observação (opcional)</span><textarea id="ck_obs"></textarea></label>' +
    '<div><label class="btn" style="display:inline-flex;align-items:center;gap:6px">📷 Adicionar foto<input type="file" accept="image/*" capture="environment" multiple hidden onchange="ckFotos(this)"></label></div>' +
    '<div class="fotos" id="ck_fotos"></div></section>' +
    '<div id="ck_alerta"></div><div class="fixo"><button class="btn pri" id="ck_enviar" onclick="ckEnviar()">Enviar checklist</button></div></div>';
  $('#conteudo').innerHTML = h;
  if (pre && d.empilhadeiras.find(e => e.idEmpilhadeira === pre && e.status !== 'Bloqueada')) ckMaquina(pre, true);
  focoLeitura('OPE');
}

/* ---------- leitura de QR (câmera, leitor do coletor ou digitação) ---------- */
const TIPOS_QR = { OPE: 'operador', EMP: 'empilhadeira', BAT: 'bateria' };
function secaoLeitura(tipo, titulo, dica, alternativa) {
  return '<section class="card leit" id="sec_' + tipo + '"><div class="lin" style="align-items:center"><h3>' + titulo + '</h3><span id="ok_' + tipo + '"></span></div>' +
    '<div class="leitura"><input id="sc_' + tipo + '" placeholder="' + esc(dica) + '" autocomplete="off" autocapitalize="characters" enterkeyhint="go" ' +
    'onkeydown="if(event.key===\'Enter\'){event.preventDefault();ckLeitura(\'' + tipo + '\',this.value)}">' +
    '<button class="btn pri" onclick="ckCamera(\'' + tipo + '\')" aria-label="Ler QR com a câmera">' + iconeQR() + 'Ler QR</button></div>' + alternativa + '</section>';
}
function iconeQR() {
  return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" style="vertical-align:-4px;margin-right:6px"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2"/></svg>';
}
function focoLeitura(tipo) {
  const el = document.getElementById('sc_' + tipo);
  if (el && !el.disabled) { el.focus({ preventScroll: true }); document.getElementById('sec_' + tipo).scrollIntoView({ block: 'center', behavior: 'smooth' }); }
}
const normQR = v => String(v || '').trim().toUpperCase().replace(/\s+/g, ' ');
/** Encontra o registro a partir do texto lido: aceita EMP:id, o id, o código, a série ou a matrícula. */
function resolverQR(tipo, texto) {
  let t = String(texto || '').trim();
  if (!t) return { erro: 'Nada foi lido.' };
  const m = t.match(/^(EMP|BAT|OPE)\s*[:|]\s*(.+)$/i);
  if (m) {
    if (m[1].toUpperCase() !== tipo) return { erro: 'Este QR é de ' + TIPOS_QR[m[1].toUpperCase()] + ', não de ' + TIPOS_QR[tipo] + '.' };
    t = m[2].trim();
  }
  const k = normQR(t), f = S.ck.form;
  let r = null;
  if (tipo === 'OPE') r = f.operadores.find(o => o.idOperador === t || (o.matricula !== null && o.matricula !== undefined && normQR(o.matricula) === k) || normQR(o.nome) === k);
  if (tipo === 'EMP') r = f.empilhadeiras.find(e => e.idEmpilhadeira === t || normQR(e.codigo) === k || (e.serie && normQR(e.serie) === k));
  if (tipo === 'BAT') r = f.baterias.find(b => b.idBateria === t || normQR(b.codigo) === k || (b.serie && normQR(b.serie) === k));
  return r ? { item: r } : { erro: TIPOS_QR[tipo].charAt(0).toUpperCase() + TIPOS_QR[tipo].slice(1) + ' “' + t + '” não encontrado nesta filial.' };
}
function ckLeitura(tipo, texto) {
  const r = resolverQR(tipo, texto);
  const el = document.getElementById('sc_' + tipo);
  if (r.erro) { toast(r.erro, true); if (el) { el.select(); } vibrar([80, 60, 80]); return; }
  if (el) el.value = '';
  ckAplicar(tipo, tipo === 'OPE' ? r.item.idOperador : tipo === 'EMP' ? r.item.idEmpilhadeira : r.item.idBateria);
}
function vibrar(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* sem vibração */ } }
async function ckCamera(tipo) {
  const txt = await lerQR('Ler QR · ' + TIPOS_QR[tipo]);
  if (txt) ckLeitura(tipo, txt);
}
/** Marca a escolha e passa o foco para o próximo passo (fluxo pensado para coletor). */
function ckAplicar(tipo, id, daLista) {
  const f = S.ck.form;
  if (!id) return;
  if (tipo === 'OPE') {
    const o = f.operadores.find(x => x.idOperador === id); if (!o) return;
    S.ck.op = id; $('#ck_op').value = id;
    $('#ok_OPE').innerHTML = chip('✓ ' + o.nome.split(' ').slice(0, 2).join(' '), 'verde');
    vibrar(40); if (!S.ck.maq) focoLeitura('EMP');
  }
  if (tipo === 'EMP') {
    const e = f.empilhadeiras.find(x => x.idEmpilhadeira === id); if (!e) return;
    if (e.status === 'Bloqueada') { toast('A ' + e.codigo + ' está bloqueada por um chamado aberto. Não opere esta máquina.', true); vibrar([80, 60, 80]); return; }
    ckMaquina(id);
  }
  if (tipo === 'BAT') {
    const b = f.baterias.find(x => x.idBateria === id); if (!b) return;
    S.ck.bat = id; $('#ck_bat').value = id;
    $('#ok_BAT').innerHTML = chip('✓ ' + b.codigo, 'verde');
    vibrar(40); if (!daLista) { $('#ck_h').focus(); document.getElementById('ck_h').scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  }
}

let LEITOR_ = null;
function pararLeitor() {
  const l = LEITOR_; LEITOR_ = null;
  if (l) { try { l.stop().then(() => { try { l.clear(); } catch (e) { /* ok */ } }).catch(() => {}); } catch (e) { /* ok */ } }
}
/** Abre a câmera e devolve o texto do primeiro QR lido (ou null). */
function lerQR(titulo) {
  return new Promise(res => {
    let feito = false;
    const fim = txt => { if (feito) return; feito = true; fecharModal(); res(txt || null); };
    abrirModal('<div class="mh"><h2>' + esc(titulo) + '</h2><button class="btn sm" id="qr_x" aria-label="Fechar">✕</button></div>' +
      '<div id="leitor" style="width:100%;max-width:420px;margin:0 auto;border-radius:12px;overflow:hidden;background:#000;min-height:260px"></div>' +
      '<div class="muted" id="leitor_msg" style="text-align:center">Aponte a câmera para o QR Code.</div>');
    $('#qr_x').onclick = () => fim(null);
    $('#modal').onclick = e => { if (e.target === $('#modal')) fim(null); };
    carregarLib('Html5Qrcode', ['lib/html5-qrcode.min.js', 'html5-qrcode.min.js', 'https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js']).then(ok => {
    if (feito) return;
    if (!ok) { $('#leitor_msg').textContent = 'Não foi possível carregar o leitor de câmera (verifique a internet). Use o leitor do coletor ou digite o código.'; return; }
    const l = new Html5Qrcode('leitor');
    LEITOR_ = l;
    l.start({ facingMode: 'environment' }, { fps: 10, qrbox: (w, h) => { const t = Math.floor(Math.min(w, h) * 0.7); return { width: t, height: t }; } },
      txt => { vibrar(60); fim(txt); }, () => {})
      .catch(e => {
        LEITOR_ = null;
        $('#leitor_msg').innerHTML = 'Não foi possível abrir a câmera. Libere a câmera para este site nas permissões do navegador' +
          (API_URL ? '' : ' (dentro do Google Apps Script a câmera não funciona: use o endereço do GitHub)') + ', ou use o leitor do coletor / digite o código.';
      });
    });
  });
}

/** Garante que uma biblioteca esteja carregada: tenta a cópia local e, se faltar, a da internet. */
function carregarLib(global, fontes) {
  if (window[global]) return Promise.resolve(true);
  return fontes.reduce((p, src) => p.then(ok => ok || new Promise(res => {
    const sc = document.createElement('script');
    sc.src = src; sc.onload = () => res(!!window[global]); sc.onerror = () => { sc.remove(); res(false); };
    document.head.appendChild(sc);
  })), Promise.resolve(false));
}

function novoIdLocal() { const a = new Uint8Array(4); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => a[i] = Math.random() * 256); return Array.from(a, b => ('0' + b.toString(16)).slice(-2)).join(''); }

function ckMaquina(id, silencioso) {
  const d = S.ck.form; const e = d.empilhadeiras.find(x => x.idEmpilhadeira === id); if (!e) return;
  S.ck.maq = id;
  document.querySelectorAll('.maqs button').forEach(b => b.classList.toggle('on', b.id === 'mq_' + id));
  $('#ok_EMP').innerHTML = chip('✓ ' + e.codigo, 'verde');
  $('#ck_hint').textContent = e.horimetroAtual !== null ? 'Última leitura: ' + fN(e.horimetroAtual, 0) + ' h em ' + fDH(e.dataHorimetro) : 'Primeira leitura desta máquina';
  const bat = d.baterias.find(b => b.idEmpilhadeiraAtual === id);
  if (!silencioso) {
    vibrar(40);
    if (bat && !$('#ck_bat').value) ckAplicar('BAT', bat.idBateria, true);
    if (!S.ck.op) focoLeitura('OPE'); else focoLeitura('BAT');
  }
}
function ckResp(id, v) {
  S.ck.resp[id] = v;
  const el = $('#it_' + id);
  el.querySelector('.ok').classList.toggle('on', v === 'OK');
  el.querySelector('.nok').classList.toggle('on', v === 'NOK');
  $('#io_' + id).hidden = v !== 'NOK';
  ckGravidade();
}
function ckGravidade() {
  const nok = S.ck.form.itens.filter(i => S.ck.resp[i.idItem] === 'NOK');
  const crit = nok.some(i => i.critico);
  $('#ck_grav_box').hidden = !nok.length || crit;
  $('#ck_alerta').innerHTML = crit ? '<div class="alerta bad" role="alert"><b>Item crítico com problema.</b> Ao enviar, a máquina fica bloqueada e um chamado “Perigoso” é aberto para o gestor.</div>' :
    nok.length ? '<div class="alerta warn">' + nok.length + ' item(ns) com problema: um chamado será aberto.</div>' : '';
}

function reduzirImagem(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 1280, k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => rej(new Error('Imagem inválida.'));
      img.src = r.result;
    };
    r.onerror = () => rej(new Error('Falha ao ler a imagem.'));
    r.readAsDataURL(file);
  });
}
async function ckFotos(inp) {
  for (const f of Array.from(inp.files || [])) {
    try { S.ck.fotos.push(await reduzirImagem(f)); } catch (e) { toast(e.message, true); }
  }
  inp.value = '';
  $('#ck_fotos').innerHTML = S.ck.fotos.map((src, i) => '<img src="' + src + '" alt="Foto ' + (i + 1) + '">').join('');
}
async function enviarFotos(lista, entidade, idEntidade) {
  let n = 0;
  for (const src of lista) {
    await call('upload', { idEmpresa: S.emp, entidade: entidade, idEntidade: idEntidade, mime: 'image/jpeg', base64: src.split(',')[1] });
    n++;
  }
  return n;
}

async function ckEnviar(confirmar) {
  const c = S.ck, btn = $('#ck_enviar');
  await acao(btn, async () => {
    if (!c.maq) { focoLeitura('EMP'); throw new Error('Identifique a empilhadeira: leia o QR ou toque na máquina.'); }
    const p = { idEmpresa: S.emp, idChecklist: c.id, idEmpilhadeira: c.maq, idOperador: val('ck_op'), turno: val('ck_turno'), idBateria: val('ck_bat'),
      cargaSaida: val('ck_carga'), horimetro: val('ck_h'), itens: c.resp, obsItens: c.obs, gravidade: val('ck_grav'), observacao: val('ck_obs'), confirmarSalto: !!confirmar };
    if (!p.idOperador) { focoLeitura('OPE'); throw new Error('Identifique o operador: leia o crachá ou escolha na lista.'); }
    if (!p.idBateria && c.form.baterias.length) { focoLeitura('BAT'); throw new Error('Identifique a bateria: leia o QR ou escolha na lista.'); }
    if (!p.horimetro) throw new Error('Informe o horímetro.');
    const falta = c.form.itens.filter(i => !c.resp[i.idItem]);
    if (falta.length) { $('#it_' + falta[0].idItem).scrollIntoView({ block: 'center' }); throw new Error('Responda todos os itens (faltam ' + falta.length + ').'); }
    btn.textContent = 'Enviando…';
    const r = await call('checklist.salvar', p);
    btn.textContent = 'Enviar checklist';
    if (r.precisaConfirmar) {
      abrirModal(cabModal('Confira o horímetro') + '<div class="alerta warn">' + esc(r.msg) + '</div><div class="acoes"><button class="btn" onclick="fecharModal()">Corrigir</button>' +
        '<button class="btn pri" onclick="fecharModal();ckEnviar(true)">Está certo, enviar</button></div>');
      return;
    }
    delete S.cache['form_' + S.emp]; delete S.cache['painel_' + S.emp];
    preCarregar();
    let fotos = 0;
    if (c.fotos.length) { try { fotos = await enviarFotos(c.fotos, 'Checklists', r.idChecklist); } catch (e) { toast('Checklist salvo, mas uma foto falhou: ' + e.message, true); } }
    $('#conteudo').innerHTML = '<div class="ck"><div class="card" style="display:flex;flex-direction:column;gap:10px;align-items:flex-start">' +
      '<h1 style="color:var(--ok)">Checklist enviado</h1><div>' + esc(r.empilhadeira) + ' · ' + esc(fDH(new Date())) + (fotos ? ' · ' + fotos + ' foto(s)' : '') + '</div>' +
      (r.horimetroValido === 'Não' ? '<div class="alerta warn">A leitura do horímetro ficou marcada para revisão.</div>' : '') +
      (r.bloqueada ? '<div class="alerta bad"><b>Máquina bloqueada.</b> Chamado perigoso aberto. Não opere esta empilhadeira.</div>' : '') +
      (r.chamado && !r.bloqueada ? '<div class="alerta warn">Chamado ' + curto(r.chamado) + ' aberto para o problema informado.</div>' : '') +
      (r.preventiva ? '<div class="alerta info">A máquina passou do intervalo de preventiva: OS ' + curto(r.preventiva) + ' gerada.</div>' : '') +
      '<button class="btn pri" onclick="render()">Novo checklist</button></div></div>';
    window.scrollTo(0, 0);
  });
}

/* ================= HISTÓRICO DE CHECKLISTS ================= */
async function vHistorico() {
  const f = S.filtro.historico = Object.assign({ de: isoDia(new Date(Date.now() - 7 * 864e5)), ate: isoDia(new Date()) }, S.filtro.historico || {});
  const maqs = S.cache.maqs = S.cache.maqs || await call('cad.listar', { tabela: 'Empilhadeiras', idEmpresa: S.emp }).catch(() => []);
  const d = await call('checklist.listar', Object.assign({ idEmpresa: S.emp }, f));
  $('#conteudo').innerHTML = '<div class="titulo"><h1>Checklists · ' + esc(nomeFilial()) + '</h1><span class="muted">' + d.total + ' registro(s)' + (d.total > d.itens.length ? ', mostrando ' + d.itens.length : '') + '</span></div>' +
    '<div class="filtros"><label class="campo"><span>De</span><input type="date" id="h_de" value="' + esc(f.de) + '"></label><label class="campo"><span>Até</span><input type="date" id="h_ate" value="' + esc(f.ate) + '"></label>' +
    '<label class="campo"><span>Empilhadeira</span><select id="h_emp">' + opts(maqs.map(m => ({ v: m.idEmpilhadeira, t: m.codigo })), f.idEmpilhadeira, 'Todas') + '</select></label>' +
    '<label class="campo"><span>Mostrar</span><select id="h_tipo">' + opts([{ v: '', t: 'Todos' }, { v: 'p', t: 'Só com problema' }, { v: 'h', t: 'Horímetro a revisar' }], f.problema === 'Sim' ? 'p' : f.horimetro === 'Não' ? 'h' : '') + '</select></label>' +
    '<button class="btn pri" onclick="hFiltrar()">Filtrar</button></div>' +
    '<div class="tbl-box"><table class="t"><thead><tr><th>Data</th><th>Turno</th><th>Máquina</th><th>Operador</th><th>Bateria</th><th class="num">Horímetro</th><th>Problema</th><th>Resumo</th></tr></thead><tbody>' +
    (d.itens.length ? d.itens.map(c => '<tr class="clic" onclick="verChecklist(\'' + c.idChecklist + '\')"><td>' + esc(fDH(c.dataHora)) + '</td><td>' + esc(c.turno) + '</td><td><b>' + esc(c.empilhadeira) + '</b></td><td>' + esc(c.operador) +
      '</td><td>' + esc(c.bateria) + '</td><td class="num">' + fN(c.horimetro, 0) + (c.horimetroValido === 'Não' ? ' <span title="Leitura a revisar" style="color:var(--badbar)">⚠</span>' : '') + '</td><td>' +
      (c.problema === 'Sim' ? chip(c.gravidade || 'Sim', corGrav(c.gravidade)) : '<span class="muted">Não</span>') + '</td><td class="peq">' + esc(c.resumo) + '</td></tr>').join('') : vazio('Nenhum checklist no período.', 8)) +
    '</tbody></table></div>';
}
function hFiltrar() {
  const t = val('h_tipo');
  S.filtro.historico = { de: val('h_de'), ate: val('h_ate'), idEmpilhadeira: val('h_emp'), problema: t === 'p' ? 'Sim' : '', horimetro: t === 'h' ? 'Não' : '' };
  render();
}
async function verChecklist(id) {
  abrirModal('<div class="carregando"><div class="spin"></div>Carregando…</div>', true);
  try {
    const d = await call('checklist.detalhe', { idChecklist: id }), c = d.checklist;
    abrirModal(cabModal('Checklist ' + esc(c.empilhadeira) + ' · ' + esc(fDH(c.dataHora))) +
      '<div class="form"><div><span class="muted">Operador</span><br><b>' + esc(c.operador) + '</b></div><div><span class="muted">Turno</span><br><b>' + esc(c.turno || '—') + '</b></div>' +
      '<div><span class="muted">Bateria / carga</span><br><b>' + esc([c.bateria, c.cargaSaida].filter(Boolean).join(' · ') || '—') + '</b></div><div><span class="muted">Horímetro</span><br><b>' + fN(c.horimetro, 0) + ' h</b>' +
      (c.horimetroValido === 'Não' ? ' ' + chip('a revisar', 'amarelo') : '') + '</div></div>' +
      (c.relato ? '<div class="card">' + esc(c.relato) + '</div>' : '') +
      (d.itens.length ? '<div class="tbl-box"><table class="t"><thead><tr><th>Grupo</th><th>Item</th><th>Resultado</th><th>Observação</th></tr></thead><tbody>' +
        d.itens.map(i => '<tr><td>' + esc(i.grupo) + '</td><td>' + esc(i.item) + '</td><td>' + chip(i.resultado, i.resultado === 'NOK' ? 'vermelho' : 'verde') + '</td><td>' + esc(i.observacao) + '</td></tr>').join('') + '</tbody></table></div>' :
        '<div class="card peq">' + esc([c.inspecaoFuncional && 'Funcional: ' + c.inspecaoFuncional, c.descricaoFuncional, c.inspecaoVisual && 'Visual: ' + c.inspecaoVisual, c.descricaoVisual].filter(Boolean).join(' · ') || 'Registro importado do AppSheet sem itens detalhados.') + '</div>') +
      anexosHtml(d.anexos) +
      (d.chamados.length ? '<div class="acoes">' + d.chamados.map(h => '<button class="btn sm" onclick="verChamado(\'' + h.idChamado + '\')">Chamado ' + curto(h.idChamado) + ' · ' + esc(h.status) + '</button>').join('') + '</div>' : ''), true);
  } catch (e) { fecharModal(); toast(e.message, true); }
}
const anexosHtml = l => l && l.length ? '<div><b>Anexos</b><div class="acoes" style="margin-top:6px">' + l.map((a, i) => /^https?:/.test(a.arquivo) ?
  '<a class="btn sm" href="' + esc(a.arquivo) + '" target="_blank" rel="noopener">' + esc(a.tipo || 'Arquivo') + ' ' + (i + 1) + '</a>' : '<span class="chip cinza" title="' + esc(a.arquivo) + '">Foto AppSheet ' + (i + 1) + '</span>').join('') + '</div></div>' : '';

/* ================= CHAMADOS ================= */
async function vChamados() {
  const f = S.filtro.chamados = S.filtro.chamados || { todos: false };
  const l = await call('chamado.listar', { idEmpresa: S.emp, todos: f.todos });
  $('#conteudo').innerHTML = '<div class="titulo"><h1>Chamados · ' + esc(nomeFilial()) + '</h1><div class="acoes"><div class="chips">' +
    '<button class="' + (!f.todos ? 'on' : '') + '" onclick="S.filtro.chamados.todos=false;render()">Abertos</button><button class="' + (f.todos ? 'on' : '') + '" onclick="S.filtro.chamados.todos=true;render()">Todos</button></div>' +
    (tem(['Admin', 'Gestor', 'Líder', 'Técnico']) ? '<button class="btn pri" onclick="novoChamado()">Novo chamado</button>' : '') + '</div></div>' +
    '<div class="tbl-box"><table class="t"><thead><tr><th>Nº</th><th>Abertura</th><th>Máquina</th><th>Gravidade</th><th>Problema</th><th>Status</th><th>Prazo</th></tr></thead><tbody>' +
    (l.length ? l.map(c => '<tr class="clic" onclick="verChamado(\'' + c.idChamado + '\')"><td>' + curto(c.idChamado) + '</td><td>' + esc(fDH(c.dataAbertura)) + '</td><td><b>' + esc(c.empilhadeira) + '</b>' +
      (c.bloqueiaMaquina === 'Sim' ? ' ' + chip('bloqueia', 'vermelho') : '') + '</td><td>' + chip(c.gravidade || '—', corGrav(c.gravidade)) + '</td><td>' + esc(c.descricao) + '</td><td>' + chip(c.status, corSt(c.status)) +
      '</td><td>' + (c.atrasado ? '<b style="color:var(--badbar)">' + esc(fDH(c.prazo)) + '</b>' : esc(fDH(c.prazo))) + '</td></tr>').join('') : vazio(f.todos ? 'Nenhum chamado.' : 'Nenhum chamado aberto.', 7)) +
    '</tbody></table></div>';
}

async function maquinasFilial() {
  if (!S.cache.maqs) S.cache.maqs = await call('cad.listar', { tabela: 'Empilhadeiras', idEmpresa: S.emp });
  return S.cache.maqs.filter(m => m.status !== 'Inativa');
}

async function novoChamado(idMaq) {
  const maqs = await maquinasFilial().catch(e => { toast(e.message, true); return null; }); if (!maqs) return;
  abrirModal(cabModal('Novo chamado') + '<div class="form">' +
    '<label class="campo"><span>Empilhadeira</span><select id="nc_m">' + opts(maqs.map(m => ({ v: m.idEmpilhadeira, t: m.codigo })), idMaq || '', 'Selecione…') + '</select></label>' +
    '<label class="campo"><span>Gravidade</span><select id="nc_g">' + opts(S.boot.gravidades, 'Moderado') + '</select></label>' +
    '<label class="campo full"><span>Problema</span><textarea id="nc_d"></textarea></label>' +
    '<label class="campo"><span>Bloquear a máquina até resolver?</span><select id="nc_b">' + opts(['Não', 'Sim'], 'Não') + '</select></label></div>' +
    '<div class="acoes"><button class="btn pri" id="nc_s">Abrir chamado</button></div>');
  $('#nc_g').onchange = () => { if (val('nc_g') === 'Perigoso') $('#nc_b').value = 'Sim'; };
  $('#nc_s').onclick = () => acao($('#nc_s'), async () => {
    const c = await call('chamado.salvar', { idEmpresa: S.emp, idEmpilhadeira: val('nc_m'), gravidade: val('nc_g'), descricao: val('nc_d'), bloqueiaMaquina: val('nc_b') });
    S.cache.maqs = null; fecharModal(); toast('Chamado ' + curto(c.idChamado) + ' aberto.'); render();
  });
}

async function verChamado(id) {
  abrirModal('<div class="carregando"><div class="spin"></div>Carregando…</div>', true);
  try {
    const d = await call('chamado.detalhe', { idChamado: id }), c = d.chamado;
    const aberto = ['Encerrado', 'Cancelado', 'Migrado'].indexOf(c.status) < 0;
    const pode = tem(['Admin', 'Gestor', 'Técnico', 'Líder']);
    const gest = tem(['Admin', 'Gestor']);
    abrirModal(cabModal('Chamado ' + curto(c.idChamado) + ' · ' + esc(c.empilhadeira)) +
      '<div class="acoes">' + chip(c.gravidade || '—', corGrav(c.gravidade)) + chip(c.status, corSt(c.status)) + (c.bloqueiaMaquina === 'Sim' ? chip('bloqueia a máquina', 'vermelho') : '') +
      '<span class="muted">Aberto em ' + esc(fDH(c.dataAbertura)) + (c.origem ? ' · ' + esc(c.origem) : '') + ' · prazo ' + esc(fDH(c.prazo)) + '</span></div>' +
      '<div class="card">' + esc(c.descricao) + '</div>' +
      (c.idChecklist ? '<button class="link" onclick="verChecklist(\'' + c.idChecklist + '\')">Ver checklist de origem</button>' : '') +
      (aberto && pode ? '<div class="form">' +
        '<label class="campo"><span>Status</span><select id="vc_st">' + opts(S.boot.stChamado.filter(s => gest || ['Encerrado', 'Cancelado'].indexOf(s) < 0), c.status) + '</select></label>' +
        '<label class="campo"><span>Gravidade</span><select id="vc_g">' + opts(S.boot.gravidades, c.gravidade) + '</select></label>' +
        '<label class="campo"><span>Técnico / fornecedor</span><select id="vc_f">' + opts(d.fornecedores.map(f => ({ v: f.idFornecedor, t: f.nome })), c.idFornecedor, '—') + '</select></label>' +
        '<label class="campo full"><span>Solução / andamento</span><textarea id="vc_s">' + esc(c.solucao) + '</textarea></label></div>' :
        (c.solucao ? '<div><b>Solução</b><div class="card">' + esc(c.solucao) + '</div></div>' : '')) +
      (d.os.length ? '<div class="acoes"><b>OS:</b>' + d.os.map(o => '<button class="btn sm" onclick="verOS(\'' + o.idOS + '\')">' + curto(o.idOS) + ' · ' + esc(o.status) + '</button>').join('') + '</div>' : '') +
      (d.solicitacoes.length ? '<div class="acoes"><b>Peças:</b>' + d.solicitacoes.map(s => chip(s.descricao + ' · ' + s.status, corSt(s.status))).join(' ') + '</div>' : '') +
      anexosHtml(d.anexos) +
      (aberto && pode ? '<div class="acoes">' +
        '<button class="btn pri" id="vc_salvar">Salvar</button>' +
        (tem(['Admin', 'Gestor', 'Técnico']) && !d.os.length ? '<button class="btn" onclick="novaOS(\'' + c.idEmpilhadeira + '\',\'Corretiva\',\'' + c.idChamado + '\')">Abrir OS</button>' : '') +
        (tem(['Admin', 'Gestor', 'Técnico']) ? '<button class="btn" onclick="novaSolic(\'' + c.idChamado + '\')">Solicitar peça</button>' : '') +
        '<label class="btn">📷 Foto<input type="file" accept="image/*" capture="environment" hidden onchange="fotoEntidade(this,\'Chamados\',\'' + c.idChamado + '\',verChamado)"></label>' +
        (gest ? '<button class="btn ok" onclick="encerrarChamado(\'' + c.idChamado + '\')">Encerrar e liberar</button>' : '') + '</div>' : ''), true);
    const b = $('#vc_salvar');
    if (b) b.onclick = () => acao(b, async () => {
      await call('chamado.salvar', { idChamado: c.idChamado, status: val('vc_st'), gravidade: val('vc_g'), idFornecedor: val('vc_f'), solucao: val('vc_s') });
      toast('Chamado atualizado.'); fecharModal(); render();
    });
  } catch (e) { fecharModal(); toast(e.message, true); }
}
async function encerrarChamado(id) {
  if (!confirm('Encerrar o chamado? Se não houver outro chamado que bloqueie, a máquina volta a operar.')) return;
  try { await call('chamado.salvar', { idChamado: id, status: 'Encerrado', solucao: val('vc_s') }); S.cache.maqs = null; fecharModal(); toast('Chamado encerrado.'); render(); }
  catch (e) { toast(e.message, true); }
}
async function fotoEntidade(inp, entidade, id, depois) {
  const f = inp.files && inp.files[0]; if (!f) return;
  try { toast('Enviando foto…'); await enviarFotos([await reduzirImagem(f)], entidade, id); toast('Foto anexada.'); if (depois) depois(id); }
  catch (e) { toast(e.message, true); }
}

/* ================= MANUTENÇÃO / OS ================= */
async function vManutencao() {
  const f = S.filtro.manutencao = S.filtro.manutencao || { todas: false };
  const m = await call('manutencao', { idEmpresa: S.emp, todas: f.todas });
  const p = m, l = m.os;
  S.cache.frota = p.frota;
  const ordem = { 'Vencida': 0, 'Programar já': 1, 'Verificar horímetro': 2, 'Sem base': 3, 'Sem leitura': 4, 'Em dia': 5 };
  const fr = p.frota.slice().sort((a, b) => (ordem[a.prev.situacao] - ordem[b.prev.situacao]) || ((b.prev.desde || 0) - (a.prev.desde || 0)));
  const os = tem(['Admin', 'Gestor', 'Técnico']);
  $('#conteudo').innerHTML = '<div class="titulo"><h1>Manutenção · ' + esc(nomeFilial()) + '</h1>' + (os ? '<div class="acoes"><button class="btn" onclick="novaOS(null,\'Corretiva\')">Nova OS corretiva</button><button class="btn pri" onclick="novaOS(null,\'Preventiva\')">Nova OS preventiva</button></div>' : '') + '</div>' +
    '<section style="display:flex;flex-direction:column;gap:8px"><h2>Plano de preventiva · a cada ' + fN(p.params.intervalo, 0) + ' h</h2><div class="tbl-box"><table class="t"><thead><tr><th>Máquina</th><th>Última preventiva</th><th class="num">Horímetro nela</th><th class="num">Horímetro atual</th><th class="num">Desde a última</th><th class="num">Média h/dia</th><th>Próxima</th><th>Situação</th></tr></thead><tbody>' +
    (fr.length ? fr.map(m => '<tr class="clic" onclick="menuMaquina(\'' + m.idEmpilhadeira + '\')"><th scope="row">' + esc(m.codigo) + '</th><td>' + (esc(fData(m.dataUltPreventiva)) || '—') +
      '</td><td class="num">' + fN(m.prev.base, 0) + '</td><td class="num">' + fN(m.prev.atual, 0) + '</td><td class="num"><b>' + (m.prev.desde !== null ? fN(m.prev.desde, 0) + ' h' : '—') + '</b></td><td class="num">' + fN(m.media) +
      '</td><td>' + (m.osPreventiva ? 'OS ' + curto(m.osPreventiva) + ' aberta' : m.prev.previsaoDias ? '≈ ' + m.prev.previsaoDias + ' dia(s)' : m.prev.situacao === 'Vencida' ? 'agora' : '—') + '</td><td>' + chip(m.prev.situacao, m.prev.cor) + '</td></tr>').join('') : vazio('Sem máquinas.', 8)) +
    '</tbody></table></div></section>' +
    '<section style="display:flex;flex-direction:column;gap:8px"><div class="titulo"><h2>Ordens de serviço</h2><div class="chips"><button class="' + (!f.todas ? 'on' : '') + '" onclick="S.filtro.manutencao.todas=false;render()">Abertas</button>' +
    '<button class="' + (f.todas ? 'on' : '') + '" onclick="S.filtro.manutencao.todas=true;render()">Todas</button></div></div><div class="tbl-box"><table class="t"><thead><tr><th>OS</th><th>Abertura</th><th>Tipo</th><th>Máquina</th><th class="num">Horímetro</th><th>Serviço</th><th>Responsável</th><th class="num">Custo</th><th>Status</th></tr></thead><tbody>' +
    (l.length ? l.map(o => '<tr class="clic" onclick="verOS(\'' + o.idOS + '\')"><td>' + curto(o.idOS) + '</td><td>' + esc(fData(o.dataAbertura)) + '</td><td>' + esc(o.tipo) + '</td><td><b>' + esc(o.empilhadeira) + '</b></td><td class="num">' + fN(o.horimetro, 0) +
      '</td><td>' + esc(o.servico) + '</td><td>' + esc(o.responsavel) + '</td><td class="num">' + fR(o.custoTotal) + '</td><td>' + chip(o.status, corSt(o.status)) + '</td></tr>').join('') : vazio(f.todas ? 'Nenhuma OS.' : 'Nenhuma OS aberta.', 9)) +
    '</tbody></table></div></section>';
}

async function novaOS(idMaq, tipo, idChamado) {
  const maqs = await maquinasFilial().catch(e => { toast(e.message, true); return null; }); if (!maqs) return;
  abrirModal(cabModal('Nova OS ' + esc(tipo.toLowerCase())) + '<div class="form">' +
    '<label class="campo"><span>Empilhadeira</span><select id="no_m">' + opts(maqs.map(m => ({ v: m.idEmpilhadeira, t: m.codigo })), idMaq || '', 'Selecione…') + '</select></label>' +
    '<label class="campo"><span>Tipo</span><select id="no_t">' + opts(['Preventiva', 'Corretiva'], tipo) + '</select></label>' +
    '<label class="campo"><span>Horímetro</span><input id="no_h" inputmode="decimal"></label>' +
    '<label class="campo"><span>Responsável / técnico</span><input id="no_r"></label>' +
    '<label class="campo full"><span>Serviço previsto</span><textarea id="no_s">' + (tipo === 'Preventiva' ? 'Preventiva' : '') + '</textarea></label></div>' +
    '<div class="acoes"><button class="btn pri" id="no_b">Abrir OS</button></div>');
  const sel = $('#no_m');
  const preH = () => { const m = maqs.find(x => x.idEmpilhadeira === sel.value); if (m && m.horimetroAtual) $('#no_h').value = m.horimetroAtual; };
  sel.onchange = preH; preH();
  $('#no_b').onclick = () => acao($('#no_b'), async () => {
    const o = await call('os.salvar', { idEmpresa: S.emp, idEmpilhadeira: val('no_m'), tipo: val('no_t'), horimetro: val('no_h'), responsavel: val('no_r'), servico: val('no_s'), idChamado: idChamado || '' });
    toast('OS ' + curto(o.idOS) + ' aberta.'); verOS(o.idOS); if (S.view !== 'painel') render();
  });
}

async function verOS(id) {
  abrirModal('<div class="carregando"><div class="spin"></div>Carregando…</div>', true);
  try {
    const d = await call('os.detalhe', { idOS: id }), o = d.os;
    S.cache.os = d;
    const aberta = ['Concluída', 'Cancelada'].indexOf(o.status) < 0, pode = aberta && tem(['Admin', 'Gestor', 'Técnico']);
    const servs = d.itens.filter(i => i.tipoItem === 'Serviço'), pecas = d.itens.filter(i => i.tipoItem === 'Peça');
    const totalPecas = pecas.reduce((s, i) => s + (Number(i.quantidade) || 0) * (Number(i.valorUnit) || 0), 0);
    abrirModal(cabModal('OS ' + curto(o.idOS) + ' · ' + esc(o.tipo) + ' · ' + esc(o.empilhadeira)) +
      '<div class="acoes">' + chip(o.status, corSt(o.status)) + '<span class="muted">Aberta em ' + esc(fDH(o.dataAbertura)) + (o.dataConclusao ? ' · concluída em ' + esc(fDH(o.dataConclusao)) : '') + '</span>' +
      (o.idChamado ? '<button class="link" onclick="verChamado(\'' + o.idChamado + '\')">Chamado ' + curto(o.idChamado) + '</button>' : '') + '</div>' +
      '<div class="form">' +
      campoOS('Status', pode ? '<select id="os_st">' + opts(S.boot.stOS.filter(s => s !== 'Concluída'), o.status) + '</select>' : esc(o.status)) +
      campoOS('Responsável / técnico', pode ? '<input id="os_r" value="' + esc(o.responsavel) + '">' : esc(o.responsavel)) +
      campoOS('Horímetro', pode ? '<input id="os_h" inputmode="decimal" value="' + esc(o.horimetro) + '">' : fN(o.horimetro, 0)) +
      campoOS('Horas de serviço', pode ? '<input id="os_hs" inputmode="decimal" value="' + esc(o.horasServico) + '">' : fN(o.horasServico)) +
      campoOS('Custo do serviço (R$)', pode ? '<input id="os_c" inputmode="decimal" value="' + esc(o.custoServico) + '">' : fR(o.custoServico)) +
      '<label class="campo full"><span>Serviço executado</span>' + (pode ? '<textarea id="os_s">' + esc(o.servico) + '</textarea>' : '<div class="card">' + esc(o.servico) + '</div>') + '</label></div>' +
      '<div><b>Roteiro / serviços</b>' + (servs.length ? '<div class="itens" style="margin-top:6px">' + servs.map(i => '<div class="it"><label class="row" style="cursor:' + (pode ? 'pointer' : 'default') + '"><input type="checkbox" style="width:22px;min-height:22px" ' +
        (i.executado === 'Sim' ? 'checked ' : '') + (pode ? 'onchange="osMarcar(\'' + o.idOS + '\',\'' + i.idOSItem + '\',this.checked)"' : 'disabled') + '><span class="nm">' + esc(i.descricao) + '</span></label></div>').join('') + '</div>' : '<div class="muted">Sem itens.</div>') +
      (pode ? '<div class="acoes" style="margin-top:6px"><input id="os_ns" placeholder="Outro serviço executado" style="flex:1"><button class="btn sm" onclick="osServico(\'' + o.idOS + '\')">Adicionar</button></div>' : '') + '</div>' +
      '<div><b>Peças aplicadas</b><div class="tbl-box" style="margin-top:6px"><table class="t"><thead><tr><th>Peça</th><th class="num">Qtd</th><th class="num">Valor unit.</th><th class="num">Total</th>' + (pode ? '<th></th>' : '') + '</tr></thead><tbody>' +
      (pecas.length ? pecas.map(i => '<tr><td>' + esc(i.descricao) + '</td><td class="num">' + fN(i.quantidade) + '</td><td class="num">' + fR(i.valorUnit) + '</td><td class="num">' + fR((Number(i.quantidade) || 0) * (Number(i.valorUnit) || 0)) + '</td>' +
        (pode ? '<td><button class="link" onclick="osRemover(\'' + o.idOS + '\',\'' + i.idOSItem + '\')">remover</button></td>' : '') + '</tr>').join('') : vazio('Nenhuma peça.', pode ? 5 : 4)) +
      '</tbody></table></div>' +
      (pode ? '<div class="acoes" style="margin-top:6px"><select id="os_p" style="flex:2;min-width:180px">' + opts(d.pecas.map(p => ({ v: p.idPeca, t: p.descricao + ' (saldo ' + fN(p.saldo) + ')' })), '', 'Escolha a peça…') + '</select>' +
        '<input id="os_pq" inputmode="decimal" placeholder="Qtd" style="flex:0 1 80px"><input id="os_pv" inputmode="decimal" placeholder="Valor unit." style="flex:0 1 120px"><button class="btn sm" onclick="osPeca(\'' + o.idOS + '\')">Adicionar peça</button></div>' +
        '<div class="muted peq">As peças saem do estoque quando a OS é concluída.</div>' : '') +
      '<div class="lin" style="margin-top:8px"><span class="muted">Total: serviço ' + fR(o.custoServico || 0) + ' + peças ' + fR(totalPecas) + '</span><b>' + fR((Number(o.custoServico) || 0) + totalPecas) + '</b></div></div>' +
      anexosHtml(d.anexos) +
      (pode ? '<div class="acoes"><button class="btn" id="os_salvar">Salvar</button>' +
        '<label class="btn">📷 Foto<input type="file" accept="image/*" capture="environment" hidden onchange="fotoEntidade(this,\'OrdensServico\',\'' + o.idOS + '\',verOS)"></label>' +
        '<button class="btn ok" id="os_concluir">Concluir OS</button></div>' : ''), true);
    if (pode) {
      const dados = () => ({ idOS: o.idOS, status: val('os_st'), responsavel: val('os_r'), horimetro: val('os_h'), horasServico: val('os_hs'), custoServico: val('os_c'), servico: val('os_s') });
      $('#os_salvar').onclick = () => acao($('#os_salvar'), async () => { await call('os.salvar', dados()); toast('OS salva.'); verOS(o.idOS); });
      $('#os_concluir').onclick = () => acao($('#os_concluir'), async () => {
        await call('os.salvar', dados());
        let r = await call('os.concluir', dados());
        if (r.precisaConfirmar) { if (!confirm(r.msg)) return; r = await call('os.concluir', Object.assign(dados(), { ignorarPendentes: true })); }
        toast('OS concluída.' + (o.tipo === 'Preventiva' ? ' Preventiva registrada na máquina.' : '')); S.cache.maqs = null; fecharModal(); render();
      });
    }
  } catch (e) { fecharModal(); toast(e.message, true); }
}
const campoOS = (r, html) => '<label class="campo"><span>' + r + '</span>' + html + '</label>';
async function osMarcar(idOS, idItem, v) { try { await call('os.item', { idOS: idOS, idOSItem: idItem, executado: v }); } catch (e) { toast(e.message, true); } }
async function osServico(idOS) { try { await call('os.item', { idOS: idOS, descricao: val('os_ns') }); verOS(idOS); } catch (e) { toast(e.message, true); } }
async function osPeca(idOS) { try { await call('os.item', { idOS: idOS, idPeca: val('os_p'), quantidade: val('os_pq') || 1, valorUnit: val('os_pv') }); verOS(idOS); } catch (e) { toast(e.message, true); } }
async function osRemover(idOS, idItem) { try { await call('os.item', { idOS: idOS, idOSItem: idItem, remover: true }); verOS(idOS); } catch (e) { toast(e.message, true); } }

/* ================= PEÇAS ================= */
async function vPecas() {
  const [pecas, sol] = await Promise.all([call('peca.listar', { idEmpresa: S.emp }), call('solic.listar', { idEmpresa: S.emp })]);
  S.cache.pecas = pecas; S.cache.solic = sol;
  const cols = S.boot.stSolic.filter(s => s !== 'Cancelada');
  $('#conteudo').innerHTML = '<div class="titulo"><h1>Peças · ' + esc(nomeFilial()) + '</h1><div class="acoes"><button class="btn" onclick="formCad(\'Pecas\')">Nova peça</button><button class="btn pri" onclick="novaSolic()">Solicitar peça</button></div></div>' +
    '<section style="display:flex;flex-direction:column;gap:8px"><h2>Solicitações</h2><div class="kanban">' + cols.map(st => {
      const l = sol.filter(s => s.status === st && (st !== 'Instalada' || (Date.now() - new Date(s.dataInstalacao || s.data)) < 30 * 864e5));
      return '<div class="col"><b style="padding:2px 4px">' + esc(st) + ' · ' + l.length + '</b>' + (l.length ? l.map(s => '<div class="item" onclick="verSolic(\'' + s.idSolicitacao + '\')"><b>' + esc(s.descricao) + '</b> · ' + fN(s.quantidade) +
        '<div class="muted peq">' + esc(fData(s.data)) + (s.previsao ? ' · chega ' + esc(fData(s.previsao)) : '') + (s.valor ? ' · ' + fR(s.valor) : '') + '</div></div>').join('') : '<div class="muted peq" style="padding:4px">—</div>') + '</div>';
    }).join('') + '</div></section>' +
    '<section style="display:flex;flex-direction:column;gap:8px"><h2>Estoque</h2><div class="tbl-box"><table class="t"><thead><tr><th>Peça</th><th>Código fabricante</th><th class="num">Saldo</th><th class="num">Mínimo</th><th>Situação</th><th></th></tr></thead><tbody>' +
    (pecas.length ? pecas.map(p => '<tr><td><b>' + esc(p.descricao) + '</b></td><td>' + esc(p.codigoFabricante) + '</td><td class="num">' + fN(p.saldo) + ' ' + esc(p.unidade) + '</td><td class="num">' + fN(p.estoqueMinimo) + '</td><td>' +
      (p.ativo === 'Não' ? chip('Inativa', 'cinza') : p.abaixo ? chip('Abaixo do mínimo', 'vermelho') : chip('OK', 'verde')) + '</td><td><button class="btn sm" onclick="movPeca(\'' + p.idPeca + '\')">Movimentar</button></td></tr>').join('') :
      vazio('Nenhuma peça cadastrada. Use “Nova peça”.', 6)) + '</tbody></table></div></section>';
}
function movPeca(id) {
  const p = S.cache.pecas.find(x => x.idPeca === id);
  abrirModal(cabModal('Movimentar · ' + esc(p.descricao)) + '<div class="muted">Saldo atual: ' + fN(p.saldo) + ' ' + esc(p.unidade) + '</div><div class="form">' +
    '<label class="campo"><span>Tipo</span><select id="mp_t">' + opts([{ v: 'Entrada', t: 'Entrada' }, { v: 'Saída', t: 'Saída' }, { v: 'Ajuste', t: 'Ajuste (define o saldo)' }], 'Entrada') + '</select></label>' +
    '<label class="campo"><span>Quantidade</span><input id="mp_q" inputmode="decimal"></label><label class="campo"><span>Valor unitário</span><input id="mp_v" inputmode="decimal"></label>' +
    '<label class="campo"><span>Nota fiscal</span><input id="mp_n"></label></div><div class="acoes"><button class="btn pri" id="mp_b">Salvar</button></div>');
  $('#mp_b').onclick = () => acao($('#mp_b'), async () => {
    const s = await call('peca.mov', { idEmpresa: S.emp, idPeca: id, tipo: val('mp_t'), quantidade: val('mp_q'), valorUnit: val('mp_v'), notaFiscal: val('mp_n') });
    fecharModal(); toast('Saldo atualizado: ' + fN(s)); render();
  });
}
async function novaSolic(idChamado) {
  const pecas = S.cache.pecas || await call('peca.listar', { idEmpresa: S.emp }).catch(() => []);
  abrirModal(cabModal('Solicitar peça') + '<div class="form">' +
    '<label class="campo full"><span>Peça cadastrada</span><select id="ns_p">' + opts(pecas.filter(p => p.ativo !== 'Não').map(p => ({ v: p.idPeca, t: p.descricao })), '', 'Outra (descrever abaixo)') + '</select></label>' +
    '<label class="campo full"><span>Descrição (se não estiver cadastrada)</span><input id="ns_d"></label>' +
    '<label class="campo"><span>Quantidade</span><input id="ns_q" inputmode="decimal" value="1"></label><label class="campo"><span>Previsão de chegada</span><input id="ns_pr" type="date"></label></div>' +
    '<div class="acoes"><button class="btn pri" id="ns_b">Solicitar</button></div>');
  $('#ns_b').onclick = () => acao($('#ns_b'), async () => {
    await call('solic.salvar', { idEmpresa: S.emp, idPeca: val('ns_p'), descricao: val('ns_d'), quantidade: val('ns_q'), previsao: val('ns_pr'), idChamado: idChamado || '' });
    fecharModal(); toast('Solicitação registrada.'); if (S.view === 'pecas' || S.view === 'chamados') render();
  });
}
async function verSolic(id) {
  const s = S.cache.solic.find(x => x.idSolicitacao === id);
  const forn = await call('cad.listar', { tabela: 'Fornecedores', idEmpresa: S.emp }).catch(() => []);
  abrirModal(cabModal(esc(s.descricao)) + '<div class="muted">Solicitada em ' + esc(fData(s.data)) + ' · ' + fN(s.quantidade) + ' un' + (s.idChamado ? ' · chamado ' + curto(s.idChamado) : '') + '</div><div class="form">' +
    '<label class="campo"><span>Status</span><select id="vs_st">' + opts(S.boot.stSolic, s.status) + '</select></label>' +
    '<label class="campo"><span>Fornecedor</span><select id="vs_f">' + opts(forn.map(f => ({ v: f.idFornecedor, t: f.nome })), s.idFornecedor, '—') + '</select></label>' +
    '<label class="campo"><span>Valor total (R$)</span><input id="vs_v" inputmode="decimal" value="' + esc(s.valor) + '"></label>' +
    '<label class="campo"><span>Nota fiscal</span><input id="vs_n" value="' + esc(s.notaFiscal) + '"></label>' +
    '<label class="campo"><span>Previsão de chegada</span><input id="vs_p" type="date" value="' + (s.previsao ? isoDia(new Date(s.previsao)) : '') + '"></label></div>' +
    '<div class="muted peq">Ao marcar “Recebida”, a quantidade entra no estoque da peça.</div><div class="acoes"><button class="btn pri" id="vs_b">Salvar</button></div>');
  $('#vs_b').onclick = () => acao($('#vs_b'), async () => {
    await call('solic.salvar', { idEmpresa: S.emp, idSolicitacao: id, status: val('vs_st'), idFornecedor: val('vs_f'), valor: val('vs_v'), notaFiscal: val('vs_n'), previsao: val('vs_p') });
    fecharModal(); toast('Solicitação atualizada.'); render();
  });
}

/* ================= BATERIAS ================= */
async function vBaterias() {
  const d = await call('bateria.listar', { idEmpresa: S.emp });
  S.cache.bats = d.baterias;
  const manut = tem(['Admin', 'Gestor', 'Técnico', 'Líder']);
  const k = s => d.baterias.filter(b => b.situacao === s).length;
  $('#conteudo').innerHTML = '<div class="titulo"><h1>Baterias · ' + esc(nomeFilial()) + '</h1>' + (tem(['Admin', 'Gestor']) ? '<button class="btn" onclick="formCad(\'Baterias\')">Nova bateria</button>' : '') + '</div>' +
    '<div class="kpis">' + kpi('Baterias', d.baterias.length, '') + kpi('Planejar troca', k('Planejar troca'), '', k('Planejar troca') ? 'var(--badbar)' : '') + kpi('Acompanhar', k('Acompanhar'), '', k('Acompanhar') ? 'var(--warnbar)' : '') +
    kpi('Vida útil', fN(d.params.ciclos, 0) + ' ciclos', 'ou ' + d.params.anos + ' anos (Parâmetros)') + '</div>' +
    '<div class="tbl-box"><table class="t" style="min-width:900px"><thead><tr><th>Bateria</th><th>Marca / tecnologia</th><th>Fabricação</th><th style="width:22%">Ciclos / vida útil</th><th class="num">Usos no ano</th><th>Último uso</th><th>Última manutenção</th><th>Situação</th>' + (manut ? '<th></th>' : '') + '</tr></thead><tbody>' +
    (d.baterias.length ? d.baterias.map(b => '<tr><th scope="row">' + esc(b.codigo) + '</th><td>' + esc([b.marca, b.tecnologia].filter(Boolean).join(' · ')) + '</td><td>' + esc(b.fabricacao) + (b.idade !== null ? ' <span class="muted">(' + b.idade + ' anos)</span>' : '') +
      '</td><td><div style="display:flex;gap:8px;align-items:center"><div style="flex:1">' + barra(b.pctCiclos, b.cor) + '</div><span>' + fN(b.ciclos, 0) + '</span></div></td><td class="num">' + fN(b.usosAno, 0) + '</td><td>' + esc(fData(b.ultimoUso)) + (b.ultimaEmp ? ' · ' + esc(b.ultimaEmp) : '') +
      '</td><td>' + (b.ultimaManut ? esc(fData(b.ultimaManut.data)) + ' · ' + esc(b.ultimaManut.tipo) : '<span class="muted">—</span>') + '</td><td>' + chip(b.situacao, b.cor) + '</td>' +
      (manut ? '<td><button class="btn sm" onclick="manutBateria(\'' + b.idBateria + '\')">Registrar</button></td>' : '') + '</tr>').join('') : vazio('Nenhuma bateria cadastrada.', 9)) + '</tbody></table></div>' +
    '<div class="muted peq">Ciclos = usos registrados nos checklists (cada checklist conta um ciclo), somados aos ciclos de antes do sistema.</div>';
}
function manutBateria(id) {
  const b = S.cache.bats.find(x => x.idBateria === id);
  abrirModal(cabModal('Manutenção · ' + esc(b.codigo)) + '<div class="form">' +
    '<label class="campo"><span>Tipo</span><select id="mb_t">' + opts(['Nível de água', 'Limpeza', 'Equalização', 'Densidade', 'Reparo', 'Outro']) + '</select></label>' +
    '<label class="campo"><span>Data</span><input id="mb_d" type="date" value="' + isoDia(new Date()) + '"></label>' +
    '<label class="campo full"><span>Observação</span><textarea id="mb_o"></textarea></label></div><div class="acoes"><button class="btn pri" id="mb_b">Registrar</button></div>');
  $('#mb_b').onclick = () => acao($('#mb_b'), async () => {
    await call('bateria.manut', { idEmpresa: S.emp, idBateria: id, tipo: val('mb_t'), data: val('mb_d'), observacao: val('mb_o') });
    fecharModal(); toast('Manutenção registrada.'); render();
  });
}

/* ================= CADASTROS ================= */
async function vCadastros() {
  const tabs = S.boot.cad;
  const atual = S.filtro.cad && tabs.find(t => t.tabela === S.filtro.cad) ? S.filtro.cad : tabs[0].tabela;
  S.filtro.cad = atual;
  const cfg = tabs.find(t => t.tabela === atual);
  const l = await call('cad.listar', { tabela: atual, idEmpresa: S.emp });
  S.cache.cad = { tabela: atual, lista: l };
  if (atual === 'Empilhadeiras') S.cache.maqs = l;
  const campos = cfg.campos.filter(c => !(atual === 'Empilhadeiras' && c.k === 'dataUltPreventiva'));
  const temQR = ['Empilhadeiras', 'Baterias', 'Operadores'].indexOf(atual) >= 0;
  $('#conteudo').innerHTML = '<div class="titulo"><h1>Cadastros</h1><div class="acoes">' + (temQR ? '<button class="btn" onclick="etiquetasQR()">' + iconeQR() + 'Imprimir etiquetas QR</button>' : '') +
    '<button class="btn pri" onclick="formCad(\'' + atual + '\')">Novo</button></div></div>' +
    '<div class="chips">' + tabs.map(t => '<button class="' + (t.tabela === atual ? 'on' : '') + '" onclick="S.filtro.cad=\'' + t.tabela + '\';render()">' + esc(t.titulo) + '</button>').join('') + '</div>' +
    '<div class="muted">' + (atual === 'Empresas' || (atual === 'Usuarios' && S.boot.usuario.perfil === 'Admin') ? 'Todas as filiais' : esc(nomeFilial())) + ' · ' + l.length + ' registro(s)</div>' +
    '<div class="tbl-box"><table class="t"><thead><tr>' + campos.map(c => '<th>' + esc(c.r) + '</th>').join('') + (cfg.campos.length && atual !== 'Empresas' ? '<th>Filial</th>' : '') + '</tr></thead><tbody>' +
    (l.length ? l.map(r => '<tr class="clic" onclick="formCad(\'' + atual + '\',\'' + esc(r[cfg.id]) + '\')">' + campos.map(c => '<td' + (c.k === 'email' ? ' class="min"' : '') + '>' + esc(c.t === 'data' ? fData(r[c.k]) : c.t === 'numero' && c.k !== 'ano' && c.k !== 'idEmpresa' && c.k !== 'ordem' ? fN(r[c.k]) : r[c.k]) + '</td>').join('') +
      (atual !== 'Empresas' ? '<td>' + (r.idEmpresa === 'TODAS' ? chip('Todas', 'azul') : '<span class="muted">' + esc(siglaDe(r.idEmpresa)) + '</span>') + '</td>' : '') + '</tr>').join('') : vazio('Nenhum registro.', campos.length + 1)) +
    '</tbody></table></div>';
}
/** Abre uma página de etiquetas com QR (crachá, máquina ou bateria) pronta para imprimir. */
function etiquetasQR() {
  const c = S.cache.cad; if (!c) return;
  if (!window.qrcode) {
    carregarLib('qrcode', ['lib/qrcode.js', 'qrcode.js', 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js'])
      .then(ok => ok ? etiquetasQR() : toast('Gerador de QR indisponível. Verifique a internet.', true));
    return;
  }
  const cfg = { Empilhadeiras: { p: 'EMP', id: 'idEmpilhadeira', t: r => r.codigo, s: r => [r.marca, r.modelo].filter(Boolean).join(' '), ok: r => r.status !== 'Inativa' },
    Baterias: { p: 'BAT', id: 'idBateria', t: r => r.codigo, s: r => [r.marca, r.serie].filter(Boolean).join(' · '), ok: r => r.status !== 'Baixada' },
    Operadores: { p: 'OPE', id: 'idOperador', t: r => r.nome, s: r => r.matricula ? 'Matrícula ' + r.matricula : '', ok: r => r.status !== 'Inativo' } }[c.tabela];
  const itens = c.lista.filter(cfg.ok);
  if (!itens.length) return toast('Nenhum registro ativo para imprimir.', true);
  const svg = txt => { const q = qrcode(0, 'M'); q.addData(txt); q.make(); return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); };
  const filial = nomeFilial();
  const html = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Etiquetas QR · ' + esc(c.tabela) + '</title><style>' +
    'body{font-family:Arial,sans-serif;margin:10mm;color:#000}.g{display:grid;grid-template-columns:repeat(auto-fill,62mm);gap:6mm}' +
    '.e{border:1px dashed #999;border-radius:3mm;padding:4mm;display:flex;flex-direction:column;align-items:center;gap:2mm;break-inside:avoid;text-align:center}' +
    '.e svg{width:42mm;height:42mm}.t{font-size:15pt;font-weight:bold}.s{font-size:9pt}.f{font-size:8pt;color:#444}' +
    '.bar{display:flex;gap:10px;margin-bottom:8mm}.bar button{font-size:14px;padding:8px 14px}@media print{.bar{display:none}body{margin:6mm}}</style></head><body>' +
    '<div class="bar"><button onclick="print()">Imprimir</button><span>' + itens.length + ' etiqueta(s) · ' + esc(filial) + '</span></div><div class="g">' +
    itens.map(r => '<div class="e">' + svg(cfg.p + ':' + r[cfg.id]) + '<div class="t">' + esc(cfg.t(r)) + '</div><div class="s">' + esc(cfg.s(r)) + '</div><div class="f">' + esc(filial) + '</div></div>').join('') +
    '</div></body></html>';
  const w = window.open('', '_blank');
  if (!w) return toast('O navegador bloqueou a nova janela. Permita pop-ups para este site.', true);
  w.document.open(); w.document.write(html); w.document.close();
}
const siglaDe = id => (S.boot.empresas.find(e => e.idEmpresa === String(id)) || {}).sigla || id;

async function formCad(tabela, id) {
  const cfg = S.boot.cad.find(t => t.tabela === tabela);
  if (!cfg) return toast('Sem acesso a este cadastro.', true);
  let r = {};
  if (id) {
    if (!S.cache.cad || S.cache.cad.tabela !== tabela) S.cache.cad = { tabela: tabela, lista: await call('cad.listar', { tabela: tabela, idEmpresa: S.emp }) };
    r = S.cache.cad.lista.find(x => String(x[cfg.id]) === String(id)) || {};
  }
  const admin = S.boot.usuario.perfil === 'Admin';
  const todas = ['Servicos', 'ItensChecklist', 'Fornecedores'].indexOf(tabela) >= 0 && admin;
  const filialUsuario = tabela === 'Usuarios' && admin;
  const campoHtml = c => {
    const v = r[c.k], idc = 'cf_' + c.k;
    let inp;
    if (c.o) inp = '<select id="' + idc + '">' + opts(c.o, v === undefined || v === null ? (c.k === 'ativo' ? 'Sim' : '') : v, c.req ? 'Selecione…' : '—') + '</select>';
    else if (c.t === 'data') inp = '<input id="' + idc + '" type="date" value="' + (v ? isoDia(new Date(v)) : '') + '">';
    else inp = '<input id="' + idc + '" ' + (c.t === 'numero' ? 'inputmode="decimal" ' : '') + (c.k === 'email' ? 'type="email" autocapitalize="off" ' : '') + 'value="' + esc(v) + '"' + (id && tabela === 'Empresas' && c.k === 'idEmpresa' ? ' disabled' : '') + '>';
    return '<label class="campo"><span>' + esc(c.r) + (c.req ? ' *' : '') + '</span>' + inp + '</label>';
  };
  abrirModal(cabModal((id ? 'Editar · ' : 'Novo · ') + esc(cfg.titulo)) +
    (tabela !== 'Empresas' && !filialUsuario ? '<div class="muted">Filial: ' + (r.idEmpresa === 'TODAS' ? 'todas' : esc(nomeFilial())) + '</div>' : '') +
    '<div class="form">' + cfg.campos.map(campoHtml).join('') +
    (filialUsuario ? '<label class="campo"><span>Filial *</span><select id="cf__filial">' +
      opts(S.boot.empresas.map(e => ({ v: e.idEmpresa, t: (e.sigla ? e.sigla + ' · ' : '') + e.empresa })).concat([{ v: 'TODAS', t: 'Todas as filiais' }]),
        r.idEmpresa !== undefined && r.idEmpresa !== null && r.idEmpresa !== '' ? String(r.idEmpresa) : S.emp) + '</select></label>' : '') +
    (todas ? '<label class="campo"><span>Vale para</span><select id="cf__todas">' + opts([{ v: '', t: 'Só esta filial' }, { v: 'TODAS', t: 'Todas as filiais' }], r.idEmpresa === 'TODAS' ? 'TODAS' : '') + '</select></label>' : '') +
    (tabela === 'Usuarios' && !id ? '<label class="campo"><span>Senha provisória *</span><input id="cf__senha" type="text" autocomplete="off"></label>' : '') + '</div>' +
    (tabela === 'Usuarios' && !id ? '<div class="muted peq">No primeiro acesso o usuário define a própria senha.' + (filialUsuario ? ' O perfil Admin sempre vê todas as filiais.' : '') + '</div>' : '') +
    (tabela === 'Empilhadeiras' && id ? '<div class="alerta info peq">Trocou o painel ou o horímetro da máquina? Use “Troca de horímetro” para manter certas as horas até a preventiva.</div>' : '') +
    '<div class="acoes"><button class="btn pri" id="cf_b">Salvar</button>' +
    (tabela === 'Usuarios' && id ? '<button class="btn" onclick="definirSenha(\'' + esc(id) + '\')">Definir nova senha</button>' : '') +
    (tabela === 'Empilhadeiras' && id ? '<button class="btn" onclick="trocaHorimetro(\'' + esc(id) + '\')">Troca de horímetro</button>' : '') + '</div>');
  $('#cf_b').onclick = () => acao($('#cf_b'), async () => {
    const reg = {}; cfg.campos.forEach(c => { const el = document.getElementById('cf_' + c.k); if (el && !el.disabled) reg[c.k] = el.value; });
    if (id) reg[cfg.id] = id;
    if (tabela === 'Empresas' && id) reg.idEmpresa = id;
    if (filialUsuario) reg.idEmpresa = val('cf__filial');
    else if (todas) reg.idEmpresa = val('cf__todas') || r.idEmpresa || '';
    else if (r.idEmpresa) reg.idEmpresa = r.idEmpresa;
    await call('cad.salvar', { tabela: tabela, idEmpresa: S.emp, registro: reg, senha: val('cf__senha'), editar: !!id });
    fecharModal(); toast('Salvo.');
    S.cache.maqs = null;
    if (tabela === 'Empresas') { S.boot = await call('boot'); montar(); } else render();
  });
}
function definirSenha(idUsuario) {
  const s = prompt('Nova senha provisória (mín. 6 caracteres). O usuário troca no próximo acesso:');
  if (!s) return;
  call('auth.definirSenha', { idUsuario: idUsuario, senha: s }).then(() => toast('Senha provisória definida.')).catch(e => toast(e.message, true));
}
function trocaHorimetro(id) {
  const m = (S.cache.maqs || []).find(x => x.idEmpilhadeira === id) || {};
  abrirModal(cabModal('Troca de horímetro · ' + esc(m.codigo)) + '<div class="muted">Horímetro no sistema: ' + fN(m.horimetroAtual, 0) + ' h</div><div class="form">' +
    '<label class="campo"><span>Última leitura do horímetro antigo</span><input id="th_a" inputmode="decimal" value="' + esc(m.horimetroAtual) + '"></label>' +
    '<label class="campo"><span>Leitura do horímetro novo</span><input id="th_n" inputmode="decimal" value="0"></label>' +
    '<label class="campo full"><span>Motivo</span><input id="th_m" placeholder="Ex.: troca do painel"></label></div>' +
    '<div class="muted peq">As horas já rodadas desde a última preventiva são mantidas na conta.</div><div class="acoes"><button class="btn pri" id="th_b">Registrar troca</button></div>');
  $('#th_b').onclick = () => acao($('#th_b'), async () => {
    await call('horimetro.troca', { idEmpresa: S.emp, idEmpilhadeira: id, leituraAntiga: val('th_a'), leituraNova: val('th_n'), motivo: val('th_m') });
    S.cache.maqs = null; fecharModal(); toast('Troca registrada.'); render();
  });
}

/* ================= PARÂMETROS ================= */
const ROT_PARAM = {
  preventiva_intervalo_h: 'Preventiva a cada (horas)', preventiva_alerta_h: 'Alertar a partir de (horas)', horimetro_salto_max_h: 'Avanço máximo do horímetro entre checklists (h)',
  checklists_por_dia: 'Checklists por máquina por dia (sem turnos cadastrados)', prazo_perigoso_h: 'Prazo do chamado Perigoso (h)', prazo_serio_h: 'Prazo do chamado Sério (h)',
  prazo_moderado_h: 'Prazo do chamado Moderado (h)', bateria_vida_ciclos: 'Vida útil da bateria (ciclos)', bateria_vida_anos: 'Vida útil da bateria (anos)',
  email_avisos: 'E-mails que recebem aviso de chamado perigoso'
};
async function vParametros() {
  const d = await call('param.get', { idEmpresa: S.emp });
  $('#conteudo').innerHTML = '<div class="titulo"><h1>Parâmetros · ' + esc(nomeFilial()) + '</h1><button class="btn pri" id="pr_b">Salvar parâmetros</button></div>' +
    '<div class="cols"><section class="card" style="display:flex;flex-direction:column;gap:10px"><h2>Turnos da filial</h2>' +
    d.turnos.map(t => '<div class="form" style="grid-template-columns:1.2fr 1fr 1fr"><label class="campo"><span>Nome</span><input id="tn_' + esc(t.idTurno) + '" value="' + esc(t.turno) + '"></label>' +
      '<label class="campo"><span>Início</span><input type="time" id="ti_' + esc(t.idTurno) + '" value="' + esc(t.inicio) + '"></label>' +
      '<label class="campo"><span>Fim</span><input type="time" id="tf_' + esc(t.idTurno) + '" value="' + esc(t.fim) + '"></label></div>').join('') +
    '<div class="muted peq">Um turno que passa da meia-noite (ex.: 22:00 às 06:00) é aceito. O dia operacional começa no início do primeiro turno.</div></section>' +
    '<section class="card" style="display:flex;flex-direction:column;gap:10px"><h2>Regras</h2><div class="form">' +
    d.params.map(p => '<label class="campo' + (p.chave === 'email_avisos' ? ' full' : '') + '"><span>' + esc(ROT_PARAM[p.chave] || p.chave) + '</span><input id="pm_' + p.chave + '" value="' + esc(p.valor) + '"' + (p.chave === 'email_avisos' ? '' : ' inputmode="decimal"') + '></label>').join('') +
    '</div></section></div>';
  $('#pr_b').onclick = () => acao($('#pr_b'), async () => {
    await call('param.salvar', { idEmpresa: S.emp,
      params: d.params.map(p => ({ chave: p.chave, valor: val('pm_' + p.chave) })),
      turnos: d.turnos.map(t => ({ idTurno: t.idTurno, turno: val('tn_' + t.idTurno), inicio: val('ti_' + t.idTurno), fim: val('tf_' + t.idTurno) })) });
    toast('Parâmetros salvos.'); render();
  });
}

iniciar();
