'use strict';
/* Ótica Exemplo — disparos e relacionamento. Protótipo demonstrativo, dados fictícios, sem backend. */

/* =====================================================================
   Utilitários
   ===================================================================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = 86400000;
const startOfDay = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const TODAY = startOfDay(new Date());
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return startOfDay(x); };
const diffDays = (a, b) => Math.round((startOfDay(a) - startOfDay(b)) / DAY);
const fmtDate = d => d.toLocaleDateString('pt-BR');
const fmtShort = d => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const brl = n => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const toISO = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const plural = (n, s, p) => `${n} ${n === 1 ? s : p}`;
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalizePhone(s) {
  let d = String(s).replace(/\D/g, '');
  if (d.length === 10 || d.length === 11) d = '55' + d;
  if (!/^55\d{10,11}$/.test(d)) return null;
  return d;
}
const fmtPhone = d => `+${d.slice(0, 2)} ${d.slice(2, 4)} ${d.slice(4, d.length - 4)}-${d.slice(-4)}`;

function parseDate(s) {
  s = String(s || '').trim();
  let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  let y, mo, da;
  if (m) [da, mo, y] = [+m[1], +m[2], +m[3]];
  else if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/))) [y, mo, da] = [+m[1], +m[2], +m[3]];
  else return null;
  const d = new Date(y, mo - 1, da);
  // rejeita datas inexistentes (ex.: 31/02) e datas no futuro
  if (isNaN(d) || d.getMonth() !== mo - 1 || d.getDate() !== da || d > addDays(TODAY, 0)) return null;
  return startOfDay(d);
}

/* =====================================================================
   Dados fictícios
   ===================================================================== */
const PRODUCTS = {
  GRAU: { label: 'Óculos de grau (visão simples)', short: 'Grau', nome: 'óculos de grau', price: 690, cycle: 365, range: [450, 1400] },
  MULTI: { label: 'Óculos multifocal', short: 'Multifocal', nome: 'óculos multifocal', price: 1690, cycle: 365, range: [1100, 3200] },
  LC: { label: 'Lentes de contato', short: 'Lente de contato', nome: 'lentes de contato', price: 240, cycle: 90, range: [180, 360] },
  SOL: { label: 'Óculos de sol', short: 'Sol', nome: 'óculos de sol', price: 520, cycle: 540, range: [300, 900] },
};
const BAIRROS = ['Centro', 'Uvaranas', 'Oficinas', 'Nova Rússia', 'Órfãs', 'Jardim Carvalho', 'Boa Vista', 'Ronda', 'Contorno', 'Neves', 'Estrela', 'Cará-Cará', 'Olarias', 'Jardim América'];
const FIRST = ['Maria', 'José', 'Ana', 'João', 'Antônio', 'Francisca', 'Carlos', 'Paulo', 'Lucas', 'Marcos', 'Juliana', 'Fernanda', 'Rafael', 'Camila', 'Pedro', 'Luciana', 'Gabriel', 'Patrícia', 'Roberto', 'Sandra', 'Eduardo', 'Aline', 'Fábio', 'Renata', 'Sérgio', 'Cláudia', 'Diego', 'Vanessa', 'Marlene', 'Simone', 'Beatriz', 'Thiago', 'Rosângela', 'Leandro', 'Daniela', 'Márcia', 'Vinícius', 'Elaine'];
const LAST = ['Silva', 'Santos', 'Oliveira', 'Souza', 'Pereira', 'Lima', 'Costa', 'Ferreira', 'Rodrigues', 'Almeida', 'Nascimento', 'Carvalho', 'Gomes', 'Martins', 'Kloster', 'Ribeiro', 'Barbosa', 'Rocha', 'Dias', 'Moreira', 'Schmidt', 'Wolff', 'Machado', 'Pacheco'];

const isLC = c => c.product === 'LC';
const isSol = c => c.product === 'SOL';
const fmtSpan = d => (d >= 60 ? plural(Math.round(d / 30.4), 'mês', 'meses') : plural(d, 'dia', 'dias'));
const fmtBirth = b => (b ? `${String(b.d).padStart(2, '0')}/${String(b.m + 1).padStart(2, '0')}` : '—');
/* Janela em que o cliente "está na hora": 30 dias para óculos, 7 para lentes de contato. */
const winOf = c => (isLC(c) ? 7 : 30);

/* Ciclo: média dos intervalos entre as compras. Com 1 compra só, usa o padrão do produto (revisão anual, reposição trimestral). */
function cycleInfo(c) {
  const h = c.history;
  if (h.length >= 2) {
    let sum = 0;
    for (let i = 1; i < h.length; i++) sum += diffDays(h[i], h[i - 1]);
    return { days: Math.max(20, Math.round(sum / (h.length - 1))), est: false, n: h.length };
  }
  return { days: PRODUCTS[c.product].cycle, est: true, n: h.length };
}
const lastBuy = c => c.history[c.history.length - 1];
const nextBuy = c => addDays(lastBuy(c), cycleInfo(c).days);
const daysLeft = c => diffDays(nextBuy(c), TODAY);
const sinceLast = c => diffDays(TODAY, lastBuy(c));
const isInactive = c => sinceLast(c) > Math.max(2 * cycleInfo(c).days, 240);
const isAniver = c => !!c.birth && c.birth.m === TODAY.getMonth();

/* "Dinheiro na mesa": recebeu mensagem, não comprou depois e está em silêncio. */
function mesaInfo(c) {
  const k = c.contact;
  if (!k || k.closed || !c.optIn || lastBuy(c) >= k.date) return null;
  const silent = diffDays(TODAY, addDays(k.date, k.replied ? 1 : 0));
  if (silent < 1) return null;
  const rc = state.recontact;
  return { silent, replied: k.replied, tries: k.tries, exhausted: k.tries >= rc.maxTries, due: silent >= rc.afterDays && k.tries < rc.maxTries };
}

let nextClientId = 1;
function makeClient({ name, phone, bairro, product, history, value, orders, optIn = true, birth = null }) {
  history = history.slice().sort((a, b) => a - b);
  return { id: nextClientId++, name, phone, bairro, product, history, value, orders: orders ?? history.length, optIn, birth, contacted: false, contact: null };
}

function genClients(n) {
  const r = mulberry32(11);
  const out = [];
  const pick = a => a[Math.floor(r() * a.length)];
  for (let i = 0; i < n; i++) {
    const name = `${pick(FIRST)} ${pick(LAST)}`;
    const x = r();
    const product = x < 0.55 ? 'GRAU' : x < 0.77 ? 'MULTI' : x < 0.9 ? 'LC' : 'SOL';
    const P = PRODUCTS[product];
    const trueCycle = P.cycle * (0.8 + r() * 0.5);
    const k = 1 + Math.floor(Math.pow(r(), 1.5) * (product === 'LC' ? 7 : 4));
    const z = r();
    const offset = z < 0.12 ? Math.floor(Math.max(2 * trueCycle, 240) + 30 + r() * 300)   // inativos
      : z < 0.25 ? Math.floor(trueCycle * (1.03 + r() * 0.5))                               // passaram da data
      : Math.floor(r() * trueCycle);                                                        // dentro do ciclo
    const dates = [addDays(TODAY, -offset)];
    for (let j = 1; j < k; j++) dates.unshift(addDays(dates[0], -Math.round(trueCycle * (0.85 + r() * 0.3))));
    const bw = Math.floor(Math.pow(r(), 1.7) * BAIRROS.length);
    const phone = '5542' + '9' + String(10000000 + Math.floor(r() * 89999999));
    out.push(makeClient({
      name, phone, bairro: BAIRROS[bw], product, history: dates,
      value: Math.round((P.range[0] + (P.range[1] - P.range[0]) * Math.pow(r(), 1.6)) / 10) * 10,
      orders: k + (r() < 0.3 ? 1 : 0),
      optIn: r() > 0.04,
      birth: r() < 0.85 ? { d: 1 + Math.floor(r() * 28), m: Math.floor(r() * 12) } : null,
    }));
  }
  return out;
}

const clients = genClients(1200);

/* Leads que receberam mensagem, não compraram e pararam de responder. */
(function seedContacts() {
  const r = mulberry32(77);
  clients.forEach(c => {
    const d = daysLeft(c);
    if (!c.optIn || isInactive(c) || isSol(c) || d > (isLC(c) ? 3 : 15) || d < -60 || r() > 0.5) return;
    const a = addDays(lastBuy(c), 1), b = addDays(nextBuy(c), -(isLC(c) ? 5 : 30));
    const date = a > b ? a : b;
    const age = diffDays(TODAY, date);
    if (age < 1) return;
    const tries = age > 10 ? (r() < 0.5 ? 3 : 2) : age > 6 && r() < 0.5 ? 2 : 1;
    c.contact = { date, kind: 'Lembrete automático', replied: r() < 0.4, tries, closed: false };
  });
})();

/* Vendas: cada compra dos últimos 30 dias vira uma venda registrada. */
let nextSaleId = 1;
const sales = [];
(function seedSales() {
  const r = mulberry32(5);
  clients.forEach(c => {
    c.history.forEach(d => {
      if (diffDays(TODAY, d) <= 30) {
        const x = r();
        const campaignId = x < 0.26 ? 1 : x < 0.38 ? 2 : x < 0.42 ? 3 : x < 0.44 ? 4 : null;
        sales.push({ id: nextSaleId++, clientId: c.id, date: d, product: c.product, value: c.value, campaignId });
      }
    });
  });
  sales.sort((a, b) => b.date - a.date);
})();

const AUTO_MSG = 'Olá, {nome}! 👋 Aqui é da *Ótica Exemplo*.\nSeu {produto} foi feito em {ultima_compra} e já está chegando a hora da revisão anual do grau. 👓\nQuer que eu agende seu exame de vista? É só responder *SIM*.';
const AUTO_MSG_LC = 'Oi, {nome}! Aqui é da *Ótica Exemplo* 😊\nPelas nossas contas, suas lentes de contato acabam em cerca de {dias} dias. Quer que a gente separe a próxima caixa?\nResponda *SIM* que deixamos pronta para retirar.';

const campaigns = [
  { id: 1, type: 'auto', name: 'Lembrete de revisão anual e reposição de lentes', status: 'Ativa', interval: [15, 30], created: addDays(TODAY, -90), dest: 286, enviados: 286, entregues: 279, lidos: 231, respondidos: 74 },
  { id: 2, type: 'promo', name: 'Semana do Óculos · 2º par com 50% de desconto', status: 'Concluída', interval: [15, 30], created: addDays(TODAY, -9), dest: 642, enviados: 642, entregues: 618, lidos: 489, respondidos: 97, msg: 'Olá, {nome}! Essa semana na *Ótica Exemplo*: comprando um óculos de grau, o *2º par sai com 50% de desconto*. 👓\nQuer aproveitar? Responda *QUERO* que eu separo um horário pra você.' },
  { id: 3, type: 'aniversario', name: 'Aniversariantes de dezembro · 15% de desconto', status: 'Processando', interval: [15, 30], created: addDays(TODAY, -1), dest: 94, enviados: 37, entregues: 36, lidos: 28, respondidos: 9, msg: 'Feliz aniversário, {nome}! 🎉 A *Ótica Exemplo* te dá *15% de desconto* em óculos e lentes durante todo o mês. É só mostrar esta mensagem na loja.' },
  { id: 4, type: 'reativacao', name: 'Reativação · Receita vencida há mais de 1 ano', status: 'Pausada', interval: [30, 60], created: addDays(TODAY, -3), dest: 138, enviados: 52, entregues: 50, lidos: 33, respondidos: 9, msg: 'Oi, {nome}! Faz {tempo} desde o seu último óculos na *Ótica Exemplo*. Que tal fazer um *exame de vista* e conferir se o grau mudou? Responda *SIM* que eu agendo.' },
];
campaigns.forEach(c => {
  const r = mulberry32(c.id * 31);
  const pool = clients.map(x => x.id);
  c.recipients = Array.from({ length: Math.min(c.dest, 40) }, () => pool[Math.floor(r() * pool.length)]);
});
let nextCampaignId = 5;

/* Conversas do WhatsApp (simulado): números novos e quem falou hoje. */
let nextContactId = 1, nextChatId = 1;
const contacts = [];
const todayChats = [];
(function seedInbox() {
  const r = mulberry32(2026);
  const hhmm = () => `${String(8 + Math.floor(r() * 10)).padStart(2, '0')}:${String(Math.floor(r() * 60)).padStart(2, '0')}`;
  const people = ['Rita', 'Carlos ✌️', 'Ana P.', 'Seu Nelson', 'Fernanda', 'Edu', 'Dona Marlene', 'Bia'];
  const firstMsg = ['Boa tarde, vocês fazem exame de vista?', 'Quanto fica um óculos multifocal?', 'Tem lente de contato mensal?', 'Queria fazer um orçamento pela receita', 'Vocês abrem sábado?', 'Meu óculos quebrou a haste, vocês arrumam?', 'Bom dia! Quero trocar meus óculos', 'Aceitam cartão em quantas vezes?'];
  const wants = ['GRAU', 'MULTI', 'LC', 'GRAU', 'GRAU', 'GRAU', 'GRAU', 'SOL'];
  people.forEach((name, i) => contacts.push({
    id: nextContactId++, name, phone: '5542' + '9' + String(10000000 + Math.floor(r() * 89999999)),
    since: addDays(TODAY, i < 3 ? 0 : -(1 + (i % 3))), time: hhmm(), snippet: firstMsg[i],
    bairro: i === 1 || i === 5 ? BAIRROS[1 + i % 3] : '', product: wants[i], welcomed: i >= 3,
  }));
  const replies = ['SIM, quero agendar', 'Pode marcar o exame pra sábado?', 'Quero sim, obrigado', 'Quero repor as lentes', 'Tem horário amanhã?', 'Fechado, passo aí', 'Quero fazer o óculos novo'];
  const open = clients.filter(c => c.contact && !c.contact.closed && lastBuy(c) < c.contact.date && c.optIn).slice(0, 2);
  const near = clients.filter(c => c.optIn && !open.includes(c) && !isSol(c) && sinceLast(c) >= 30 && daysLeft(c) >= -30 && daysLeft(c) <= 20).slice(0, 5);
  [...open, ...near].forEach((c, i) => todayChats.push({ id: nextChatId++, clientId: c.id, contactId: null, time: hhmm(), snippet: isLC(c) ? 'Quero repor as lentes' : replies[i % replies.length], product: c.product, value: c.value }));
  contacts.slice(0, 3).forEach(ct => todayChats.push({ id: nextChatId++, clientId: null, contactId: ct.id, time: ct.time, snippet: ct.snippet, product: ct.product, value: PRODUCTS[ct.product].price }));
  todayChats.sort((a, b) => b.time.localeCompare(a.time));
})();
const clientOf = ch => clients.find(c => c.id === ch.clientId);
const contactOf = ch => contacts.find(c => c.id === ch.contactId);
function originOf(c) {
  const k = c?.contact;
  if (!k || k.closed || lastBuy(c) >= k.date) return null;
  if (k.kind === 'Lembrete automático') return campaigns.find(x => x.type === 'auto') || null;
  return campaigns.find(x => k.kind === 'Campanha: ' + x.name) || null;
}


/* =====================================================================
   Estado
   ===================================================================== */
const defaultFilters = () => ({ q: '', bairro: '', produto: '', situacao: '', de: '', ate: '', diasDe: '', diasAte: '' });
const state = {
  view: 'overview',
  page: 1,
  salesPage: 1,
  salesCampaign: '',
  sel: new Set(),
  filters: defaultFilters(),
  customSegments: [],
  auto: { enabled: true, days: 30, daysLC: 5, hour: '09:00', msg: AUTO_MSG, msgLC: AUTO_MSG_LC },
  wa: { connected: true, qr: false },
  pending: null,
  sdSel: new Set(),
  welcomeMsg: 'Olá! Aqui é a *Ótica Exemplo* 👓 Recebemos sua mensagem! Para te atender melhor: você procura óculos de grau, lente de contato ou óculos de sol?',
  sort: { key: 'last', dir: 'desc' },
  salesSort: { key: 'date', dir: 'desc' },
  recontact: { enabled: true, afterDays: 2, maxTries: 3, hour: '10:00', msg: 'Oi, {nome}! Passando para saber se você ainda quer agendar seu exame de vista 😊\nTenho horários essa semana. É só responder *SIM*.' },
};
const PAGE = 15;

const BASE_SEGMENTS = [
  { id: 'janela', name: 'Revisão chegando', desc: 'Completam 1 ano do último óculos nos próximos 30 dias (lentes de contato: 7 dias).', f: { situacao: 'janela' } },
  { id: 'mesa', name: 'Dinheiro na mesa', desc: 'Receberam mensagem, sumiram e ainda não voltaram à loja.', f: { situacao: 'mesa' } },
  { id: 'vencida', name: 'Receita vencida', desc: 'Já passaram da revisão anual e ainda não voltaram.', f: { situacao: 'atrasado' } },
  { id: 'aniver', name: 'Aniversariantes do mês', desc: 'Fazem aniversário este mês. Bom momento para um presente da ótica.', f: { situacao: 'aniver' } },
  { id: 'lc', name: 'Lentes de contato acabando', desc: 'Reposição prevista para os próximos 15 dias.', f: { produto: 'LC', diasDe: '0', diasAte: '15' } },
  { id: 'multi', name: 'Usuários de multifocal', desc: 'Clientes com óculos multifocal, o maior ticket da loja.', f: { produto: 'MULTI' } },
  { id: 'inativo', name: 'Inativos', desc: 'Mais de 2 anos sem óculos novo, ou 8 meses sem repor lentes.', f: { situacao: 'inativo' } },
  { id: 'fieis', name: 'Clientes fiéis', desc: '3 ou mais compras na ótica.', f: { minCompras: 3 } },
];
const bairroSegments = () => BAIRROS.map(b => ({ id: 'b:' + b, name: b, label: 'Bairro: ' + b, f: { bairro: b } }));
const allSegments = () => [...BASE_SEGMENTS, ...state.customSegments, ...bairroSegments()];

/* =====================================================================
   Filtros
   ===================================================================== */
function matchSituacao(c, s) {
  const d = daysLeft(c);
  switch (s) {
    case 'janela': return d >= 0 && d <= winOf(c);
    case 'breve': return d >= 0 && d <= 90;
    case 'atrasado': return d < 0 && !isInactive(c);
    case 'inativo': return isInactive(c);
    case 'emdia': return d > 90;
    case 'auto': return c.optIn && !isSol(c) && d === (isLC(c) ? state.auto.daysLC : state.auto.days);
    case 'followup': return d < 0 && d >= -45 && !isInactive(c) && !c.contacted && !mesaInfo(c);
    case 'mesa': return !!mesaInfo(c);
    case 'recontato': return !!mesaInfo(c)?.due;
    case 'aniver': return isAniver(c);
    default: return true;
  }
}
const CLIENT_SORT = {
  name: c => norm(c.name), phone: c => c.phone, bairro: c => norm(c.bairro), product: c => c.product,
  last: c => +lastBuy(c), value: c => c.value, cycle: c => cycleInfo(c).days, next: c => +nextBuy(c),
};
const cmp = (a, b) => (typeof a === 'string' ? a.localeCompare(b, 'pt-BR') : a - b);
function sortHead(label, key, sort, action, cls = '') {
  const on = sort.key === key;
  return `<th class="sortable ${cls} ${on ? 'sorted' : ''}" data-action="${action}" data-k="${key}" aria-sort="${on ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}" title="Ordenar">${label}<span class="arrow">${on ? (sort.dir === 'asc' ? '▲' : '▼') : '⇅'}</span></th>`;
}
function toggleSort(sort, key) {
  if (sort.key === key) sort.dir = sort.dir === 'asc' ? 'desc' : 'asc';
  else { sort.key = key; sort.dir = 'asc'; }
}

function applyFilters(f, sort = { key: 'last', dir: 'desc' }) {
  const q = norm(f.q || '');
  let list = clients.filter(c => {
    if (q && !norm(c.name).includes(q) && !c.phone.includes(q.replace(/\D/g, '') || '§')) return false;
    if (f.bairro && c.bairro !== f.bairro) return false;
    if (f.produto && c.product !== f.produto) return false;
    if (f.situacao && !matchSituacao(c, f.situacao)) return false;
    if (f.minCompras && (c.history.length < f.minCompras)) return false;
    if (f.de && lastBuy(c) < fromISO(f.de)) return false;
    if (f.ate && lastBuy(c) > fromISO(f.ate)) return false;
    const dl = daysLeft(c);
    if (f.diasDe !== undefined && f.diasDe !== '' && dl < +f.diasDe) return false;
    if (f.diasAte !== undefined && f.diasAte !== '' && dl > +f.diasAte) return false;
    return true;
  });
  const get = CLIENT_SORT[sort.key] || CLIENT_SORT.last, m = sort.dir === 'asc' ? 1 : -1;
  return list.sort((a, b) => m * cmp(get(a), get(b)) || a.name.localeCompare(b.name, 'pt-BR'));
}

/* =====================================================================
   Componentes
   ===================================================================== */
const ICONS = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  clip: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4M12 16h4M8 11h.01M8 16h.01"/>',
  sync: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  check: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
};
const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;

const VIEWS = {
  overview: { label: 'Visão Geral', icon: 'grid', title: 'Visão Geral', sub: 'Sua base de clientes e a hora certa de chamar cada um de volta, em um só lugar.' },
  daily: { label: 'Vendas do dia', icon: 'check', title: 'Vendas do dia', sub: 'Quem conversou hoje no WhatsApp. Marque quem comprou e confirme: a próxima revisão de cada cliente se atualiza sozinha.' },
  newcontacts: { label: 'Novos contatos', icon: 'inbox', title: 'Novos contatos', sub: 'Números que chamaram no WhatsApp e entraram sozinhos. Falta só completar o bairro e o que a pessoa procura.' },
  clients: { label: 'Clientes', icon: 'users', title: 'Clientes', sub: 'Todos os clientes com histórico de compras e a data prevista da próxima revisão ou reposição.' },
  import: { label: 'Importar contatos', icon: 'upload', title: 'Importar contatos', sub: 'Traga a base de clientes da ótica de uma planilha ou do seu sistema e comece a avisar cada um na hora certa.' },
  segments: { label: 'Segmentações', icon: 'filter', title: 'Segmentações', sub: 'Públicos prontos e salvos para disparar no momento certo.' },
  campaigns: { label: 'Campanhas', icon: 'send', title: 'Campanhas', sub: 'Lembretes automáticos, promoções e aniversários enviados pelo WhatsApp.' },
  sales: { label: 'Vendas', icon: 'bag', title: 'Vendas', sub: 'Registre as compras. Cada venda recalcula quando o cliente deve voltar.' },
  whatsapp: { label: 'Conexão WhatsApp', icon: 'sync', title: 'Conexão WhatsApp', sub: 'O número que dispara as mensagens para os seus clientes.' },
};

function navBadge(k) {
  const n = k === 'daily' ? todayChats.length : k === 'newcontacts' ? contacts.filter(c => !c.bairro).length : 0;
  return n ? `<em class="count">${n}</em>` : '';
}

function renderChrome() {
  $('#nav').innerHTML = Object.entries(VIEWS).map(([k, v]) =>
    `<button data-action="nav" data-view="${k}" class="${state.view === k ? 'active' : ''}">${icon(v.icon)}<span>${v.label}</span>${navBadge(k)}</button>`).join('');
  const v = VIEWS[state.view];
  $('#title').textContent = v.title;
  $('#subtitle').textContent = v.sub;
  $('#refresh').innerHTML = `${icon('sync')} Atualizar`;
  document.querySelector('.logout').innerHTML = `${icon('out')} Sair`;
  const wa = $('#wa-pill');
  wa.className = 'wa-pill' + (state.wa.connected ? '' : ' off');
  wa.innerHTML = `<i></i> WhatsApp ${state.wa.connected ? 'conectado' : 'desconectado'}`;
}

function chip(c) {
  const d = daysLeft(c), lc = isLC(c), sol = isSol(c);
  if (isInactive(c)) return `<span class="chip inativo">Sem comprar há ${fmtSpan(sinceLast(c))}</span>`;
  if (d < 0) return `<span class="chip late">${lc ? 'Lentes acabaram' : sol ? 'Passou da troca' : 'Receita vencida'} há ${fmtSpan(-d)}</span>`;
  if (d === 0) return `<span class="chip soon">${lc ? 'Lentes acabam hoje' : sol ? 'Troca prevista hoje' : 'Revisão hoje'}</span>`;
  if (d <= winOf(c)) return `<span class="chip soon">${lc ? 'Lentes acabam' : sol ? 'Troca' : 'Revisão'} em ${plural(d, 'dia', 'dias')}</span>`;
  return `<span class="chip ok">${lc ? 'Reposição' : sol ? 'Troca' : 'Revisão'} em ${fmtSpan(d)}</span>`;
}
function cycleText(c) {
  const ci = cycleInfo(c);
  return ci.est ? `${fmtSpan(ci.days)} <small>padrão · 1 compra</small>` : `${fmtSpan(ci.days)} <small>média de ${ci.n} compras</small>`;
}
const fmtWA = t => esc(t).replace(/\*(.+?)\*/g, '<b>$1</b>');
function fillMsg(msg, c) {
  const d = c ? Math.max(0, daysLeft(c)) : 5;
  return msg
    .replace(/\{nome\}/g, c ? c.name.split(' ')[0] : 'Maria')
    .replace(/\{bairro\}/g, c ? c.bairro : 'Centro')
    .replace(/\{produto\}/g, c ? PRODUCTS[c.product].nome : 'óculos de grau')
    .replace(/\{ultima_compra\}/g, c ? fmtDate(lastBuy(c)) : fmtDate(addDays(TODAY, -335)))
    .replace(/\{tempo\}/g, c ? fmtSpan(sinceLast(c)) : '11 meses')
    .replace(/\{valor\}/g, c ? brl(c.value) : brl(690))
    .replace(/\{dias\}/g, String(d));
}
const bars = (rows, max, extra = '') => rows.map(r => `
  <${r.action ? 'button' : 'div'} class="row" ${r.action ? `data-action="${r.action}" data-v="${esc(r.key)}"` : ''}>
    <span>${esc(r.label)}</span>
    <div class="track ${extra}"><i style="width:${pct(r.n, max)}%"></i></div>
    <b>${r.n}</b>
  </${r.action ? 'button' : 'div'}>`).join('');

/* =====================================================================
   Visão geral
   ===================================================================== */
function viewOverview() {
  const sumC = l => l.reduce((s, c) => s + c.value, 0);
  const sumM = l => l.reduce((s, x) => s + x.c.value, 0);
  const follow = clients.filter(c => matchSituacao(c, 'followup'));
  const auto = state.auto.enabled ? clients.filter(c => matchSituacao(c, 'auto')) : [];
  const recent = clients.filter(c => sinceLast(c) <= 365).length;
  const optIn = clients.filter(c => c.optIn).length;
  const env = campaigns.reduce((s, c) => s + c.enviados, 0);
  const resp = campaigns.reduce((s, c) => s + c.respondidos, 0);

  const weeks = Array.from({ length: 12 }, (_, i) => ({ i, n: clients.filter(c => { const d = daysLeft(c); return !isSol(c) && !isInactive(c) && d >= i * 7 && d < (i + 1) * 7; }).length }));
  const maxW = Math.max(...weeks.map(w => w.n), 1);
  const byBairro = BAIRROS.map(b => ({ label: b, key: b, n: clients.filter(c => c.bairro === b).length, action: 'filter-bairro' })).sort((a, b) => b.n - a.n).slice(0, 7);
  const byProd = Object.entries(PRODUCTS).map(([k, p]) => ({ label: p.label, n: clients.filter(c => c.product === k).length }));
  const oculosCalc = clients.filter(c => !isLC(c) && !isSol(c) && !cycleInfo(c).est);
  const avg = Math.round(oculosCalc.reduce((s, c) => s + cycleInfo(c).days, 0) / Math.max(oculosCalc.length, 1));
  const calc = clients.filter(c => !cycleInfo(c).est).length;
  const aniver = clients.filter(isAniver).length;

  const mesa = clients.map(c => ({ c, m: mesaInfo(c) })).filter(x => x.m);
  const hot = mesa.filter(x => x.m.replied), cold = mesa.filter(x => !x.m.replied), dueL = mesa.filter(x => x.m.due), spent = mesa.filter(x => x.m.exhausted);
  const top = mesa.slice().sort((a, b) => (b.m.replied - a.m.replied) || b.c.value - a.c.value || b.m.silent - a.m.silent).slice(0, 5);

  const incomplete = contacts.filter(c => !c.bairro).length;
  const banner = todayChats.length || incomplete ? `<div class="inbox-banner">
      <div><b>${plural(todayChats.length, 'conversa de hoje aguarda', 'conversas de hoje aguardam')} confirmação</b><span> · ${plural(incomplete, 'novo contato', 'novos contatos')} para completar</span></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm primary" data-action="nav" data-view="daily">Confirmar vendas</button><button class="btn sm" data-action="nav" data-view="newcontacts">Ver novos contatos</button></div></div>` : '';
  return `<div class="stack">
    ${banner}
    <div class="card">
      <h2>Retornos de hoje</h2>
      <p class="sub">Inclui clientes que passaram da revisão ou da reposição · ${state.auto.enabled ? `lembrete automático às ${state.auto.hour}` : 'lembrete automático desligado'}</p>
      <div class="today">
        <div class="today-box"><strong>${follow.length}</strong><p>${follow.length === 1 ? 'cliente para chamar hoje' : 'clientes para chamar hoje'}</p>
          <div class="rs">${brl(sumC(follow))} <span>em vendas possíveis</span></div>
          <small class="sub">Receita venceu ou as lentes acabaram há até 45 dias e ainda não voltaram.</small><br><button class="link" data-action="go-filter" data-v="followup">Ver clientes</button></div>
        <div class="today-box hot"><strong>${auto.length}</strong><p>${auto.length === 1 ? 'cliente será avisado automaticamente' : 'clientes serão avisados automaticamente'}</p>
          <div class="rs">${brl(sumC(auto))} <span>em vendas possíveis</span></div>
          <small class="sub">Revisão do grau em ${plural(state.auto.days, 'dia', 'dias')} ou lentes acabando em ${plural(state.auto.daysLC, 'dia', 'dias')}.</small><br><button class="link" data-action="go-filter" data-v="auto">Ver clientes</button></div>
      </div>
    </div>

    <div class="kpis">
      <div class="kpi"><span>Clientes na base</span><strong>${clients.length.toLocaleString('pt-BR')}</strong></div>
      <div class="kpi"><span>Compraram nos últimos 12 meses</span><strong>${recent}</strong><small>${pct(recent, clients.length)}% da base</small></div>
      <div class="kpi"><span>Podem receber campanhas</span><strong>${optIn.toLocaleString('pt-BR')}</strong></div>
      <div class="kpi"><span>Taxa de resposta</span><strong>${pct(resp, env)}%</strong></div>
    </div>

    <div class="card">
      <div class="card-head"><div><h2>Quem deve voltar nas próximas semanas</h2><p class="sub">Revisões do grau e reposições de lentes previstas para as próximas 12 semanas, pelo histórico de cada cliente. Ajuda a planejar a agenda de exames e o estoque de lentes.</p></div></div>
      <div class="forecast">${weeks.map(w => `
        <div class="col ${w.i * 7 < state.auto.days ? 'hot' : ''} ${w.i === 0 ? 'today' : ''}" title="${plural(w.n, 'cliente', 'clientes')}">
          <b>${w.n}</b><div class="bar" style="height:${Math.max(2, (w.n / maxW) * 135)}px"></div>
          <span>${w.i === 0 ? 'esta sem.' : fmtShort(addDays(TODAY, w.i * 7))}</span>
        </div>`).join('')}</div>
      <div class="legend"><span><i class="hot"></i>Dentro da janela do lembrete (${state.auto.days} dias)</span><span><i></i>Depois</span></div>
    </div>

    <div class="grid-eq">
      <div class="card"><h2>Bairros com mais clientes</h2><p class="sub">Clique para ver os clientes do bairro.</p>
        <div class="barlist" style="margin-top:10px">${bars(byBairro, byBairro[0].n)}</div></div>
      <div class="card"><h2>Perfil da base</h2><p class="sub">Última compra de cada cliente.</p>
        <div class="barlist plain" style="margin-top:10px">${byProd.map(p => `<div class="row"><span>${p.label}</span><b>${p.n}</b></div>`).join('')}
          <div class="row"><span>Tempo médio entre óculos novos</span><b>${fmtSpan(avg)}</b></div>
          <div class="row"><span>Aniversariantes este mês</span><b>${aniver}</b></div>
          <div class="row"><span>Com histórico calculado (2+ compras)</span><b>${calc} de ${clients.length}</b></div></div>
        <div class="progress" style="margin-top:6px"><i style="width:${pct(calc, clients.length)}%"></i></div>
      </div>
    </div>

    <div class="card money-card">
      <div class="card-head"><div><h2>Dinheiro que ficou na mesa</h2><p class="sub">Clientes que receberam mensagem, pararam de responder e ainda não voltaram à loja.</p></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" data-action="mesa-view">Ver todos</button><button class="btn flame" data-action="recontact-all" ${dueL.length ? '' : 'disabled'}>Recontatar agora (${dueL.length})</button></div></div>
      <div class="money-grid">
        <div class="money-total"><span>Potencial de venda parado</span><strong>${brl(sumM(mesa))}</strong><small>${plural(mesa.length, 'cliente', 'clientes')} · pelo último valor pago de cada um</small></div>
        <div class="money-split">
          <div class="hl"><b>${dueL.length}</b>sem resposta para recontatar<small>${brl(sumM(dueL))} · ${state.recontact.enabled ? 'automático às ' + state.recontact.hour : 'automático desligado'}</small></div>
          <div><b>${hot.length}</b>responderam e sumiram<small>${brl(sumM(hot))} · mais quentes</small></div>
          <div><b>${cold.length}</b>nunca responderam<small>${brl(sumM(cold))}</small></div>
          <div><b>${spent.length}</b>sem tentativas restantes<small>vale ligar ou descartar</small></div>
        </div>
      </div>
      ${top.length ? `<div class="table-wrap"><table><thead><tr><th>Cliente</th><th>Produto</th><th>Situação</th><th>Último contato</th><th>Mensagens</th><th class="num">Potencial</th></tr></thead><tbody>
        ${top.map(({ c, m }) => `<tr class="clickable" data-action="detail" data-id="${c.id}"><td class="name">${esc(c.name)}</td><td>${PRODUCTS[c.product].short}</td>
          <td><span class="badge ${m.replied ? 'amber' : ''}">${m.replied ? 'Parou de responder' : 'Nunca respondeu'} · ${m.silent}d</span></td><td>${fmtDate(c.contact.date)}</td>
          <td>${m.tries}${m.exhausted ? ' <span class="badge red">esgotou</span>' : m.due ? ' <span class="badge green">pode recontatar</span>' : ''}</td><td class="num">${brl(c.value)}</td></tr>`).join('')}
      </tbody></table></div>` : '<div class="empty">Nenhum cliente parado. Tudo respondido ou comprado. 🎉</div>'}
    </div>
  </div>`;
}

/* =====================================================================
   Clientes
   ===================================================================== */
const PRAZOS = [['Até 7 dias', '0', '7'], ['Até 30 dias', '0', '30'], ['Até 60 dias', '0', '60'], ['Até 90 dias', '0', '90'], ['Já passou da data', '', '-1']];

function filtersHTML() {
  const f = state.filters;
  const sel = (key, opts) => `<select data-filter="${key}">${opts.map(([v, l]) => `<option value="${esc(v)}" ${f[key] === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  return `<div class="card">
    <div class="card-head">
      <h2>Clientes</h2>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button class="btn" data-action="import">${icon('upload')} Importar contatos</button>
        <button class="btn primary" data-action="new-client">${icon('plus')} Novo cliente</button>
      </div>
    </div>
    <div class="fields">
      <label class="f span2"><span>Buscar</span><input type="search" data-filter="q" placeholder="Nome ou telefone" value="${esc(f.q)}"></label>
      <label class="f"><span>Bairro</span>${sel('bairro', [['', 'Todos'], ...BAIRROS.map(b => [b, b])])}</label>
      <label class="f"><span>Produto</span>${sel('produto', [['', 'Todos'], ...Object.entries(PRODUCTS).map(([k, p]) => [k, p.label])])}</label>
      <label class="f span2"><span>Situação</span>${sel('situacao', [['', 'Todas'], ['mesa', 'Dinheiro na mesa (sem resposta)'], ['recontato', 'Recontatar hoje'], ['janela', 'Revisão chegando (30 dias)'], ['breve', 'Voltam nos próximos 90 dias'], ['auto', 'Lembrete automático de hoje'], ['followup', 'Chamar hoje (venceu há pouco)'], ['atrasado', 'Receita vencida / passou da data'], ['emdia', 'Em dia (mais de 90 dias)'], ['aniver', 'Aniversariantes do mês'], ['inativo', 'Inativos']])}</label>
      <label class="f"><span>Última compra, de</span><input type="date" data-filter="de" value="${esc(f.de)}"></label>
      <label class="f"><span>Até</span><input type="date" data-filter="ate" value="${esc(f.ate)}"></label>
      <label class="f"><span>Próxima revisão em, de (dias)</span><input type="number" data-filter="diasDe" value="${esc(f.diasDe)}" placeholder="ex.: 0"></label>
      <label class="f"><span>até (dias)</span><input type="number" data-filter="diasAte" value="${esc(f.diasAte)}" placeholder="ex.: 30"></label>
      <div class="f span2"><span>Atalhos: próxima revisão ou reposição</span><div class="chips">${PRAZOS.map(([l, de, ate]) => `<button type="button" class="chipbtn ${f.diasDe === de && f.diasAte === ate ? 'active' : ''}" data-action="prazo" data-de="${de}" data-ate="${ate}">${l}</button>`).join('')}</div></div>
    </div>
    <div id="results" style="margin-top:20px">${resultsHTML()}</div>
  </div>`;
}

function resultsHTML() {
  const list = applyFilters(state.filters, state.sort);
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  state.page = Math.min(state.page, pages);
  const slice = list.slice((state.page - 1) * PAGE, state.page * PAGE);
  const allOnPage = slice.length && slice.every(c => state.sel.has(c.id));
  const hasFilter = JSON.stringify(state.filters) !== JSON.stringify(defaultFilters());
  return `
    <div class="selbar">
      <b>${state.sel.size} ${state.sel.size === 1 ? 'selecionado' : 'selecionados'}</b>
      ${allOnPage && list.length > slice.length ? `<button class="link" data-action="select-all" data-n="${list.length}">Selecionar todos os ${list.length} do filtro</button>` : ''}
      <span class="spacer"></span>
      <button class="btn" data-action="clear">Limpar filtros e seleção</button>
      <button class="btn" data-action="save-segment" ${hasFilter ? '' : 'disabled'}>Salvar filtros como segmento</button>
      <button class="btn flame" data-action="campaign-from-sel" ${state.sel.size ? '' : 'disabled'}>Criar campanha</button>
    </div>
    <p class="sub" style="margin-bottom:10px">${plural(list.length, 'cliente encontrado', 'clientes encontrados')}</p>
    <div class="table-wrap"><table>
      <thead><tr><th><input type="checkbox" data-action="toggle-page" ${allOnPage ? 'checked' : ''} aria-label="Selecionar página"></th>
        ${sortHead('Cliente', 'name', state.sort, 'sort')}${sortHead('Telefone', 'phone', state.sort, 'sort')}${sortHead('Bairro', 'bairro', state.sort, 'sort')}${sortHead('Produto', 'product', state.sort, 'sort')}${sortHead('Última compra', 'last', state.sort, 'sort')}${sortHead('Valor pago', 'value', state.sort, 'sort', 'num')}${sortHead('Volta a cada', 'cycle', state.sort, 'sort')}${sortHead('Próxima revisão', 'next', state.sort, 'sort')}</tr></thead>
      <tbody>${slice.map(c => `
        <tr class="clickable" data-action="detail" data-id="${c.id}">
          <td><input type="checkbox" data-action="toggle-row" data-id="${c.id}" ${state.sel.has(c.id) ? 'checked' : ''} aria-label="Selecionar ${esc(c.name)}"></td>
          <td class="name">${esc(c.name)}${c.optIn ? (mesaInfo(c) ? `<small style="color:#9a6b00">${mesaInfo(c).replied ? 'Parou de responder' : 'Sem resposta'} há ${mesaInfo(c).silent}d</small>` : '') : '<small>Não quer receber mensagens</small>'}</td>
          <td style="white-space:nowrap">${fmtPhone(c.phone)}</td><td>${esc(c.bairro)}</td><td>${PRODUCTS[c.product].short}</td>
          <td>${fmtDate(lastBuy(c))}</td><td class="num">${brl(c.value)}</td>
          <td>${cycleText(c)}</td><td>${chip(c)}<small>${fmtDate(nextBuy(c))}</small></td>
        </tr>`).join('')}</tbody></table>
      ${slice.length ? '' : '<div class="empty">Nenhum cliente encontrado com esses filtros.</div>'}</div>
    <div class="pager"><span>Página ${state.page} de ${pages}</span>
      <div><button class="btn sm" data-action="page" data-d="-1" ${state.page <= 1 ? 'disabled' : ''}>Anterior</button><button class="btn sm" data-action="page" data-d="1" ${state.page >= pages ? 'disabled' : ''}>Próxima</button></div></div>`;
}
const viewClients = () => `<div class="stack">${filtersHTML()}</div>`;

/* =====================================================================
   Segmentações
   ===================================================================== */
function viewSegments() {
  const card = s => {
    const n = applyFilters(s.f).filter(c => c.optIn).length;
    return `<div class="card seg">
      <div style="display:flex;justify-content:space-between;gap:8px"><h3>${esc(s.name)}</h3>${s.custom ? '<span class="badge blue">Salvo</span>' : ''}</div>
      <div class="n">${n}</div>
      <p class="sub">${esc(s.desc || 'Segmento salvo a partir dos filtros de Clientes.')}</p>
      <div class="actions">
        <button class="btn sm" data-action="seg-view" data-id="${s.id}">Ver clientes</button>
        <button class="btn sm flame" data-action="seg-campaign" data-id="${s.id}">Criar campanha</button>
        ${s.custom ? `<button class="link danger" data-action="seg-delete" data-id="${s.id}">Excluir</button>` : ''}
      </div></div>`;
  };
  const bairros = bairroSegments().map(s => ({
    s,
    n: applyFilters(s.f).filter(c => c.optIn).length,
    soon: applyFilters({ ...s.f, diasDe: '0', diasAte: '30' }).filter(c => c.optIn).length,
  })).sort((a, b) => b.n - a.n);
  return `<div class="stack">
    <div class="notice">Os públicos se atualizam sozinhos: quando um cliente compra, a próxima revisão dele é recalculada e ele sai (ou entra) dos segmentos.</div>
    <div class="seg-grid">${[...BASE_SEGMENTS, ...state.customSegments].map(card).join('')}</div>
    <div><h2 class="section-title">Por bairro</h2><p class="sub">Bairros de Ponta Grossa, do maior para o menor. Ideal para campanhas por região.</p></div>
    <div class="seg-grid">${bairros.map(({ s, n, soon }) => `<div class="card seg">
      <h3>${esc(s.name)}</h3><div class="n">${n}</div>
      <p class="sub">${plural(soon, 'cliente', 'clientes')} com revisão ou reposição nos próximos 30 dias</p>
      <div class="actions"><button class="btn sm" data-action="seg-view" data-id="${s.id}">Ver clientes</button><button class="btn sm flame" data-action="seg-campaign" data-id="${s.id}">Criar campanha</button></div></div>`).join('')}</div>
  </div>`;
}

/* =====================================================================
   Campanhas
   ===================================================================== */
const TYPE_LABEL = { recontato: 'Recontato', auto: 'Automática', promo: 'Promoção', aniversario: 'Aniversário', aviso: 'Aviso', reativacao: 'Reativação' };
const salesOf = id => sales.filter(s => s.campaignId === id);

/* Clientes de exemplo para as prévias: alguém que está mesmo na janela do lembrete. */
const sampleOculos = () => clients.find(c => matchSituacao(c, 'auto') && !isLC(c)) || clients.find(c => !isLC(c) && !isSol(c) && matchSituacao(c, 'janela')) || clients.find(c => !isLC(c) && !isSol(c));
const sampleLentes = () => clients.find(c => matchSituacao(c, 'auto') && isLC(c)) || clients.find(c => isLC(c) && matchSituacao(c, 'janela') && daysLeft(c) > 0) || clients.find(isLC);

function autoCardHTML() {
  const a = state.auto;
  const queue = clients.filter(c => matchSituacao(c, 'auto'));
  const sampleO = sampleOculos(), sampleL = sampleLentes();
  return `<div class="card auto-card">
    <div class="card-head">
      <div><h2>Lembrete de revisão anual e reposição de lentes</h2>
        <p class="sub">A plataforma sabe quando cada cliente comprou e avisa na hora certa: revisão do grau uma vez por ano e reposição das lentes de contato antes de acabarem. Nenhum disparo manual.</p></div>
      <label class="switch" title="Ligar ou desligar"><input type="checkbox" data-auto="enabled" ${a.enabled ? 'checked' : ''}><i></i></label>
    </div>
    <div class="auto-row" style="flex-wrap:wrap">
      <label class="f" style="flex:1;min-width:180px"><span>Óculos: avisar antes de completar a revisão</span>
        <select data-auto="days">${[7, 15, 30, 45, 60].map(n => `<option value="${n}" ${a.days === n ? 'selected' : ''}>${plural(n, 'dia', 'dias')} antes</option>`).join('')}</select></label>
      <label class="f" style="flex:1;min-width:180px"><span>Lentes de contato: avisar antes de acabar</span>
        <select data-auto="daysLC">${[3, 5, 7, 10].map(n => `<option value="${n}" ${a.daysLC === n ? 'selected' : ''}>${plural(n, 'dia', 'dias')} antes</option>`).join('')}</select></label>
      <label class="f" style="flex:1;min-width:140px"><span>Horário do envio</span>
        <select data-auto="hour">${['08:00', '09:00', '10:00', '11:00', '14:00', '16:00'].map(h => `<option ${a.hour === h ? 'selected' : ''}>${h}</option>`).join('')}</select></label>
    </div>
    <div class="auto-grid">
      <div>
        <label class="f"><span>Mensagem para óculos (revisão do grau)</span><textarea data-auto="msg">${esc(a.msg)}</textarea></label>
        <div class="vars">${['{nome}', '{produto}', '{ultima_compra}', '{tempo}', '{bairro}'].map(v => `<button data-action="var" data-v="${v}" data-target="auto">${v}</button>`).join('')}</div>
        <label class="f" style="margin-top:16px"><span>Mensagem para lentes de contato (reposição)</span><textarea data-auto="msgLC">${esc(a.msgLC)}</textarea></label>
        <div class="vars">${['{nome}', '{dias}', '{ultima_compra}', '{bairro}'].map(v => `<button data-action="var" data-v="${v}" data-target="autoLC">${v}</button>`).join('')}</div>
        <p class="sub" style="margin-top:14px"><b>Como funciona o cálculo:</b> com 1 compra, usa o padrão (revisão do grau a cada 12 meses, lentes de contato a cada 3 meses). Da 2ª compra em diante, usa o intervalo real daquele cliente e se ajusta a cada nova compra. Óculos de sol ficam fora do lembrete.</p>
      </div>
      <div>
        <div class="phone"><small>Prévia óculos · ${sampleO ? esc(sampleO.name) : 'exemplo'}</small><div class="bubble" id="auto-preview">${fmtWA(fillMsg(a.msg, sampleO))}</div></div>
        <div class="phone" style="margin-top:12px"><small>Prévia lentes de contato · ${sampleL ? esc(sampleL.name) : 'exemplo'}</small><div class="bubble" id="autoLC-preview">${fmtWA(fillMsg(a.msgLC, sampleL))}</div></div>
        <p style="margin:14px 0 6px;font-weight:700">${a.enabled ? plural(queue.length, 'cliente entra', 'clientes entram') + ' na fila hoje' : 'Envio automático desligado'}</p>
        ${queue.slice(0, 5).map(c => `<div style="display:flex;justify-content:space-between;gap:10px;font-size:13px;padding:4px 0;color:var(--muted)"><span>${esc(c.name)}</span><span>${PRODUCTS[c.product].short} · ${isLC(c) ? 'lentes acabam' : 'revisão'} em ${plural(daysLeft(c), 'dia', 'dias')}</span></div>`).join('')}
      </div>
    </div>
  </div>`;
}

function recontactCardHTML() {
  const r = state.recontact;
  const queue = clients.filter(c => mesaInfo(c)?.due);
  const sample = queue[0] || clients.find(c => mesaInfo(c));
  return `<div class="card auto-card" style="border-color:#b5d9c0;background:linear-gradient(180deg,#f4fbf6,#fff 60%)">
    <div class="card-head">
      <div><h2>Recontato de quem parou de responder</h2>
        <p class="sub">Se o cliente recebe a mensagem e não responde nem volta à loja, o sistema tenta de novo, até o limite que você definir.</p></div>
      <label class="switch" title="Ligar ou desligar"><input type="checkbox" data-rc="enabled" ${r.enabled ? 'checked' : ''}><i></i></label>
    </div>
    <div class="auto-grid">
      <div>
        <div class="auto-row">
          <label class="f" style="flex:1"><span>Recontatar após</span><select data-rc="afterDays">${[1, 2, 3, 5, 7].map(n => `<option value="${n}" ${r.afterDays === n ? 'selected' : ''}>${plural(n, 'dia', 'dias')} sem resposta</option>`).join('')}</select></label>
          <label class="f" style="flex:1"><span>Máximo de mensagens por cliente</span><select data-rc="maxTries">${[2, 3, 4].map(n => `<option value="${n}" ${r.maxTries === n ? 'selected' : ''}>${n} no total</option>`).join('')}</select></label>
          <label class="f" style="flex:1"><span>Horário</span><select data-rc="hour">${['09:00', '10:00', '11:00', '14:00', '16:00'].map(h => `<option ${r.hour === h ? 'selected' : ''}>${h}</option>`).join('')}</select></label>
        </div>
        <label class="f"><span>Mensagem de recontato</span><textarea data-rc="msg">${esc(r.msg)}</textarea></label>
        <div class="vars">${['{nome}', '{produto}', '{ultima_compra}', '{bairro}'].map(v => `<button data-action="var" data-v="${v}" data-target="rc">${v}</button>`).join('')}</div>
        <p class="sub" style="margin-top:14px">Quem compra ou agenda sai da lista na hora. Quem esgota as tentativas fica marcado para você ligar ou descartar.</p>
      </div>
      <div>
        <div class="phone"><small>Prévia · ${sample ? esc(sample.name) : 'exemplo'}</small><div class="bubble" id="rc-preview">${fmtWA(fillMsg(r.msg, sample))}</div></div>
        <p style="margin:14px 0 6px;font-weight:700">${r.enabled ? plural(queue.length, 'cliente entra', 'clientes entram') + ' na fila hoje' : 'Recontato automático desligado'}</p>
        ${queue.slice(0, 4).map(c => { const m = mesaInfo(c); return `<div style="display:flex;justify-content:space-between;font-size:13px;padding:4px 0;color:var(--muted)"><span>${esc(c.name)}</span><span>${m.replied ? 'parou de responder' : 'sem resposta'} há ${m.silent}d · ${m.tries} msg</span></div>`; }).join('')}
      </div>
    </div>
  </div>`;
}

function campaignCard(c) {
  const sold = salesOf(c.id);
  const status = c.type === 'auto' ? (state.auto.enabled ? 'Ativa' : 'Desligada') : c.status;
  const bcls = { Ativa: 'green', Concluída: 'green', Processando: 'blue', Pausada: 'amber', Cancelada: 'red', Desligada: 'red' }[status];
  const k = (key, val) => `<b data-c="${c.id}" data-k="${key}">${val}</b>`;
  const live = c.status === 'Processando' && c.type !== 'auto';
  return `<div class="card" data-card="${c.id}">
    <div class="card-head" style="margin-bottom:6px">
      <div><h2>${esc(c.name)}</h2><p class="sub">Intervalo entre envios: ${c.interval[0]} a ${c.interval[1]} segundos · criada em ${fmtDate(c.created)}</p></div>
      <div class="badges"><span class="badge">${TYPE_LABEL[c.type]}</span><span class="badge ${bcls}" data-c="${c.id}" data-k="status">${status}</span></div>
    </div>
    ${live ? `<div class="progress"><i data-c="${c.id}" data-k="bar" style="width:${pct(c.enviados, c.dest)}%"></i></div>` : ''}
    <div class="camp-stats">
      <div><span>Destinatários</span>${k('dest', c.dest)}</div><div><span>Enviados</span>${k('enviados', c.enviados)}</div>
      <div><span>Entregues</span>${k('entregues', c.entregues)}</div><div><span>Lidos</span>${k('lidos', c.lidos)}</div>
      <div><span>Respondidos</span>${k('respondidos', c.respondidos)}</div><div><span>Vendas</span>${k('vendas', sold.length)}</div>
    </div>
    <div class="camp-actions">
      <button class="link" data-action="interval" data-id="${c.id}">Alterar intervalo</button>
      <button class="link" data-action="history" data-id="${c.id}">Ver histórico de mensagens</button>
      <span class="spacer"></span>
      ${c.type === 'auto' ? '' : `
        ${c.status === 'Processando' ? `<button class="btn sm" data-action="pause" data-id="${c.id}">Pausar</button>` : ''}
        ${c.status === 'Pausada' ? `<button class="btn sm" data-action="resume" data-id="${c.id}">Retomar</button>` : ''}
        ${['Processando', 'Pausada'].includes(c.status) ? `<button class="btn sm" data-action="cancel" data-id="${c.id}">Cancelar</button>` : ''}
        <button class="btn sm danger" data-action="delete-campaign" data-id="${c.id}">Excluir campanha</button>`}
    </div>
  </div>`;
}

function viewCampaigns() {
  return `<div class="stack">
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
      <p class="sub">Envios com intervalo aleatório entre mensagens, com histórico por destinatário.</p>
      <div style="display:flex;gap:10px"><button class="btn" data-action="nav" data-view="sales">Registrar vendas</button><button class="btn primary" data-action="new-campaign">${icon('plus')} Nova campanha</button></div>
    </div>
    ${autoCardHTML()}
    ${recontactCardHTML()}
    ${campaigns.map(campaignCard).join('')}
  </div>`;
}

/* =====================================================================
   Vendas
   ===================================================================== */
function viewSales() {
  const SALE_SORT = {
    date: s => +s.date, value: s => s.value, product: s => s.product,
    name: s => norm(clients.find(c => c.id === s.clientId)?.name || ''),
    bairro: s => norm(clients.find(c => c.id === s.clientId)?.bairro || ''),
    origin: s => norm(campaigns.find(c => c.id === s.campaignId)?.name || 'venda direta'),
  };
  const sm = state.salesSort.dir === 'asc' ? 1 : -1, sget = SALE_SORT[state.salesSort.key];
  const list = sales.filter(s => state.salesCampaign === '' || String(s.campaignId ?? 'direto') === state.salesCampaign)
    .sort((a, b) => sm * cmp(sget(a), sget(b)) || b.date - a.date);
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  state.salesPage = Math.min(state.salesPage, pages);
  const slice = list.slice((state.salesPage - 1) * PAGE, state.salesPage * PAGE);
  const rev = list.reduce((s, x) => s + x.value, 0);
  const attributed = list.filter(s => s.campaignId).length;
  return `<div class="stack">
    <div class="kpis">
      <div class="kpi"><span>Vendas registradas</span><strong>${list.length}</strong></div>
      <div class="kpi"><span>Receita</span><strong>${brl(rev)}</strong></div>
      <div class="kpi"><span>Ticket médio</span><strong>${brl(list.length ? rev / list.length : 0)}</strong></div>
      <div class="kpi"><span>Vieram de campanhas</span><strong>${pct(attributed, list.length)}%</strong><small>${attributed} vendas</small></div>
    </div>
    <div class="card">
      <div class="card-head"><div><h2>Registro de vendas</h2><p class="sub">Ao registrar, o histórico do cliente ganha uma compra e a próxima revisão dele é recalculada.</p></div>
        <button class="btn primary" data-action="new-sale">${icon('plus')} Registrar venda</button></div>
      <label class="f" style="max-width:420px;margin-bottom:16px"><span>Filtrar por origem</span>
        <select data-sales-filter><option value="">Todas</option><option value="direto" ${state.salesCampaign === 'direto' ? 'selected' : ''}>Venda direta (sem campanha)</option>
        ${campaigns.map(c => `<option value="${c.id}" ${state.salesCampaign === String(c.id) ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
      <div class="table-wrap"><table><thead><tr>${sortHead('Data', 'date', state.salesSort, 'sales-sort')}${sortHead('Cliente', 'name', state.salesSort, 'sales-sort')}${sortHead('Bairro', 'bairro', state.salesSort, 'sales-sort')}${sortHead('Produto', 'product', state.salesSort, 'sales-sort')}${sortHead('Valor', 'value', state.salesSort, 'sales-sort', 'num')}${sortHead('Origem', 'origin', state.salesSort, 'sales-sort')}</tr></thead>
        <tbody>${slice.map(s => {
          const c = clients.find(x => x.id === s.clientId); const camp = campaigns.find(x => x.id === s.campaignId);
          return `<tr><td>${fmtDate(s.date)}</td><td class="name">${esc(c?.name ?? '—')}<small>${c ? fmtPhone(c.phone) : ''}</small></td><td>${esc(c?.bairro ?? '')}</td><td>${PRODUCTS[s.product].short}</td><td class="num">${brl(s.value)}</td><td>${camp ? esc(camp.name) : '<span class="badge">Venda direta</span>'}</td></tr>`;
        }).join('')}</tbody></table>${slice.length ? '' : '<div class="empty">Nenhuma venda nesse filtro.</div>'}</div>
      <div class="pager"><span>${list.length} vendas · página ${state.salesPage} de ${pages}</span>
        <div><button class="btn sm" data-action="sales-page" data-d="-1" ${state.salesPage <= 1 ? 'disabled' : ''}>Anterior</button><button class="btn sm" data-action="sales-page" data-d="1" ${state.salesPage >= pages ? 'disabled' : ''}>Próxima</button></div></div>
    </div></div>`;
}

/* =====================================================================
   Novos contatos e Vendas do dia
   ===================================================================== */
const bairroOptions = sel => `<option value="">Escolher bairro…</option>${BAIRROS.map(b => `<option ${b === sel ? 'selected' : ''}>${b}</option>`).join('')}`;
const productOptions = sel => Object.entries(PRODUCTS).map(([k, p]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${p.short}</option>`).join('');

function viewNewContacts() {
  const list = contacts.slice().sort((a, b) => (!!a.bairro - !!b.bairro) || b.since - a.since);
  const missing = contacts.filter(c => !c.bairro).length, notWelcomed = contacts.filter(c => !c.welcomed).length;
  return `<div class="stack">
    <div class="notice">O sistema guarda o telefone e a primeira mensagem de quem chama no WhatsApp. Aqui você só completa o bairro e o que a pessoa procura. Quem comprar vira cliente em <b>Vendas do dia</b>.</div>
    <div class="kpis">
      <div class="kpi"><span>Novos contatos</span><strong>${contacts.length}</strong></div>
      <div class="kpi"><span>Faltam completar</span><strong>${missing}</strong><small>sem bairro</small></div>
      <div class="kpi"><span>Boas-vindas enviadas</span><strong>${contacts.length - notWelcomed}</strong><small>${notWelcomed} ainda sem mensagem inicial</small></div>
      <div class="kpi"><span>Chegaram hoje</span><strong>${contacts.filter(c => diffDays(c.since, TODAY) === 0).length}</strong></div>
    </div>
    <div class="card">
      <div class="card-head"><div><h2>Mensagem inicial</h2><p class="sub">Enviada uma vez para cada número novo. Use {nome} se quiser personalizar.</p></div>
        <button class="btn flame" data-action="welcome" data-id="all" ${notWelcomed ? '' : 'disabled'}>Enviar para quem falta (${notWelcomed})</button></div>
      <div class="auto-grid"><textarea data-welcome style="min-height:84px">${esc(state.welcomeMsg)}</textarea>
        <div class="phone"><div class="bubble" id="welcome-preview">${fmtWA(fillMsg(state.welcomeMsg))}</div></div></div>
    </div>
    <div class="card">
      <h2>Contatos que entraram pelo WhatsApp</h2>
      <div class="table-wrap" style="margin-top:14px"><table><thead><tr><th>Contato</th><th>Chegou</th><th>Primeira mensagem</th><th>Bairro</th><th>Procura</th><th>Situação</th><th></th></tr></thead><tbody>
        ${list.map(c => `<tr>
          <td><input type="text" class="cell-in" data-ct="name" data-id="${c.id}" value="${esc(c.name)}" style="min-width:130px"><small>${fmtPhone(c.phone)}</small></td>
          <td style="white-space:nowrap">${diffDays(c.since, TODAY) === 0 ? 'Hoje' : fmtDate(c.since)} · ${c.time}</td>
          <td>“${esc(c.snippet)}”</td>
          <td><select class="cell-in" data-ct="bairro" data-id="${c.id}">${bairroOptions(c.bairro)}</select></td>
          <td><select class="cell-in" data-ct="product" data-id="${c.id}">${productOptions(c.product)}</select></td>
          <td>${c.bairro ? '<span class="badge green">Completo</span>' : '<span class="badge amber">Falta bairro</span>'} ${c.welcomed ? '<span class="badge">Boas-vindas ok</span>' : ''}</td>
          <td style="white-space:nowrap">${c.welcomed ? '' : `<button class="btn sm" data-action="welcome" data-id="${c.id}">Enviar boas-vindas</button> `}<button class="link danger" data-action="ignore-contact" data-id="${c.id}">Não é cliente</button></td></tr>`).join('')}
      </tbody></table>${list.length ? '' : '<div class="empty">Nenhum contato novo. Tudo organizado. 🎉</div>'}</div>
    </div>
  </div>`;
}

const sdSummary = () => {
  const rows = todayChats.filter(ch => state.sdSel.has(ch.id));
  return { n: rows.length, total: rows.reduce((s, ch) => s + (+ch.value || 0), 0) };
};
function updateSD() {
  const { n, total } = sdSummary(), b = $('#sd-confirm');
  if (b) { b.disabled = !n; b.textContent = n ? `Confirmar ${plural(n, 'venda', 'vendas')} · ${brl(total)}` : 'Confirmar vendas'; }
}

function viewDaily() {
  const doneToday = sales.filter(s => diffDays(s.date, TODAY) === 0);
  const { n, total } = sdSummary();
  return `<div class="stack">
    <div class="notice">O sistema escuta as conversas do WhatsApp conectado e lista quem falou hoje. <b>Marque só quem comprou</b> e confirme. Nada é registrado sem a sua confirmação.</div>
    <div class="kpis">
      <div class="kpi"><span>Aguardando confirmação</span><strong>${todayChats.length}</strong><small>conversas de hoje</small></div>
      <div class="kpi"><span>Vendas confirmadas hoje</span><strong>${doneToday.length}</strong></div>
      <div class="kpi"><span>Receita de hoje</span><strong>${brl(doneToday.reduce((s, x) => s + x.value, 0))}</strong></div>
      <div class="kpi"><span>Selecionadas agora</span><strong>${n}</strong><small>${brl(total)}</small></div>
    </div>
    <div class="card">
      <div class="card-head"><div><h2>Quem conversou hoje</h2><p class="sub">Produto e valor já vêm preenchidos pela última compra. Ajuste só se for diferente.</p></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-action="sd-all" ${todayChats.length ? '' : 'disabled'}>Selecionar todos</button><button class="btn" data-action="sd-none">Limpar</button>
          <button class="btn primary" id="sd-confirm" data-action="sd-confirm" ${n ? '' : 'disabled'}>${n ? `Confirmar ${plural(n, 'venda', 'vendas')} · ${brl(total)}` : 'Confirmar vendas'}</button></div></div>
      <div class="table-wrap"><table><thead><tr><th></th><th>Contato</th><th>Última mensagem</th><th>Bairro</th><th>Produto</th><th>Valor (R$)</th><th>Origem</th><th></th></tr></thead><tbody>
        ${todayChats.map(ch => {
          const c = ch.clientId ? clientOf(ch) : null, ct = ch.contactId ? contactOf(ch) : null;
          const origin = c ? originOf(c) : null;
          const warn = ct && !ct.bairro && state.sdSel.has(ch.id);
          return `<tr class="${warn ? 'warn' : ''}">
            <td><input type="checkbox" data-action="sd-toggle" data-id="${ch.id}" ${state.sdSel.has(ch.id) ? 'checked' : ''} aria-label="Confirmar venda"></td>
            <td class="name" style="color:var(--ink)">${esc((c || ct).name)} ${ct ? '<span class="badge blue">Novo</span>' : ''}<small>${fmtPhone((c || ct).phone)}</small></td>
            <td style="white-space:nowrap"><b>${ch.time}</b><small>“${esc(ch.snippet)}”</small></td>
            <td>${c ? esc(c.bairro) : `<select class="cell-in" data-sd="bairro" data-id="${ch.id}">${bairroOptions(ct.bairro)}</select>`}</td>
            <td><select class="cell-in" data-sd="product" data-id="${ch.id}">${productOptions(ch.product)}</select></td>
            <td><input type="number" step="0.01" class="cell-in" data-sd="value" data-id="${ch.id}" value="${ch.value}" style="width:92px"></td>
            <td>${origin ? `<span class="badge green" title="Respondeu a esta mensagem">${esc(origin.name)}</span>` : '<span class="badge">Venda direta</span>'}</td>
            <td><button class="link danger" data-action="sd-dismiss" data-id="${ch.id}">Não comprou</button></td></tr>`;
        }).join('')}
      </tbody></table>${todayChats.length ? '' : '<div class="empty">Nada para confirmar agora. Novas conversas aparecem aqui. 🎉</div>'}</div>
      <p class="err" id="sd-err"></p>
    </div>
  </div>`;
}

function confirmDaily() {
  const rows = todayChats.filter(ch => state.sdSel.has(ch.id));
  if (!rows.length) return;
  const noBairro = rows.find(ch => ch.contactId && !contactOf(ch).bairro);
  if (noBairro) { $('#sd-err').textContent = `Escolha o bairro de ${contactOf(noBairro).name} antes de confirmar.`; return; }
  if (rows.some(ch => !(+ch.value > 0))) { $('#sd-err').textContent = 'Há uma venda sem valor. Confira a coluna Valor.'; return; }
  let total = 0, novos = 0;
  rows.forEach(ch => {
    const value = +ch.value;
    let c, origin = null;
    if (ch.clientId) {
      c = clientOf(ch); origin = originOf(c);
      c.history.push(TODAY); c.history.sort((a, b) => a - b);
      c.product = ch.product; c.value = value; c.orders++; c.contacted = false; c.contact = null;
    } else {
      const ct = contactOf(ch);
      c = makeClient({ name: ct.name, phone: ct.phone, bairro: ct.bairro, product: ch.product, history: [TODAY], value, orders: 1 });
      clients.unshift(c); contacts.splice(contacts.indexOf(ct), 1); novos++;
    }
    sales.unshift({ id: nextSaleId++, clientId: c.id, date: TODAY, product: ch.product, value, campaignId: origin ? origin.id : null });
    todayChats.splice(todayChats.indexOf(ch), 1); state.sdSel.delete(ch.id); total += value;
  });
  render();
  toast(`${plural(rows.length, 'venda confirmada', 'vendas confirmadas')} · ${brl(total)}${novos ? ` · ${plural(novos, 'novo cliente', 'novos clientes')}` : ''}`);
}

/* =====================================================================
   WhatsApp
   ===================================================================== */
function qrSVG() {
  const n = 25, r = mulberry32(Math.floor(Math.random() * 9999));
  const finder = (x, y) => `<rect x="${x}" y="${y}" width="7" height="7" fill="#111"/><rect x="${x + 1}" y="${y + 1}" width="5" height="5" fill="#fff"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" fill="#111"/>`;
  let cells = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if ((x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9)) continue;
    if (r() > 0.52) cells += `<rect x="${x}" y="${y}" width="1" height="1" fill="#111"/>`;
  }
  return `<svg class="qr" viewBox="-1 -1 ${n + 2} ${n + 2}"><rect x="-1" y="-1" width="${n + 2}" height="${n + 2}" fill="#fff"/>${cells}${finder(0, 0)}${finder(n - 7, 0)}${finder(0, n - 7)}</svg>`;
}
function viewWhatsApp() {
  const w = state.wa;
  const sentToday = 47;
  return `<div class="wa-layout">
    <div class="card">
      <h2>Conectar seu WhatsApp</h2><p class="sub">Conecte ou reconecte o número usado nas suas campanhas.</p>
      <label class="f" style="margin-top:16px"><span>Instância</span><select><option>WhatsApp Ótica Exemplo</option></select></label>
      <div class="status-line ${w.connected ? '' : 'off'}"><i></i>${w.connected ? 'Conectado · +55 42 99***-**21' : w.qr ? 'Aguardando leitura do QR Code…' : 'Desconectado'}</div>
      ${w.connected ? `<p class="sub">Mensagens enviadas hoje: <b>${sentToday}</b> · intervalo aleatório de 15 a 30 s entre envios.</p>
        <div style="margin-top:16px"><button class="btn danger" data-action="wa-disconnect">Desconectar</button></div>`
      : w.qr ? `${qrSVG()}<p class="sub">No celular, abra o WhatsApp → Aparelhos conectados → Conectar um aparelho e escaneie o QR Code.</p>
        <div style="margin-top:14px;display:flex;gap:10px"><button class="btn primary" data-action="wa-confirm">Simular leitura do QR</button><button class="btn" data-action="wa-cancel">Cancelar</button></div>`
      : `<p class="sub" style="margin:8px 0 16px">Nenhum envio será feito enquanto o WhatsApp estiver desconectado.</p><button class="btn primary" data-action="wa-connect">Conectar WhatsApp</button>`}
    </div>
    <div class="card"><h2>Para o número não ser bloqueado</h2>
      <ul class="tips"><li><b>Intervalo entre mensagens:</b> a plataforma sorteia de 15 a 30 segundos para parecer envio humano.</li>
        <li><b>Só quem aceitou:</b> clientes marcados como “não quer receber” ficam fora de qualquer disparo.</li>
        <li><b>Mensagem com nome e contexto:</b> use <code>{nome}</code> e <code>{produto}</code>. Evite o mesmo texto genérico para todos.</li>
        <li><b>Respostas voltam para você:</b> quem responde “SIM” aparece como retorno para a equipe agendar o exame ou separar o pedido.</li></ul>
    </div></div>`;
}

/* =====================================================================
   Roteamento / render
   ===================================================================== */
function render() {
  renderChrome();
  const views = { overview: viewOverview, daily: viewDaily, newcontacts: viewNewContacts, clients: viewClients, import: viewImport, segments: viewSegments, campaigns: viewCampaigns, sales: viewSales, whatsapp: viewWhatsApp };
  $('#content').innerHTML = views[state.view]();
}
function go(view) { state.view = view; render(); window.scrollTo({ top: 0 }); }
function refreshResults() { const r = $('#results'); if (r) r.innerHTML = resultsHTML(); }

/* =====================================================================
   Modal e toast
   ===================================================================== */
const modalEl = $('#modal');
function openModal(title, body, wide = false) {
  modalEl.className = wide ? 'wide' : '';
  modalEl.innerHTML = `<div class="m-head"><h2>${title}</h2><button class="m-x" data-action="close" aria-label="Fechar">×</button></div><div class="m-body">${body}</div>`;
  if (!modalEl.open) modalEl.showModal();
}
const closeModal = () => modalEl.open && modalEl.close();
modalEl.addEventListener('click', e => { if (e.target === modalEl) closeModal(); });
let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}

/* ---- ficha do cliente ---- */
function openDetail(id) {
  const c = clients.find(x => x.id === id); if (!c) return;
  const ci = cycleInfo(c), d = daysLeft(c), lc = isLC(c), sol = isSol(c);
  const hist = c.history.slice().reverse().map((h, i, arr) => {
    const prev = arr[i + 1];
    return `<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #eef1f6"><span>${fmtDate(h)}</span><span class="sub">${prev ? `${fmtSpan(diffDays(h, prev))} depois da anterior` : 'primeira compra registrada'}</span></div>`;
  }).join('');
  const headline = isInactive(c) ? `Sem comprar há ${fmtSpan(sinceLast(c))}`
    : d < 0 ? (lc ? `As lentes acabaram há ${fmtSpan(-d)}` : sol ? `Passou ${fmtSpan(-d)} da troca prevista` : `Receita vencida há ${fmtSpan(-d)}`)
    : d === 0 ? (lc ? 'As lentes acabam hoje' : 'Revisão prevista para hoje')
    : (lc ? `Faltam ${plural(d, 'dia', 'dias')} para acabar as lentes` : sol ? `Troca prevista em ${fmtSpan(d)}` : `Revisão do grau em ${fmtSpan(d)}`);
  const soon = d <= winOf(c);
  const m = mesaInfo(c);
  const mesaBlock = m ? `<div class="notice" style="background:var(--amber-soft);color:#7a5200;margin-top:12px"><b>${m.replied ? 'Respondeu e parou de responder' : 'Nunca respondeu'} há ${plural(m.silent, 'dia', 'dias')}</b><br>${esc(c.contact.kind)} em ${fmtDate(c.contact.date)} · ${plural(m.tries, 'mensagem enviada', 'mensagens enviadas')} · potencial de ${brl(c.value)}.
      <br><small>${m.exhausted ? 'Tentativas esgotadas: vale ligar ou descartar.' : m.due ? 'Já pode recontatar.' : `Próximo recontato sugerido em ${plural(state.recontact.afterDays - m.silent, 'dia', 'dias')}.`}</small></div>` : '';
  openModal(esc(c.name), `
    <div class="notice" style="background:${soon ? 'var(--flame-soft)' : 'var(--blue-soft)'};color:${soon ? '#a8470a' : '#1d4a45'}">
      <b style="font-size:16px">${headline}</b><br>Volta a cada <b>${fmtSpan(ci.days)}</b> · ${d < 0 ? 'deveria ter voltado em' : `próxima ${lc ? 'reposição' : sol ? 'troca' : 'revisão'} em`} <b>${fmtDate(nextBuy(c))}</b>.
      ${ci.est ? `<br><small>Ainda com 1 compra: usando o padrão de ${fmtSpan(PRODUCTS[c.product].cycle)} para ${PRODUCTS[c.product].nome}. A partir da 2ª compra, o cálculo passa a ser deste cliente.</small>` : `<br><small>Média calculada com ${ci.n} compras registradas.</small>`}
    </div>
    ${mesaBlock}
    <div class="detail-grid" style="margin:18px 0">
      <div><small>Telefone</small><b>${fmtPhone(c.phone)}</b></div><div><small>Bairro</small><b>${esc(c.bairro)}</b></div>
      <div><small>Produto</small><b>${PRODUCTS[c.product].label}</b></div><div><small>Última compra</small><b>${fmtDate(lastBuy(c))} · ${brl(c.value)}</b></div>
      <div><small>Aniversário</small><b>${fmtBirth(c.birth)}${isAniver(c) ? ' 🎉' : ''}</b></div><div><small>Mensagens</small><b>${c.optIn ? 'Aceita receber' : 'Não quer receber'}</b></div>
    </div>
    <h3 style="font-size:15px;margin-bottom:6px">Histórico de compras</h3>${hist}
    <div class="m-foot">
      <button class="btn" data-action="mark-contacted" data-id="${c.id}" ${c.contacted ? 'disabled' : ''}>${c.contacted ? 'Já contatado' : 'Marcar como contatado'}</button>
      <button class="btn" data-action="send-now" data-id="${c.id}" ${c.optIn ? '' : 'disabled'}>Enviar lembrete agora</button>
      ${m ? `<button class="btn" data-action="close-lead" data-id="${c.id}">Descartar</button><button class="btn flame" data-action="recontact-now" data-id="${c.id}">Recontatar agora</button>` : ''}
      <button class="btn primary" data-action="new-sale" data-id="${c.id}">Registrar venda</button>
    </div>`);
}

const parseBirth = s => {
  const m = String(s || '').trim().match(/^(\d{1,2})\/(\d{1,2})/);
  if (!m || +m[1] < 1 || +m[1] > 31 || +m[2] < 1 || +m[2] > 12) return null;
  return { d: +m[1], m: +m[2] - 1 };
};
const parseProduct = s => {
  const n = norm(s);
  if (!n) return 'GRAU';
  if (n.includes('multi') || n.includes('progressiv')) return 'MULTI';
  if (n.includes('contato') || n === 'lc') return 'LC';
  if (n.includes('sol')) return 'SOL';
  return 'GRAU';
};

/* ---- novo cliente ---- */
function openNewClient() {
  openModal('Novo cliente', `<form id="f-client" class="form-grid">
    <label class="f full"><span>Nome</span><input type="text" name="name" required></label>
    <label class="f"><span>Telefone (com DDD)</span><input type="tel" name="phone" placeholder="(42) 99999-9999" required></label>
    <label class="f"><span>Bairro</span><input type="text" name="bairro" list="bairros" required><datalist id="bairros">${BAIRROS.map(b => `<option value="${b}">`).join('')}</datalist></label>
    <label class="f"><span>O que comprou</span><select name="product">${Object.entries(PRODUCTS).map(([k, p]) => `<option value="${k}">${p.label}</option>`).join('')}</select></label>
    <label class="f"><span>Valor pago (R$)</span><input type="number" name="value" step="0.01" value="690" required></label>
    <label class="f"><span>Data da compra</span><input type="date" name="date" value="${toISO(TODAY)}" max="${toISO(TODAY)}" required></label>
    <label class="f"><span>Aniversário (dia/mês)</span><input type="text" name="birth" placeholder="15/08"></label>
    <label class="f full" style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="optIn" checked> <span style="margin:0">Aceita receber mensagens</span></label>
    <p class="err full" id="f-err"></p>
    <div class="m-foot full" style="margin:0"><button type="button" class="btn" data-action="close">Cancelar</button><button class="btn primary">Cadastrar</button></div></form>`);
  const form = $('#f-client');
  form.product.onchange = () => { form.value.value = PRODUCTS[form.product.value].price; };
  form.onsubmit = e => {
    e.preventDefault();
    const f = new FormData(e.target), phone = normalizePhone(f.get('phone')), date = parseDate(f.get('date'));
    if (!phone) return ($('#f-err').textContent = 'Telefone inválido. Use DDD + número.');
    if (clients.some(c => c.phone === phone)) return ($('#f-err').textContent = 'Já existe um cliente com esse telefone.');
    if (!date) return ($('#f-err').textContent = 'Data inválida.');
    clients.unshift(makeClient({ name: f.get('name').trim(), phone, bairro: f.get('bairro').trim(), product: f.get('product'), history: [date], value: +f.get('value'), optIn: !!f.get('optIn'), birth: parseBirth(f.get('birth')) }));
    closeModal(); toast('Cliente cadastrado'); state.view === 'clients' ? refreshResults() : go('clients');
  };
}

/* ---- importar contatos ---- */
const CSV_HEAD = 'nome;telefone;bairro;produto;data da ultima compra;valor;aniversario;historico de compras';
const CSV_TEMPLATE = `${CSV_HEAD}\nMaria Souza;(42) 99123-4567;Centro;Óculos de grau;12/03/2026;890;15/08;20/02/2025\nJoão Lima;42 99876-5432;Oficinas;Lente de contato;02/10/2026;240;03/11;02/07/2026|01/04/2026\n`;
const importLog = [
  { file: 'clientes-sistema-otica.xlsx', date: addDays(TODAY, -12), ok: 846, bad: 21 },
  { file: 'contatos-whatsapp.csv', date: addDays(TODAY, -30), ok: 312, bad: 9 },
];

function sampleCSV() {
  const f = n => fmtDate(addDays(TODAY, -n));
  const rows = [
    ['Dona Cida Ramos', '42 99211-3345', 'Centro', 'Multifocal', f(340), '1890', '12/04', f(720)],
    ['Seu Valdir Kloster', '(42) 99870-1122', 'Oficinas', 'Óculos de grau', f(372), '790', '03/12', `${f(1100)}|${f(735)}`],
    ['Joana Martins', '42 99654-0098', 'Órfãs', 'Lente de contato', f(84), '240', '22/07', `${f(170)}|${f(262)}`],
    ['Cláudio Reis', '(42) 99312-7788', 'Jardim Carvalho', 'Óculos de sol', f(200), '480', '', ''],
    ['Lúcia Ferraz', '42 98877-6655', 'Boa Vista', 'Multifocal', f(25), '2350', '30/01', f(400)],
    ['Marcos Paulo', '42 99445-8812', 'Ronda', 'Óculos de grau', f(410), '650', '', ''],
    ['Beatriz Schmidt', '(42) 99100-2233', 'Uvaranas', 'Lente de contato', f(60), '260', '', f(150)],
    ['Renato Wolff', '42 99301-7766', 'Nova Rússia', 'Óculos de grau', f(150), '990', '17/09', ''],
    ['Ivone Barros', '6599', 'Contorno', 'Óculos de grau', f(100), '690', '', ''],
    ['Paulo Henrique', '(42) 99001-4455', 'Neves', 'Multifocal', '31/02/2026', '1500', '', ''],
  ];
  return `${CSV_HEAD}\n` + rows.map(r => r.join(';')).join('\n');
}

function parseSheetText(text) {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter(l => l.replace(/[;,\s]/g, ''));
  if (lines.length < 2) return [];
  const delim = (lines[0].match(/;/g) || []).length >= (lines[0].match(/,/g) || []).length ? ';' : ',';
  const head = lines[0].split(delim).map(norm);
  const col = (...names) => head.findIndex(h => names.some(n => h.includes(n)));
  let date = col('ultima'); if (date < 0) date = head.findIndex(h => h.includes('data') && !h.includes('nasc'));
  const ix = { name: col('nome'), phone: col('telefone', 'whatsapp', 'celular'), bairro: col('bairro'), product: col('produto', 'tipo', 'comprou'), date, value: col('valor', 'pagou'), birth: col('aniversario', 'nascimento'), hist: col('historico') };
  const seen = new Set();
  return lines.slice(1).map(l => {
    const p = l.split(delim).map(x => x.trim().replace(/^"|"$/g, ''));
    const get = i => (i >= 0 ? p[i] || '' : '');
    const name = get(ix.name), phoneRaw = get(ix.phone), phone = normalizePhone(phoneRaw), last = parseDate(get(ix.date));
    const hist = get(ix.hist).split('|').map(parseDate).filter(Boolean);
    const reason = !name ? 'Nome ausente' : !phone ? 'Telefone inválido' : !last ? 'Data da compra inválida'
      : (clients.some(c => c.phone === phone) || seen.has(phone)) ? 'Telefone já cadastrado' : '';
    if (phone) seen.add(phone);
    const product = parseProduct(get(ix.product));
    const value = parseFloat(get(ix.value).replace(/[^\d,.-]/g, '').replace(',', '.')) || PRODUCTS[product].price;
    return { name, phoneRaw, phone, bairro: get(ix.bairro), product, dateRaw: get(ix.date), last, hist, value, birth: parseBirth(get(ix.birth)), reason };
  });
}

async function handleFile(file) {
  try {
    let text;
    if (/\.xlsx?$/i.test(file.name)) {
      if (typeof XLSX === 'undefined') return toast('Para ler Excel é preciso internet. Salve como CSV e tente de novo.');
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
      text = XLSX.utils.sheet_to_csv(wb.Sheets[wb.SheetNames[0]], { FS: ';', dateNF: 'dd/mm/yyyy' });
    } else text = await file.text();
    const rows = parseSheetText(text);
    if (!rows.length) return toast('Não encontrei linhas nessa planilha. Confira o cabeçalho.');
    state.pending = { file: file.name, rows };
    render();
    $('#preview')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) { toast('Não consegui ler esse arquivo.'); }
}

function commitRows(p) {
  let ok = 0, bad = 0;
  p.rows.forEach(r => {
    if (r.reason) bad++;
    else {
      clients.unshift(makeClient({ name: r.name, phone: r.phone, bairro: r.bairro || 'Sem bairro', product: r.product, history: [...r.hist, r.last], value: r.value, birth: r.birth }));
      ok++;
    }
  });
  importLog.unshift({ file: p.file, date: TODAY, ok, bad });
  return { ok, bad };
}

function previewHTML(p) {
  const okN = p.rows.filter(r => !r.reason).length, badN = p.rows.length - okN;
  const withCycle = p.rows.filter(r => !r.reason && r.hist.length >= 1).length;
  const due = p.rows.filter(r => !r.reason && diffDays(addDays(r.last, PRODUCTS[r.product].cycle), TODAY) <= 30).length;
  return `<div class="card" id="preview" style="border-color:#9fd0c8">
    <div class="card-head"><div><h2>Conferir antes de importar</h2><p class="sub">Arquivo <b>${esc(p.file)}</b> · ${plural(p.rows.length, 'linha', 'linhas')}</p></div>
      <div class="badges"><span class="badge green">${okN} prontos</span>${badN ? `<span class="badge red">${badN} com erro</span>` : ''}${withCycle ? `<span class="badge blue">${withCycle} já com histórico</span>` : ''}${due ? `<span class="badge amber">${due} já na hora de voltar</span>` : ''}</div></div>
    <div class="table-wrap"><table><thead><tr><th>Nome</th><th>Telefone</th><th>Bairro</th><th>Produto</th><th>Última compra</th><th>Compras antigas</th><th>Aniversário</th><th class="num">Valor</th><th>Situação</th></tr></thead><tbody>
      ${p.rows.slice(0, 10).map(r => `<tr><td class="name">${esc(r.name || '—')}</td><td style="white-space:nowrap">${r.phone ? fmtPhone(r.phone) : esc(r.phoneRaw || '—')}</td><td>${esc(r.bairro || '—')}</td><td>${PRODUCTS[r.product].short}</td>
        <td>${r.last ? fmtDate(r.last) : esc(r.dateRaw || '—')}</td><td>${r.hist.length || '—'}</td><td>${fmtBirth(r.birth)}</td><td class="num">${brl(r.value)}</td>
        <td>${r.reason ? `<span class="badge red">${esc(r.reason)}</span>` : '<span class="badge green">Pronto</span>'}</td></tr>`).join('')}
    </tbody></table></div>
    ${p.rows.length > 10 ? `<p class="sub" style="margin-top:8px">Mostrando 10 de ${p.rows.length} linhas.</p>` : ''}
    <p class="sub" style="margin-top:10px">Linhas com erro <b>não são importadas</b>. Corrija na planilha e envie de novo.</p>
    <div class="m-foot"><button class="btn" data-action="cancel-import">Cancelar</button><button class="btn primary" data-action="confirm-import" ${okN ? '' : 'disabled'}>Importar ${plural(okN, 'contato', 'contatos')}</button></div>
  </div>`;
}

function viewImport() {
  return `<div class="stack">
    ${state.pending ? previewHTML(state.pending) : ''}
    <div class="card">
      <h2>Traga a base de clientes da ótica</h2>
      <p class="sub">Planilha do Excel ou CSV exportada do sistema da ótica, da agenda do WhatsApp ou de um caderno digitalizado.</p>
      <div class="steps">
        <div class="step"><b class="n">1</b><p><b>Baixe o modelo</b></p><p class="sub">Ou use a planilha do seu sistema: as colunas são reconhecidas pelo nome.</p></div>
        <div class="step"><b class="n">2</b><p><b>Preencha os dados</b></p><p class="sub">Nome, telefone, o que comprou e quando. Aniversário é opcional.</p></div>
        <div class="step"><b class="n">3</b><p><b>Envie e confira</b></p><p class="sub">Você vê tudo antes de importar. Erros ficam separados para corrigir.</p></div>
      </div>
      <label class="dropzone big" for="csv-file">
        <svg class="ic" viewBox="0 0 24 24" style="width:34px;height:34px;color:var(--blue)">${ICONS.upload}</svg>
        <p style="font-weight:700;color:var(--ink);margin-top:8px">Arraste a planilha aqui ou clique para escolher</p>
        <p class="sub">Aceita .xlsx, .xls e .csv</p>
        <input type="file" id="csv-file" accept=".csv,.xlsx,.xls,text/csv" hidden>
      </label>
      <div style="display:flex;gap:10px;margin-top:16px;flex-wrap:wrap">
        <button class="btn" data-action="template">Baixar modelo (CSV)</button>
        <button class="btn" data-action="pick-sample">Usar planilha de exemplo</button>
      </div>
    </div>
    <div class="grid-eq">
      <div class="card"><h2>Colunas da planilha</h2><p class="sub">Os nomes podem variar um pouco (ex.: “celular”, “whatsapp”, “data de nascimento”).</p>
        <div class="table-wrap" style="margin-top:12px"><table><thead><tr><th>Coluna</th><th>Obrigatória</th><th>Exemplo</th></tr></thead><tbody>
          <tr><td><b>nome</b></td><td><span class="badge green">Sim</span></td><td>Maria Souza</td></tr>
          <tr><td><b>telefone</b></td><td><span class="badge green">Sim</span></td><td>(42) 99123-4567</td></tr>
          <tr><td><b>data da ultima compra</b></td><td><span class="badge green">Sim</span></td><td>12/03/2026</td></tr>
          <tr><td><b>produto</b></td><td><span class="badge">Recomendado</span></td><td>Óculos de grau, Multifocal, Lente de contato, Óculos de sol</td></tr>
          <tr><td><b>valor</b></td><td><span class="badge">Recomendado</span></td><td>890,00</td></tr>
          <tr><td><b>bairro</b></td><td><span class="badge">Recomendado</span></td><td>Centro</td></tr>
          <tr><td><b>aniversario</b></td><td><span class="badge blue">Opcional</span></td><td>15/08</td></tr>
          <tr><td><b>historico de compras</b></td><td><span class="badge blue">Opcional</span></td><td>20/02/2025|10/03/2024</td></tr>
        </tbody></table></div>
        <p class="sub" style="margin-top:12px"><b>Dica:</b> se tiver as datas das compras antigas, coloque em “historico de compras” separadas por <code>|</code>. Assim o sistema já calcula de quanto em quanto tempo cada cliente volta. Sem a coluna produto, o cliente entra como óculos de grau (revisão anual).</p></div>
      <div class="card"><h2>Importações anteriores</h2><p class="sub">Histórico de planilhas enviadas.</p>
        <div class="table-wrap" style="margin-top:12px"><table><thead><tr><th>Arquivo</th><th>Data</th><th class="num">Importados</th><th class="num">Erros</th></tr></thead><tbody>
          ${importLog.map(l => `<tr><td class="name" style="color:var(--ink)">${esc(l.file)}</td><td>${fmtDate(l.date)}</td><td class="num">${l.ok}</td><td class="num">${l.bad ? `<span class="badge red">${l.bad}</span>` : '0'}</td></tr>`).join('')}
        </tbody></table></div></div>
    </div>
  </div>`;
}

/* ---- registrar venda ---- */
function openNewSale(clientId) {
  const pre = clients.find(c => c.id === clientId);
  openModal('Registrar venda', `<form id="f-sale" class="form-grid">
    <label class="f full"><span>Cliente (nome ou telefone)</span><input type="text" name="client" list="client-list" autocomplete="off" required value="${pre ? esc(pre.name + ' — ' + fmtPhone(pre.phone)) : ''}">
      <datalist id="client-list">${clients.map(c => `<option value="${esc(c.name + ' — ' + fmtPhone(c.phone))}">`).join('')}</datalist></label>
    <label class="f"><span>Produto</span><select name="product">${Object.entries(PRODUCTS).map(([k, p]) => `<option value="${k}" ${pre && pre.product === k ? 'selected' : ''}>${p.label}</option>`).join('')}</select></label>
    <label class="f"><span>Valor (R$)</span><input type="number" step="0.01" name="value" value="${pre ? pre.value : 690}" required></label>
    <label class="f"><span>Data da venda</span><input type="date" name="date" value="${toISO(TODAY)}" max="${toISO(TODAY)}" required></label>
    <label class="f"><span>Veio de qual campanha?</span><select name="campaign"><option value="">Venda direta (sem campanha)</option>${campaigns.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label>
    <p class="err full" id="f-err"></p>
    <div class="m-foot full" style="margin:0"><button type="button" class="btn" data-action="close">Cancelar</button><button class="btn primary">Registrar venda</button></div></form>`);
  $('#f-sale').onsubmit = e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const c = clients.find(x => esc(x.name + ' — ' + fmtPhone(x.phone)) === esc(f.get('client')));
    if (!c) return ($('#f-err').textContent = 'Escolha um cliente da lista.');
    const date = parseDate(f.get('date'));
    if (!date) return ($('#f-err').textContent = 'Data inválida.');
    const before = cycleInfo(c);
    c.history.push(date); c.history.sort((a, b) => a - b);
    c.product = f.get('product'); c.value = +f.get('value'); c.orders++; c.contacted = false; c.contact = null;
    sales.unshift({ id: nextSaleId++, clientId: c.id, date, product: c.product, value: c.value, campaignId: f.get('campaign') ? +f.get('campaign') : null });
    sales.sort((a, b) => b.date - a.date);
    const after = cycleInfo(c);
    closeModal();
    toast(`Venda registrada. Próxima ${isLC(c) ? 'reposição' : 'revisão'} de ${c.name.split(' ')[0]} em ${fmtDate(nextBuy(c))}${before.days !== after.days || before.est !== after.est ? ' (ciclo recalculado)' : ''}.`);
    render();
  };
}

/* ---- campanha nova ---- */
function convRate() {
  const dest = campaigns.reduce((s, c) => s + c.dest, 0), sold = campaigns.reduce((s, c) => s + salesOf(c.id).length, 0);
  return dest ? sold / dest : 0;
}

function audiences() {
  const list = [];
  if (state.sel.size) list.push({ key: 'sel', label: `Clientes selecionados (${state.sel.size})`, ids: [...state.sel] });
  const due = clients.filter(c => mesaInfo(c)?.due).map(c => c.id);
  if (due.length) list.push({ key: 'recontato', label: `Clientes sem resposta prontos para recontato (${due.length})`, ids: due });
  allSegments().forEach(s => list.push({ key: s.id, label: s.label || s.name, ids: applyFilters(s.f).map(c => c.id) }));
  list.push({ key: 'all', label: 'Toda a base', ids: clients.map(c => c.id) });
  return list.map(a => {
    const ids = a.ids.filter(id => clients.find(c => c.id === id)?.optIn);
    return { ...a, ids, total: ids.reduce((s, id) => s + clients.find(c => c.id === id).value, 0) };
  });
}
function openNewCampaign(preKey, preset = {}) {
  const auds = audiences();
  const key = preKey && auds.some(a => a.key === preKey) ? preKey : auds[0].key;
  openModal('Nova campanha', `<form id="f-camp" class="form-grid">
    <label class="f full"><span>Nome da campanha</span><input type="text" name="name" placeholder="Ex.: Semana do Óculos" value="${esc(preset.name || '')}" required></label>
    <div class="f full"><span style="display:block;margin-bottom:6px">Tipo</span><div class="radio-row">
      ${[['promo', 'Promoção'], ['aniversario', 'Aniversário'], ['aviso', 'Aviso / comunicado'], ['recontato', 'Recontato']].map(([v, l], i) => `<label><input type="radio" name="type" value="${v}" ${(preset.type ? preset.type === v : i === 0) ? 'checked' : ''}>${l}</label>`).join('')}</div></div>
    <label class="f"><span>Público</span><select name="aud">${auds.map(a => `<option value="${a.key}" ${a.key === key ? 'selected' : ''}>${esc(a.label)} · ${brl(a.total)}</option>`).join('')}</select></label>
    <label class="f"><span>Intervalo entre envios</span><select name="interval"><option value="15,30">15 a 30 segundos</option><option value="30,60">30 a 60 segundos</option><option value="60,120">1 a 2 minutos</option></select></label>
    <div class="aud-box full" id="aud-count"></div>
    <div class="full"><label class="f"><span>Mensagem</span><textarea name="msg" required placeholder="Olá, {nome}! ...">${esc(preset.msg || '')}</textarea></label>
      <div class="vars">${['{nome}', '{produto}', '{ultima_compra}', '{tempo}', '{bairro}'].map(v => `<button type="button" data-action="var" data-v="${v}" data-target="camp">${v}</button>`).join('')}</div></div>
    <div class="full"><div class="phone"><small>Prévia</small><div class="bubble" id="camp-preview">Digite a mensagem…</div></div></div>
    <p class="err full" id="f-err"></p>
    <div class="m-foot full" style="margin:0"><button type="button" class="btn" data-action="close">Cancelar</button><button class="btn flame">Iniciar disparo</button></div></form>`, true);
  const form = $('#f-camp');
  const upd = () => {
    const a = audiences().find(x => x.key === form.aud.value);
    const rate = convRate();
    $('#aud-count').innerHTML = `<div><b>${plural(a.ids.length, 'cliente', 'clientes')}</b> vão receber <span class="sub">(quem não aceita mensagens fica de fora)</span></div>
      <div class="aud-money"><div><span>Potencial de venda</span><strong>${brl(a.total)}</strong><small>se todos comprarem, pelo último valor pago</small></div>
      ${rate ? `<div><span>Estimativa realista</span><strong>${brl(a.total * rate)}</strong><small>com ${Math.round(rate * 100)}% de conversão das campanhas anteriores</small></div>` : ''}</div>`;
    const sample = clients.find(c => c.id === a.ids[0]);
    $('#camp-preview').innerHTML = form.msg.value.trim() ? fmtWA(fillMsg(form.msg.value, sample)) : 'Digite a mensagem…';
  };
  form.aud.onchange = upd; form.msg.oninput = upd; upd();
  form.onsubmit = e => {
    e.preventDefault();
    const a = audiences().find(x => x.key === form.aud.value);
    if (!a.ids.length) return ($('#f-err').textContent = 'Esse público não tem clientes aptos a receber.');
    const iv = form.interval.value.split(',').map(Number);
    campaigns.unshift({ id: nextCampaignId++, type: form.type.value, name: form.name.value.trim(), status: 'Processando', interval: iv, created: TODAY, dest: a.ids.length, enviados: 0, entregues: 0, lidos: 0, respondidos: 0, msg: form.msg.value, recipients: a.ids.slice(0, 40) });
    const cname = form.name.value.trim();
    a.ids.forEach(id => {
      const cl = clients.find(x => x.id === id), k = cl.contact;
      const open = k && !k.closed && lastBuy(cl) < k.date;
      cl.contact = { date: TODAY, kind: 'Campanha: ' + cname, replied: false, tries: open ? k.tries + 1 : 1, closed: false };
    });
    state.sel.clear(); closeModal(); toast('Campanha iniciada'); go('campaigns');
  };
}

/* ---- histórico de mensagens ---- */
function openHistory(id) {
  const c = campaigns.find(x => x.id === id);
  const st = ['Respondeu', 'Lido', 'Entregue', 'Enviado'];
  const rows = c.recipients.slice(0, Math.max(0, Math.min(15, c.enviados))).map((cid, i) => {
    const cl = clients.find(x => x.id === cid); if (!cl) return '';
    const r = mulberry32(c.id * 1000 + cid)();
    const s = r < 0.25 ? 0 : r < 0.6 ? 1 : r < 0.95 ? 2 : 3;
    return `<tr><td class="name">${esc(cl.name)}</td><td>${fmtPhone(cl.phone)}</td><td>${esc(cl.bairro)}</td><td><span class="badge ${s === 0 ? 'green' : s === 1 ? 'blue' : ''}">${st[s]}</span></td></tr>`;
  }).join('');
  openModal(`Histórico · ${esc(c.name)}`, `<p class="sub" style="margin-bottom:12px">Amostra dos primeiros envios.</p>
    ${c.type === 'auto' ? `<div class="phone" style="margin-bottom:14px"><small>Mensagens</small><div class="bubble">${fmtWA(fillMsg(state.auto.msg))}</div><div class="bubble" style="margin-top:8px">${fmtWA(fillMsg(state.auto.msgLC))}</div></div>` : c.msg ? `<div class="phone" style="margin-bottom:14px"><small>Mensagem</small><div class="bubble">${fmtWA(fillMsg(c.msg))}</div></div>` : ''}
    <div class="table-wrap"><table><thead><tr><th>Cliente</th><th>Telefone</th><th>Bairro</th><th>Status</th></tr></thead><tbody>${rows || '<tr><td colspan="4" class="empty">Nenhum envio ainda.</td></tr>'}</tbody></table></div>`, true);
}
function openInterval(id) {
  const c = campaigns.find(x => x.id === id);
  openModal('Alterar intervalo', `<label class="f"><span>Intervalo entre envios</span><select id="iv">${[[15, 30], [30, 60], [60, 120]].map(([a, b]) => `<option value="${a},${b}" ${c.interval[0] === a ? 'selected' : ''}>${a} a ${b} segundos</option>`).join('')}</select></label>
    <p class="sub" style="margin-top:10px">Intervalos maiores deixam o envio mais lento e mais seguro para o número.</p>
    <div class="m-foot"><button class="btn" data-action="close">Cancelar</button><button class="btn primary" data-action="save-interval" data-id="${id}">Salvar</button></div>`);
}

/* =====================================================================
   Ações (delegação de eventos)
   ===================================================================== */
const actions = {
  nav: el => go(el.dataset.view),
  close: closeModal,
  refresh: () => { render(); toast('Dados atualizados'); },
  logout: () => toast('Protótipo demonstrativo: sem login.'),
  'go-filter': el => { state.filters = { ...defaultFilters(), situacao: el.dataset.v }; state.page = 1; go('clients'); },
  'filter-bairro': el => { state.filters = { ...defaultFilters(), bairro: el.dataset.v }; state.page = 1; go('clients'); },
  detail: el => openDetail(+el.dataset.id),
  'toggle-row': (el, e) => { e.stopPropagation(); el.checked ? state.sel.add(+el.dataset.id) : state.sel.delete(+el.dataset.id); refreshResults(); },
  'toggle-page': el => {
    const list = applyFilters(state.filters, state.sort).slice((state.page - 1) * PAGE, state.page * PAGE);
    list.forEach(c => (el.checked ? state.sel.add(c.id) : state.sel.delete(c.id))); refreshResults();
  },
  'select-all': () => { applyFilters(state.filters).forEach(c => state.sel.add(c.id)); refreshResults(); },
  clear: () => { state.filters = defaultFilters(); state.sel.clear(); state.page = 1; render(); },
  sort: el => { toggleSort(state.sort, el.dataset.k); state.page = 1; refreshResults(); },
  'sales-sort': el => { toggleSort(state.salesSort, el.dataset.k); state.salesPage = 1; render(); },
  prazo: el => {
    const same = state.filters.diasDe === el.dataset.de && state.filters.diasAte === el.dataset.ate;
    state.filters.diasDe = same ? '' : el.dataset.de; state.filters.diasAte = same ? '' : el.dataset.ate; state.page = 1; render();
  },
  page: el => { state.page += +el.dataset.d; refreshResults(); },
  'sales-page': el => { state.salesPage += +el.dataset.d; render(); },
  'new-client': openNewClient,
  import: () => go('import'),
  'pick-sample': () => handleFile(new File([sampleCSV()], 'exemplo-contatos-otica.csv', { type: 'text/csv' })),
  'cancel-import': () => { state.pending = null; render(); },
  'confirm-import': () => { const r = commitRows(state.pending); state.pending = null; render(); toast(`${plural(r.ok, 'contato importado', 'contatos importados')}${r.bad ? ` · ${r.bad} ignorados por erro` : ''}`); },
  template: () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + CSV_TEMPLATE], { type: 'text/csv;charset=utf-8' }));
    a.download = 'modelo-contatos-otica-exemplo.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  'save-segment': () => {
    openModal('Salvar segmento', `<label class="f"><span>Nome do segmento</span><input type="text" id="seg-name" placeholder="Ex.: Multifocal com revisão chegando"></label>
      <p class="sub" style="margin-top:10px">${applyFilters(state.filters).length} clientes nos filtros atuais. O segmento se atualiza sozinho.</p>
      <div class="m-foot"><button class="btn" data-action="close">Cancelar</button><button class="btn primary" data-action="do-save-segment">Salvar</button></div>`);
    setTimeout(() => $('#seg-name')?.focus(), 50);
  },
  'do-save-segment': () => {
    const name = $('#seg-name').value.trim(); if (!name) return $('#seg-name').focus();
    state.customSegments.push({ id: 'u' + Date.now(), name, custom: true, f: { ...state.filters } });
    closeModal(); toast('Segmento salvo em Segmentações');
  },
  'seg-view': el => { state.filters = { ...defaultFilters(), ...allSegments().find(s => s.id === el.dataset.id).f }; state.page = 1; go('clients'); },
  'seg-campaign': el => openNewCampaign(el.dataset.id),
  'seg-delete': el => { state.customSegments = state.customSegments.filter(s => s.id !== el.dataset.id); render(); },
  'mesa-view': () => { state.filters = { ...defaultFilters(), situacao: 'mesa' }; state.page = 1; go('clients'); },
  'recontact-all': () => openNewCampaign('recontato', { name: 'Recontato · clientes sem resposta', type: 'recontato', msg: state.recontact.msg }),
  'recontact-now': el => {
    const c = clients.find(x => x.id === +el.dataset.id);
    c.contact = { ...c.contact, date: TODAY, replied: false, tries: c.contact.tries + 1 };
    closeModal(); render(); toast(`Recontato enviado para ${c.name.split(' ')[0]} (simulação)`);
  },
  'close-lead': el => { clients.find(x => x.id === +el.dataset.id).contact.closed = true; closeModal(); render(); toast('Cliente tirado da lista'); },
  'campaign-from-sel': () => openNewCampaign('sel'),
  'new-campaign': () => openNewCampaign(),
  'new-sale': el => { if (el.dataset.id) closeModal(); openNewSale(el.dataset.id ? +el.dataset.id : null); },
  var: el => {
    const ta = el.dataset.target === 'auto' ? $('[data-auto=msg]') : el.dataset.target === 'autoLC' ? $('[data-auto=msgLC]') : el.dataset.target === 'rc' ? $('[data-rc=msg]') : $('#f-camp textarea');
    const s = ta.selectionStart ?? ta.value.length;
    ta.value = ta.value.slice(0, s) + el.dataset.v + ta.value.slice(ta.selectionEnd ?? s);
    ta.focus(); ta.dispatchEvent(new Event('input', { bubbles: true }));
  },
  history: el => openHistory(+el.dataset.id),
  interval: el => openInterval(+el.dataset.id),
  'save-interval': el => { const c = campaigns.find(x => x.id === +el.dataset.id); c.interval = $('#iv').value.split(',').map(Number); closeModal(); render(); toast('Intervalo atualizado'); },
  pause: el => { campaigns.find(x => x.id === +el.dataset.id).status = 'Pausada'; render(); },
  resume: el => { campaigns.find(x => x.id === +el.dataset.id).status = 'Processando'; render(); },
  cancel: el => { campaigns.find(x => x.id === +el.dataset.id).status = 'Cancelada'; render(); toast('Campanha cancelada'); },
  'delete-campaign': el => {
    openModal('Excluir campanha?', `<p>Essa ação remove a campanha e o histórico dela. As vendas registradas continuam, como “venda direta”.</p>
      <div class="m-foot"><button class="btn" data-action="close">Voltar</button><button class="btn danger" data-action="do-delete-campaign" data-id="${el.dataset.id}">Excluir</button></div>`);
  },
  'do-delete-campaign': el => {
    const id = +el.dataset.id;
    sales.forEach(s => { if (s.campaignId === id) s.campaignId = null; });
    campaigns.splice(campaigns.findIndex(c => c.id === id), 1); closeModal(); render(); toast('Campanha excluída');
  },
  'mark-contacted': el => { clients.find(c => c.id === +el.dataset.id).contacted = true; closeModal(); render(); toast('Marcado como contatado'); },
  'send-now': el => { const c = clients.find(x => x.id === +el.dataset.id); closeModal(); toast(`Lembrete enviado para ${c.name.split(' ')[0]} (simulação)`); },
  'sd-toggle': el => { const id = +el.dataset.id; el.checked ? state.sdSel.add(id) : state.sdSel.delete(id); $('#sd-err').textContent = ''; updateSD(); },
  'sd-all': () => { todayChats.forEach(ch => state.sdSel.add(ch.id)); render(); },
  'sd-none': () => { state.sdSel.clear(); render(); },
  'sd-dismiss': el => { const id = +el.dataset.id; todayChats.splice(todayChats.findIndex(ch => ch.id === id), 1); state.sdSel.delete(id); render(); toast('Conversa tirada da lista'); },
  'sd-confirm': () => confirmDaily(),
  welcome: el => {
    const list = el.dataset.id === 'all' ? contacts.filter(c => !c.welcomed) : contacts.filter(c => c.id === +el.dataset.id);
    list.forEach(c => (c.welcomed = true)); render(); toast(`Boas-vindas enviadas para ${plural(list.length, 'contato', 'contatos')} (simulação)`);
  },
  'ignore-contact': el => {
    const id = +el.dataset.id;
    for (let i = todayChats.length - 1; i >= 0; i--) if (todayChats[i].contactId === id) { state.sdSel.delete(todayChats[i].id); todayChats.splice(i, 1); }
    contacts.splice(contacts.findIndex(c => c.id === id), 1); render(); toast('Contato removido da lista');
  },
  'wa-connect': () => { state.wa.qr = true; render(); },
  'wa-cancel': () => { state.wa.qr = false; render(); },
  'wa-confirm': () => { state.wa = { connected: true, qr: false }; render(); toast('WhatsApp conectado'); },
  'wa-disconnect': () => { state.wa = { connected: false, qr: false }; render(); },
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  if (el.tagName === 'INPUT' && el.type === 'checkbox') return;   // tratado em "change"
  if (e.target.closest('input[type=checkbox]')) return;
  actions[el.dataset.action]?.(el, e);
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.matches('input[type=checkbox][data-action]')) { actions[el.dataset.action](el, e); return; }
  if (el.matches('[data-filter]')) {
    state.filters[el.dataset.filter] = el.value; state.page = 1;
    ['diasDe', 'diasAte'].includes(el.dataset.filter) ? render() : refreshResults();
  }
  if (el.matches('[data-sales-filter]')) { state.salesCampaign = el.value; state.salesPage = 1; render(); }
  if (el.matches('[data-ct]')) {
    const ct = contacts.find(c => c.id === +el.dataset.id), k = el.dataset.ct;
    ct[k] = el.value;
    if (k === 'product') todayChats.filter(ch => ch.contactId === ct.id).forEach(ch => { ch.product = el.value; ch.value = PRODUCTS[el.value].price; });
    if (k !== 'name') render();
  }
  if (el.matches('[data-sd]')) {
    const ch = todayChats.find(x => x.id === +el.dataset.id), k = el.dataset.sd;
    if (k === 'bairro') { contactOf(ch).bairro = el.value; $('#sd-err').textContent = ''; render(); }
    else if (k === 'product') { ch.product = el.value; ch.value = PRODUCTS[el.value].price; if (ch.contactId) contactOf(ch).product = el.value; render(); }
    else if (k === 'value') { ch.value = el.value; updateSD(); }
  }
  if (el.matches('[data-rc]') && el.dataset.rc !== 'msg') {
    const k = el.dataset.rc;
    state.recontact[k] = k === 'enabled' ? el.checked : ['afterDays', 'maxTries'].includes(k) ? +el.value : el.value;
    render(); toast(k === 'enabled' ? (el.checked ? 'Recontato automático ligado' : 'Recontato automático desligado') : 'Configuração salva');
  }
  if (el.matches('[data-auto]') && !['msg', 'msgLC'].includes(el.dataset.auto)) {
    const k = el.dataset.auto;
    state.auto[k] = k === 'enabled' ? el.checked : ['days', 'daysLC'].includes(k) ? +el.value : el.value;
    render(); toast(k === 'enabled' ? (el.checked ? 'Lembrete automático ligado' : 'Lembrete automático desligado') : 'Configuração salva');
  }
});
document.addEventListener('change', e => {
  if (e.target.matches('#csv-file') && e.target.files[0]) handleFile(e.target.files[0]);
});
['dragover', 'dragleave', 'drop'].forEach(t => document.addEventListener(t, e => {
  const z = e.target.closest?.('.dropzone'); if (!z) return;
  e.preventDefault();
  z.classList.toggle('drag', t === 'dragover');
  if (t === 'drop' && e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
}));
document.addEventListener('input', e => {
  const el = e.target;
  if (el.matches('[data-welcome]')) { state.welcomeMsg = el.value; $('#welcome-preview').innerHTML = fmtWA(fillMsg(el.value)); }
  if (el.matches('[data-rc="msg"]')) {
    state.recontact.msg = el.value;
    $('#rc-preview').innerHTML = fmtWA(fillMsg(el.value, clients.find(c => mesaInfo(c)?.due) || clients.find(c => mesaInfo(c))));
  }
  if (el.matches('[data-filter="q"]')) { state.filters.q = el.value; state.page = 1; refreshResults(); }
  if (el.matches('[data-auto="msg"]')) {
    state.auto.msg = el.value;
    const sample = sampleOculos();
    $('#auto-preview').innerHTML = fmtWA(fillMsg(el.value, sample));
  }
  if (el.matches('[data-auto="msgLC"]')) {
    state.auto.msgLC = el.value;
    const sample = sampleLentes();
    $('#autoLC-preview').innerHTML = fmtWA(fillMsg(el.value, sample));
  }
});

/* Simulação de envio em andamento */
setInterval(() => {
  let finished = false;
  campaigns.filter(c => c.status === 'Processando' && c.type !== 'auto').forEach(c => {
    c.enviados = Math.min(c.dest, c.enviados + 1 + Math.floor(Math.random() * 3));
    c.entregues = Math.floor(c.enviados * 0.96); c.lidos = Math.floor(c.entregues * 0.78); c.respondidos = Math.floor(c.lidos * 0.3);
    if (c.enviados >= c.dest) { c.status = 'Concluída'; finished = true; }
    if (state.view === 'campaigns') {
      ['enviados', 'entregues', 'lidos', 'respondidos'].forEach(k => { const n = $(`[data-c="${c.id}"][data-k="${k}"]`); if (n) n.textContent = c[k]; });
      const bar = $(`[data-c="${c.id}"][data-k="bar"]`); if (bar) bar.style.width = pct(c.enviados, c.dest) + '%';
    }
  });
  if (finished && state.view === 'campaigns' && !modalEl.open) render();
}, 1400);

render();
