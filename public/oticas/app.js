'use strict';
/* Painel de atendimento da IA para óticas — protótipo demonstrativo.
   Dados fictícios, gerados no navegador de forma estável por ótica e por dia. Sem backend. */

/* =====================================================================
   Utilitários
   ===================================================================== */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const HOUR = 3600000;
const DAY = 86400000;
const sod = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const NOW = new Date();
const TODAY = sod(NOW);
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const WD_LONG = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const fmtInt = n => Math.round(n).toLocaleString('pt-BR');
const fmt1 = n => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const brl = n => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const brlK = n => n >= 10000 ? `R$ ${fmt1(n / 1000)} mil` : brl(n);
const hhmm = d => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const hTxt = d => d.getMinutes() ? `${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}` : `${d.getHours()}h`;
const ddmm = d => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const firstName = n => n.split(' ')[0];
const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

function dayLabel(d) {
  const diff = Math.round((sod(d) - TODAY) / DAY);
  if (diff === 0) return 'hoje';
  if (diff === 1) return 'amanhã';
  if (diff === -1) return 'ontem';
  return `${WD[d.getDay()]}, ${ddmm(d)}`;
}
const whenTxt = d => `${dayLabel(d)} às ${hTxt(d)}`;

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function pickW(r, weights) {
  const total = weights.reduce((a, b) => a + b, 0);
  let x = r() * total;
  for (let i = 0; i < weights.length; i++) { x -= weights[i]; if (x < 0) return i; }
  return weights.length - 1;
}
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

const ICONS = {
  painel: '<svg class="ic" viewBox="0 0 24 24"><path d="M3 13h8V3H3v10Zm0 8h8v-6H3v6Zm10 0h8V11h-8v10Zm0-18v6h8V3h-8Z"/></svg>',
  conversas: '<svg class="ic" viewBox="0 0 24 24"><path d="M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2Zm-3 11H7v-2h10v2Zm0-4H7V7h10v2Z"/></svg>',
  orcamentos: '<svg class="ic" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Zm2 16H8v-2h8v2Zm0-4H8v-2h8v2Zm-3-5V3.5L18.5 9H13Z"/></svg>',
  visitas: '<svg class="ic" viewBox="0 0 24 24"><path d="M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Zm0 16H5V10h14v10Z"/></svg>',
};

/* =====================================================================
   Óticas (dados reais das demos no Supabase: nome, lojas, horário)
   ===================================================================== */
// horas: [domingo, segunda..sexta, sábado] em intervalos [abre, fecha]
const H = (wk, sat = [], sun = []) => [sun, wk, wk, wk, wk, wk, sat];
const PADRAO_ARM = 'de R$ 150 a R$ 1.200';

const OTICAS = {
  exemplo: { nome: 'Ótica Exemplo', lojas: ['Centro'], horas: H([[9, 18]], [[9, 12]]), horario: 'de segunda a sexta, das 9h às 18h, e sábado, das 9h às 12h', end: 'Centro, Ponta Grossa', vol: 17, exame: true },
  benocle: { nome: 'Benocle Ótica', lojas: ['Open Mall Vila Estrela'], horas: H([[9, 18.5]], [[9, 13]]), horario: 'de segunda a sexta, das 9h às 18h30, e sábado, das 9h às 13h', end: 'Open Mall Vila Estrela, R. Balduíno Taques, 501, loja 2', vol: 12 },
  carol: { nome: 'Óticas Carol', lojas: ['Shopping Palladium'], horas: H([[10, 22]], [[10, 22]], [[10, 20]]), horario: 'de segunda a sábado, das 10h às 22h, e domingo, das 10h às 20h', end: 'Shopping Palladium, loja 72', vol: 14, contato: true },
  clinicadosoculos: { nome: 'Clínica dos Óculos', lojas: ['Centro'], horas: H([[8.5, 18]]), horario: 'de segunda a sexta, das 8h30 às 18h', end: 'R. Balduíno Taques, 695 - Centro', vol: 13 },
  diniz: { nome: 'Óticas Diniz', lojas: ['Vicente Machado', 'Nova Rússia'], horas: H([[9, 19]], [[9, 17]]), horario: 'de segunda a sexta, das 9h às 19h, e sábado, das 9h às 17h', end: 'Av. Dr. Vicente Machado, 529 - Centro', vol: 18 },
  dinizprime: { nome: 'Óticas Diniz Prime', lojas: ['Cel. Bittencourt', 'Shopping Palladium'], horas: H([[9, 19]], [[9, 17]]), horario: 'de segunda a sexta, das 9h às 19h, e sábado, das 9h às 17h', end: 'R. Cel. Bittencourt, 326 - Centro', vol: 22 },
  gouveia: { nome: 'Ótica Gouveia', lojas: ['Calçadão', 'Vicente Machado'], horas: H([[9, 18]], [[9, 13]]), horario: 'de segunda a sexta, das 9h às 18h, e sábado, das 9h às 13h', end: 'R. Cel. Cláudio, 291 - Calçadão', vol: 17 },
  ipanema: { nome: 'Óticas Ipanema', lojas: ['Uvaranas'], horas: H([[9, 18]], [[9, 18]], [[9, 13]]), horario: 'de segunda a sábado, das 9h às 18h, e domingo, das 9h às 13h', end: 'Av. Gen. Carlos Cavalcanti, 4028 - Uvaranas', vol: 14 },
  irisverde: { nome: 'Ótica Íris Verde', lojas: ['Centro'], horas: H([[9, 18]], [[9, 13]]), horario: 'de segunda a sexta, das 9h às 18h, e sábado, das 9h às 13h', end: 'R. Cel. Dulcídio, 1244 - Centro', vol: 12 },
  marion: { nome: 'Ótica Marion', lojas: ['Nova Rússia'], horas: H([[8.5, 11.5], [13, 18.25]], [[8.5, 12]]), horario: 'de segunda a sexta, das 8h30 às 11h30 e das 13h às 18h15, e sábado, das 8h30 às 12h', end: 'Av. Ernesto Vilela, 1012 - Nova Rússia', vol: 11 },
  mercadao: { nome: 'Mercadão dos Óculos', lojas: ['Vicente Machado', 'Calçadão', 'Santa Casa'], horas: H([[9, 18.5]], [[9, 17]]), horario: 'de segunda a sexta, das 9h às 18h30, e sábado, das 9h às 17h', end: 'Av. Dr. Vicente Machado, 171 - Centro', vol: 28, exame: true },
  miralens: { nome: 'Ótica Miralens', lojas: ['Centro'], horas: H([[9, 18]], [[9, 13]]), horario: 'de segunda a sexta, das 9h às 18h, e sábado, das 9h às 13h', end: 'R. Eng. Schamber, 927 - Centro', vol: 14, exame: true, contato: true },
  mundodavisao: { nome: 'Ótica Mundo da Visão', lojas: ['Centro'], horas: H([[9, 18]], [[9, 12.5]]), horario: 'de segunda a sexta, das 9h às 18h, e sábado, das 9h às 12h30', end: 'R. Dr. Colares, 195, sala 01 - Centro', vol: 13 },
  oculosmania: { nome: 'Óculos Mania', lojas: ['Centro'], horas: H([[9, 18]], [[9, 15]]), horario: 'de segunda a sexta, das 9h às 18h, e sábado, das 9h às 15h', end: 'R. Fernandes Pinheiro, 260 - Centro', vol: 24, exame: true },
  optiluz: { nome: 'Optiluz', lojas: ['Vicente Machado', 'Shopping Palladium'], horas: H([[9, 19]], [[9, 14]]), horario: 'de segunda a sexta, das 9h às 19h, e sábado, das 9h às 14h', end: 'Av. Dr. Vicente Machado, 532 - Centro', vol: 18 },
  precisao: { nome: 'Óticas Precisão', lojas: ['Vicente Machado', 'Augusto Ribas', 'Uvaranas'], horas: H([[8, 18]], [[9, 12]]), horario: 'de segunda a sexta, das 8h às 18h, e sábado, das 9h às 12h', end: 'Av. Dr. Vicente Machado, 574 - Centro', vol: 24 },
  prisma: { nome: 'Ótica Prisma', lojas: ['Centro', 'Oficinas', 'Uvaranas'], horas: H([[9, 18]]), horario: 'de segunda a sexta, das 9h às 18h', end: 'R. Balduíno Taques, 450 - Centro', vol: 23 },
  provisao: { nome: 'Óticas Pró Visão', lojas: ['Centro'], horas: H([[8, 18]], [[9, 12]]), horario: 'de segunda a sexta, das 8h às 18h, e sábado, das 9h às 12h', end: 'R. Cel. Bittencourt, 350, loja 2 - Centro', vol: 13 },
  supravisao: { nome: 'Óticas Supra Visão', lojas: ['Filial Centro', 'Matriz'], horas: H([[8, 18]], [[9, 12]]), horario: 'de segunda a sexta, das 8h às 18h, e sábado, das 9h às 12h', end: 'R. Cel. Bittencourt, 371 - Centro', vol: 16, exame: true, oftalmo: true },
  viavisao: { nome: 'Ótica Via Visão', lojas: ['Shopping Palladium'], horas: H([[10, 22]], [[10, 22]], [[14, 20]]), horario: 'de segunda a sábado, das 10h às 22h, e domingo, das 14h às 20h', end: 'Shopping Palladium, loja 63', vol: 13 },
  zeiss: { nome: 'Zeiss Vision Center Ponta Grossa', lojas: ['Estrela'], horas: H([[9, 19]], [[9, 14]]), horario: 'de segunda a sexta, das 9h às 19h, e sábado, das 9h às 14h', end: 'R. Prudente de Morais, 52 - Estrela', vol: 12, zeiss: true },
};

const params = new URLSearchParams(location.search);
let SLUG = norm(params.get('otica') || params.get('demo') || 'exemplo').replace(/^demo-/, '').replace(/[^a-z]/g, '');
if (!OTICAS[SLUG]) SLUG = 'exemplo';
const O = OTICAS[SLUG];
O.arm = O.zeiss ? [300, 2500] : [150, 1200];
O.armTxt = O.zeiss ? 'de R$ 300 a R$ 2.500, com armações ZEISS e de grife' : PADRAO_ARM;

const LENTES = O.zeiss ? {
  ar: { nome: 'Visão simples ZEISS com antirreflexo', curto: 'Simples · antirreflexo', preco: 590 },
  azul: { nome: 'Visão simples ZEISS BlueGuard', curto: 'Simples · luz azul', preco: 790 },
  foto: { nome: 'Visão simples ZEISS fotossensível', curto: 'Simples · fotossensível', preco: 1190 },
  fina: { nome: 'Lente ZEISS mais fina, para grau alto', curto: 'Lente fina (grau alto)', preco: 990 },
  me: { nome: 'Multifocal ZEISS linha de entrada', curto: 'Multifocal · entrada', preco: 1490 },
  mi: { nome: 'Multifocal ZEISS intermediária', curto: 'Multifocal · intermediária', preco: 2490 },
  mp: { nome: 'Multifocal ZEISS individualizada', curto: 'Multifocal · individualizada', preco: 3990 },
} : {
  ar: { nome: 'Visão simples com antirreflexo', curto: 'Simples · antirreflexo', preco: 290 },
  azul: { nome: 'Visão simples com filtro de luz azul', curto: 'Simples · luz azul', preco: 390 },
  foto: { nome: 'Visão simples fotossensível', curto: 'Simples · fotossensível', preco: 690 },
  fina: { nome: 'Lente mais fina e leve, para grau alto', curto: 'Lente fina (grau alto)', preco: 590 },
  me: { nome: 'Multifocal linha de entrada', curto: 'Multifocal · entrada', preco: 790 },
  mi: { nome: 'Multifocal intermediária', curto: 'Multifocal · intermediária', preco: 1290 },
  mp: { nome: 'Multifocal premium', curto: 'Multifocal · premium', preco: 2190 },
};
const LENTE_ORDEM = ['ar', 'azul', 'foto', 'fina', 'me', 'mi', 'mp'];
const ALT = { ar: 'azul', azul: 'ar', foto: 'azul', fina: 'foto', me: 'mi', mi: 'me', mp: 'mi' };

function isOpen(t) {
  const h = t.getHours() + t.getMinutes() / 60;
  return O.horas[t.getDay()].some(([a, b]) => h >= a && h < b);
}

/* =====================================================================
   Geração dos dados fictícios
   ===================================================================== */
const MOTIVOS = {
  orcamento: { label: 'Orçamento de óculos de grau', w: 42 },
  pronto: { label: 'Óculos pronto, ajuste ou adaptação', w: 16 },
  duvida: { label: 'Horário, endereço e pagamento', w: 12 },
  sol: { label: 'Óculos de sol e armações', w: 11 },
  semreceita: { label: 'Exame de vista (sem receita)', w: 11 },
  contato: { label: 'Lentes de contato', w: 8 },
};
const MOTIVO_IDS = Object.keys(MOTIVOS);
const STATUS = {
  visita: { label: 'Visita marcada', cls: 'b-visit' },
  transferido: { label: 'Com a consultora', cls: 'b-transf' },
  resolvido: { label: 'Resolvido pela Ana', cls: 'b-ok' },
  emfollowup: { label: 'Em follow-up', cls: 'b-fu' },
  respondeu: { label: 'Respondeu, sem visita', cls: 'b-lost' },
  semresposta: { label: 'Sem resposta', cls: 'b-lost' },
};
const HOUR_W = [0.3, 0.15, 0.07, 0.04, 0.04, 0.1, 0.4, 0.95, 1.7, 2.4, 2.7, 2.7, 2.9, 2.7, 2.5, 2.4, 2.4, 2.4, 2.4, 2.5, 2.5, 2.1, 1.4, 0.7];
const DOW_F = [0.62, 1.18, 1.07, 1.0, 1.0, 0.95, 0.82];
const FIRST = ['Maria', 'José', 'Ana Paula', 'João', 'Antônio', 'Francisca', 'Carlos', 'Paulo', 'Lucas', 'Marcos', 'Juliana', 'Fernanda', 'Rafael', 'Camila', 'Pedro', 'Luciana', 'Gabriel', 'Patrícia', 'Roberto', 'Sandra', 'Eduardo', 'Aline', 'Fábio', 'Renata', 'Sérgio', 'Cláudia', 'Diego', 'Vanessa', 'Marlene', 'Simone', 'Beatriz', 'Thiago', 'Rosângela', 'Leandro', 'Daniela', 'Márcia', 'Vinícius', 'Elaine', 'Gustavo', 'Tereza'];
const LAST = ['Silva', 'Santos', 'Oliveira', 'Souza', 'Pereira', 'Lima', 'Costa', 'Ferreira', 'Rodrigues', 'Almeida', 'Nascimento', 'Carvalho', 'Gomes', 'Martins', 'Kloster', 'Ribeiro', 'Barbosa', 'Rocha', 'Dias', 'Moreira', 'Schmidt', 'Wolff', 'Machado', 'Pacheco'];
const FU_DIAS = [1, 3, 7];
const DIAS_HIST = 200;

const q = x => Math.round(x * 4) / 4;
function genReceita(r) {
  const presb = r() < 0.38;
  const esf = presb ? q(-1.5 + r() * 3.5) : (r() < 0.86 ? -q(0.25 + Math.pow(r(), 1.7) * 6) : q(0.5 + r() * 2.5));
  const cilOn = r() < 0.6;
  const olho = (base) => {
    const e = q(base + (r() - 0.5) * 0.75);
    const c = cilOn ? -q(0.25 + Math.pow(r(), 1.6) * 1.75) : 0;
    const ex = c ? (Math.round(r() * 36) * 5 || 180) : null;
    return { esf: e, cil: c, eixo: ex };
  };
  const od = olho(esf), oe = olho(esf);
  const add = presb ? q(1 + r() * 1.75) : 0;
  const alto = Math.max(Math.abs(od.esf) + Math.abs(od.cil), Math.abs(oe.esf) + Math.abs(oe.cil)) >= 4.5;
  return { od, oe, add, alto };
}

function visitWindow(day) {
  const dow = day.getDay();
  if (dow === 0) return null;
  if (dow === 6) return O.horas[6].length ? [9, 12] : null;
  return [9, 18];
}
function slotFrom(from, r, minDays = 0) {
  const off = minDays + pickW(r, [25, 40, 22, 13]);
  for (let k = 0; k < 10; k++) {
    const day = addDays(sod(from), off + k);
    const w = visitWindow(day);
    if (!w) continue;
    const slots = [];
    for (let h = w[0]; h <= w[1] - 0.5; h += 0.5) {
      const t = new Date(day); t.setHours(Math.floor(h), h % 1 ? 30 : 0, 0, 0);
      if (t - from > 2 * HOUR) slots.push(t);
    }
    if (slots.length) return pick(r, slots);
  }
  return null;
}

function genConv(r, t, idx) {
  const daysAgo = (TODAY - sod(t)) / DAY;
  // a IA melhora com o tempo: períodos recentes convertem um pouco mais
  const boost = 0.86 + 0.26 * (1 - Math.min(Math.max(daysAgo, 0), 180) / 180);
  const nome = `${pick(r, FIRST)} ${pick(r, LAST)}`;
  const c = {
    id: `${iso(t)}-${idx}`, t, nome,
    tel: `(42) 9 ••••-${String(Math.floor(r() * 10000)).padStart(4, '0')}`,
    fechada: !isOpen(t),
    resp1: Math.round(9 + r() * 15 + (r() < 0.08 ? r() * 30 : 0)),
    loja: pick(r, O.lojas),
  };
  const mw = MOTIVO_IDS.map(id => MOTIVOS[id].w * (id === 'contato' && !O.contato ? 0.6 : 1) * (id === 'semreceita' && O.exame ? 1.3 : 1));
  c.motivo = MOTIVO_IDS[pickW(r, mw)];
  const marcar = (from, fromFU = false, motivoVisita) => {
    const at = slotFrom(from, r);
    if (!at) return false;
    c.visita = { at, createdAt: new Date(from.getTime() + (2 + Math.floor(r() * 4)) * 60000), comparece: r() < 0.81, confirmada: r() < 0.88, fromFU, motivo: motivoVisita };
    return true;
  };
  const roll = r();
  switch (c.motivo) {
    case 'orcamento': {
      const rx = genReceita(r);
      c.receita = rx;
      if (rx.add) c.lente = ['me', 'mi', 'mp'][pickW(r, [50, 35, 15])];
      else if (rx.alto) c.lente = 'fina';
      else c.lente = ['ar', 'azul', 'foto'][pickW(r, [40, 42, 18])];
      c.alt = ALT[c.lente];
      c.uso = rx.add ? pick(r, ['Leio bastante e uso muito o celular', 'Trabalho o dia todo no computador', 'Dirijo bastante e leio à noite'])
        : c.lente === 'azul' ? 'Uso muito computador no trabalho'
        : c.lente === 'foto' ? 'Fico bastante no sol, trabalho na rua'
        : pick(r, ['Mais pra dirigir e no dia a dia', 'Uso o dia todo', 'Pra ver TV e dirigir']);
      c.armacao = Math.round((O.arm[0] + (O.arm[1] - O.arm[0]) * Math.pow(r(), 1.9)) / 10) * 10;
      c.valor = LENTES[c.lente].preco + c.armacao;
      if (roll < 0.07) { c.final = 'transferido'; c.transf = 'Pediu condição de pagamento'; break; }
      if (roll < 0.07 + 0.21 * boost && marcar(new Date(t.getTime() + 8 * 60000), false, 'Escolher armação e fechar o óculos')) break;
      c.fu = FU_DIAS.map(d => { const x = addDays(sod(t), d); x.setHours(10, Math.floor(r() * 50), 0, 0); return x; });
      for (let k = 0; k < 3; k++) {
        if (r() < 0.13 * boost) {
          c.respStep = k;
          c.respondedAt = new Date(c.fu[k].getTime() + (1 + r() * 5) * HOUR);
          if (r() < 0.55) marcar(c.respondedAt, true, 'Escolher armação e fechar o óculos');
          break;
        }
      }
      break;
    }
    case 'semreceita':
      if (O.exame && roll < 0.36 * boost && marcar(new Date(t.getTime() + 6 * 60000), false, O.oftalmo ? 'Consulta com oftalmologista' : 'Exame de vista')) break;
      if (!O.exame && roll < 0.12) { c.final = 'transferido'; c.transf = 'Quer indicação de oftalmologista'; break; }
      c.final = 'resolvido'; break;
    case 'sol':
      if (roll < 0.15 * boost && marcar(new Date(t.getTime() + 7 * 60000), false, 'Experimentar óculos de sol')) break;
      c.final = roll < 0.85 ? 'transferido' : 'resolvido';
      c.transf = pick(r, ['Óculos de sol polarizado, até R$ 500', 'Quer ver fotos de armações', 'Procura um modelo específico']);
      break;
    case 'contato':
      if (roll < 0.18 * boost && marcar(new Date(t.getTime() + 6 * 60000), false, 'Adaptação de lente de contato')) break;
      c.final = roll < 0.7 ? 'transferido' : 'resolvido';
      c.transf = 'Lente de contato · consultar estoque';
      break;
    case 'pronto':
      c.sub = pick(r, ['pronto', 'pronto', 'pronto', 'ajuste', 'adaptacao']);
      if (c.sub !== 'pronto' && roll < 0.42 && marcar(new Date(t.getTime() + 5 * 60000), false, c.sub === 'ajuste' ? 'Ajuste da armação' : 'Revisão da adaptação')) break;
      c.final = roll < 0.78 ? 'resolvido' : 'transferido';
      c.transf = c.sub === 'pronto' ? 'Consultar o laboratório' : 'Avaliar com a ótica';
      break;
    default:
      c.sub = pick(r, ['horario', 'endereco', 'pagamento', 'convenio']);
      if (roll < 0.1 && marcar(new Date(t.getTime() + 5 * 60000), false, 'Conhecer a loja')) break;
      c.final = c.sub === 'convenio' && roll < 0.5 ? 'transferido' : 'resolvido';
      c.transf = 'Confirmar convênio';
  }
  return c;
}

function genAll() {
  const out = [];
  for (let k = DIAS_HIST; k >= 0; k--) {
    const day = addDays(TODAY, -k);
    const r = mulberry32(hashStr(`${SLUG}|${iso(day)}`));
    const n = Math.max(2, Math.round(O.vol * DOW_F[day.getDay()] * (0.8 + r() * 0.4)));
    for (let i = 0; i < n; i++) {
      const h = pickW(r, HOUR_W);
      const t = new Date(day); t.setHours(h, Math.floor(r() * 60), Math.floor(r() * 60), 0);
      const c = genConv(r, t, i);
      if (t <= NOW) out.push(c);
    }
  }
  return out.sort((a, b) => a.t - b.t);
}
const CONVS = genAll();

/* ---------- estado de cada conversa no momento atual ---------- */
const hasVisit = c => !!c.visita && c.visita.createdAt <= NOW;
function statusOf(c) {
  if (hasVisit(c)) return 'visita';
  if (c.final) return c.final;
  if (c.fu) {
    if (c.respondedAt && c.respondedAt <= NOW) return 'respondeu';
    if (addDays(c.fu[2], 2) <= NOW) return 'semresposta';
    return 'emfollowup';
  }
  return 'resolvido';
}
const fuSent = c => (c.fu ? c.fu.filter((d, k) => d <= NOW && (c.respStep == null || k <= c.respStep || c.respondedAt > NOW)).length : 0);
function visitStatus(v) {
  if (v.at > NOW) return v.at - NOW < 30 * HOUR && v.confirmada ? 'confirmada' : 'agendada';
  return v.comparece ? 'compareceu' : 'faltou';
}
const V_STATUS = {
  agendada: { label: 'Agendada', cls: 'b-fu' },
  confirmada: { label: 'Confirmada', cls: 'b-ok' },
  compareceu: { label: 'Compareceu', cls: 'b-visit' },
  faltou: { label: 'Não veio', cls: 'b-bad' },
};

/* =====================================================================
   Período e métricas
   ===================================================================== */
const PERIODS = [['hoje', 'Hoje'], ['7', '7 dias'], ['30', '30 dias'], ['90', '90 dias']];
let period = '30';
function range(p, shift = 0) {
  if (p === 'hoje') {
    return { start: addDays(TODAY, -shift), end: new Date(NOW.getTime() - shift * DAY) };
  }
  const n = +p;
  const start = addDays(TODAY, -(n - 1) - shift * n);
  const end = shift ? addDays(TODAY, -(n - 1) - (shift - 1) * n) : NOW;
  return { start, end };
}
const inRange = (t, { start, end }) => t >= start && t < end;
const convsIn = rg => CONVS.filter(c => inRange(c.t, rg));

function metrics(list) {
  const m = { n: list.length };
  m.fechadas = list.filter(c => c.fechada).length;
  m.fechadasVisita = list.filter(c => c.fechada && hasVisit(c)).length;
  m.visitas = list.filter(hasVisit).length;
  m.resp = list.length ? list.reduce((a, c) => a + c.resp1, 0) / list.length : 0;
  const orc = list.filter(c => c.motivo === 'orcamento');
  m.orc = orc.length;
  m.valor = orc.reduce((a, c) => a + c.valor, 0);
  m.orcVisita = orc.filter(hasVisit).length;
  m.transf = list.filter(c => statusOf(c) === 'transferido').length;
  m.resolvidos = list.filter(c => statusOf(c) === 'resolvido').length;
  const fuList = orc.filter(c => c.fu);
  m.fuEntrou = fuList.length;
  m.fuEnviado = fuList.filter(c => fuSent(c) > 0).length;
  m.fuResp = fuList.filter(c => c.respondedAt && c.respondedAt <= NOW).length;
  m.fuVisita = fuList.filter(c => hasVisit(c) && c.visita.fromFU).length;
  m.pctFechada = m.n ? (m.fechadas / m.n) * 100 : 0;
  m.taxa = m.n ? (m.visitas / m.n) * 100 : 0;
  return m;
}

function chip(cur, prev, { kind = 'pct', better = 'up', unit = '' } = {}) {
  if (prev == null) return '<span class="chip">—</span>';
  let d, txt;
  if (kind === 'pp') { d = cur - prev; txt = `${d > 0 ? '+' : d < 0 ? '−' : ''}${fmt1(Math.abs(d))} pp`; }
  else {
    if (!prev) return '<span class="chip">—</span>';
    d = ((cur - prev) / prev) * 100; txt = `${d > 0 ? '+' : d < 0 ? '−' : ''}${fmt1(Math.abs(d))}%`;
  }
  const flat = Math.abs(d) < 0.05;
  const cls = better === 'none' || flat ? '' : (d > 0) === (better === 'up') ? 'good' : 'bad';
  return `<span class="chip ${cls}">${txt}${unit}</span>`;
}

/* =====================================================================
   Gráficos (SVG desenhado no navegador)
   ===================================================================== */
const tip = $('#tip');
function showTip(html, x, y) {
  tip.innerHTML = html; tip.classList.add('on');
  const w = tip.offsetWidth, h = tip.offsetHeight;
  let left = x + 14, top = y - h - 12;
  if (left + w > innerWidth - 8) left = x - w - 14;
  if (top < 8) top = y + 16;
  tip.style.left = `${Math.max(8, left)}px`; tip.style.top = `${top}px`;
}
const hideTip = () => tip.classList.remove('on');

function niceMax(v) {
  if (v <= 4) return 4;
  const pow = Math.pow(10, Math.floor(Math.log10(v)));
  const steps = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  for (const s of steps) if (s * pow >= v) return s * pow;
  return 10 * pow;
}
// curva monótona (não "passa" abaixo de zero nem acima dos picos)
function monotonePath(pts) {
  const n = pts.length;
  if (n < 2) return pts.length ? `M${pts[0][0]},${pts[0][1]}` : '';
  const dx = [], dy = [], m = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = pts[i + 1][0] - pts[i][0]; dy[i] = (pts[i + 1][1] - pts[i][1]) / dx[i]; }
  m[0] = dy[0]; m[n - 1] = dy[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = dy[i - 1] * dy[i] <= 0 ? 0 : (dy[i - 1] + dy[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (dy[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / dy[i], b = m[i + 1] / dy[i], s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * dy[i]; m[i + 1] = t * b * dy[i]; }
  }
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += ` C${pts[i][0] + h},${pts[i][1] + m[i] * h} ${pts[i + 1][0] - h},${pts[i + 1][1] - m[i + 1] * h} ${pts[i + 1][0]},${pts[i + 1][1]}`;
  }
  return d;
}

function areaChart(el, labels, tipLabels, series) {
  const W = Math.max(280, el.clientWidth), Hh = W < 500 ? 220 : 280;
  const pad = { l: 34, r: 10, t: 10, b: 28 };
  const iw = W - pad.l - pad.r, ih = Hh - pad.t - pad.b;
  const max = niceMax(Math.max(1, ...series.flatMap(s => s.values)));
  const n = labels.length;
  const x = i => pad.l + (n === 1 ? iw / 2 : (i / (n - 1)) * iw);
  const y = v => pad.t + ih - (v / max) * ih;
  let svg = `<svg viewBox="0 0 ${W} ${Hh}" height="${Hh}" role="img" aria-label="${esc(series.map(s => s.name).join(' e '))}">`;
  for (let k = 0; k <= 4; k++) {
    const v = (max / 4) * k, yy = y(v);
    svg += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${yy}" y2="${yy}" stroke="var(--grid)" />`;
    svg += `<text x="${pad.l - 8}" y="${yy + 4}" text-anchor="end">${fmtInt(v)}</text>`;
  }
  const every = Math.max(1, Math.ceil(n / (W < 500 ? 5 : 8)));
  labels.forEach((lb, i) => { if (i % every === 0 || i === n - 1 && (n - 1) % every > every / 2) svg += `<text x="${x(i)}" y="${Hh - 6}" text-anchor="middle">${esc(lb)}</text>`; });
  series.forEach(s => {
    const pts = s.values.map((v, i) => [x(i), y(v)]);
    const line = monotonePath(pts);
    svg += `<path d="${line} L${x(n - 1)},${y(0)} L${x(0)},${y(0)} Z" fill="${s.color}" fill-opacity=".1" />`;
    svg += `<path d="${line}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />`;
  });
  svg += `<line class="xh" x1="0" x2="0" y1="${pad.t}" y2="${pad.t + ih}" stroke="var(--muted)" stroke-width="1" opacity="0" />`;
  series.forEach((s, k) => { svg += `<circle class="dot${k}" r="4.5" fill="${s.color}" stroke="#fff" stroke-width="2" opacity="0" />`; });
  svg += `<rect x="${pad.l}" y="0" width="${iw}" height="${Hh}" fill="transparent" class="hit" />`;
  svg += '</svg>';
  el.innerHTML = svg;
  const root = el.querySelector('svg'), hit = el.querySelector('.hit'), xh = el.querySelector('.xh');
  const move = ev => {
    const p = ev.touches ? ev.touches[0] : ev;
    const box = root.getBoundingClientRect();
    const px = ((p.clientX - box.left) / box.width) * W;
    const i = Math.max(0, Math.min(n - 1, Math.round(((px - pad.l) / iw) * (n - 1))));
    xh.setAttribute('x1', x(i)); xh.setAttribute('x2', x(i)); xh.setAttribute('opacity', '.35');
    series.forEach((s, k) => { const d = el.querySelector(`.dot${k}`); d.setAttribute('cx', x(i)); d.setAttribute('cy', y(s.values[i])); d.setAttribute('opacity', '1'); });
    showTip(`<b>${esc(tipLabels[i])}</b><br>${series.map(s => `<i style="background:${s.color}"></i>${esc(s.name)}: <b>${fmtInt(s.values[i])}</b>`).join('<br>')}`, p.clientX, p.clientY);
  };
  const leave = () => { hideTip(); xh.setAttribute('opacity', '0'); series.forEach((s, k) => el.querySelector(`.dot${k}`).setAttribute('opacity', '0')); };
  hit.addEventListener('mousemove', move); hit.addEventListener('touchmove', move, { passive: true }); hit.addEventListener('touchstart', move, { passive: true });
  hit.addEventListener('mouseleave', leave); hit.addEventListener('touchend', leave);
}

function stackedHours(el, open, closed) {
  const W = Math.max(280, el.clientWidth), Hh = W < 500 ? 190 : 220;
  const pad = { l: 34, r: 6, t: 8, b: 26 };
  const iw = W - pad.l - pad.r, ih = Hh - pad.t - pad.b;
  const max = niceMax(Math.max(1, ...open.map((v, i) => v + closed[i])));
  const band = iw / 24, bw = Math.min(24, band - 2);
  const y = v => (v / max) * ih;
  let svg = `<svg viewBox="0 0 ${W} ${Hh}" height="${Hh}" role="img" aria-label="Mensagens por hora do dia">`;
  for (let k = 0; k <= 4; k++) {
    const v = (max / 4) * k, yy = pad.t + ih - y(v);
    svg += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${yy}" y2="${yy}" stroke="var(--grid)" />`;
    svg += `<text x="${pad.l - 8}" y="${yy + 4}" text-anchor="end">${fmtInt(v)}</text>`;
  }
  const base = pad.t + ih;
  const rbar = (x, yTop, w, h, color, roundTop) => {
    if (h <= 0) return '';
    const rr = roundTop ? Math.min(4, h, w / 2) : 0;
    return `<path d="M${x},${yTop + h} V${yTop + rr} Q${x},${yTop} ${x + rr},${yTop} H${x + w - rr} Q${x + w},${yTop} ${x + w},${yTop + rr} V${yTop + h} Z" fill="${color}" />`;
  };
  for (let h = 0; h < 24; h++) {
    const x0 = pad.l + h * band + (band - bw) / 2;
    const ho = y(open[h]), hc = y(closed[h]);
    const gap = ho > 0 && hc > 0 ? 2 : 0;
    svg += rbar(x0, base - ho, bw, ho, 'var(--s-total)', hc === 0);
    svg += rbar(x0, base - ho - gap - hc, bw, Math.max(0, hc), 'var(--s-closed)', true);
    svg += `<rect x="${pad.l + h * band}" y="${pad.t}" width="${band}" height="${ih}" fill="transparent" data-h="${h}" />`;
    if (h % (W < 500 ? 6 : 3) === 0) svg += `<text x="${x0 + bw / 2}" y="${Hh - 6}" text-anchor="middle">${h}h</text>`;
  }
  svg += '</svg>';
  el.innerHTML = svg;
  el.querySelectorAll('rect[data-h]').forEach(rc => {
    const h = +rc.dataset.h;
    const on = ev => { const p = ev.touches ? ev.touches[0] : ev; showTip(`<b>${h}h às ${h + 1}h</b><br><i style="background:var(--s-total)"></i>Loja aberta: <b>${fmtInt(open[h])}</b><br><i style="background:var(--s-closed)"></i>Loja fechada: <b>${fmtInt(closed[h])}</b>`, p.clientX, p.clientY); };
    rc.addEventListener('mousemove', on); rc.addEventListener('touchstart', on, { passive: true });
    rc.addEventListener('mouseleave', hideTip); rc.addEventListener('touchend', hideTip);
  });
}

/* =====================================================================
   Páginas
   ===================================================================== */
const PAGES = {
  painel: { title: 'Painel', sub: 'Atendimento da Ana no WhatsApp e resultados da loja' },
  conversas: { title: 'Conversas', sub: 'Tudo o que chegou no WhatsApp e como a Ana resolveu' },
  orcamentos: { title: 'Orçamentos', sub: 'Orçamentos feitos pela foto da receita e o follow-up de quem não voltou' },
  visitas: { title: 'Visitas', sub: 'Visitas e exames marcados pela Ana, com a ficha de cada cliente' },
};
let page = 'painel';
let convFilter = { q: '', motivo: '', status: '', fechada: false, limit: 30 };
let orcFilter = { status: '', limit: 30 };

const badge = s => `<span class="badge ${STATUS[s].cls}">${STATUS[s].label}</span>`;
const nightBadge = '<span class="badge b-night">Loja fechada</span>';
const fmtGrau = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2).replace('.', ',')}`;
const fmtOlho = o => `${fmtGrau(o.esf)}${o.cil ? ` ${fmtGrau(o.cil)} × ${o.eixo}°` : ' esf.'}`;
const rxResumo = rx => `OD ${fmtOlho(rx.od)} · OE ${fmtOlho(rx.oe)}${rx.add ? ` · Ad. ${fmtGrau(rx.add)}` : ''}`;

function kpi(label, value, foot) {
  return `<div class="kpi"><div class="kpi-label">${label}</div><div class="kpi-value num">${value}</div><div class="kpi-foot">${foot}</div></div>`;
}

function renderPainel() {
  const rg = range(period), pr = range(period, 1);
  const list = convsIn(rg), prevList = convsIn(pr);
  const m = metrics(list), p = metrics(prevList);
  const periodTxt = period === 'hoje' ? 'ontem até este horário' : 'período anterior';
  let html = `
    <div class="hero">
      <div class="hero-label">Clientes que chamaram com a loja fechada e saíram com visita marcada</div>
      <div class="hero-row"><span class="hero-num num">${fmtInt(m.fechadasVisita)}</span>
        <span class="hero-delta">${heroDelta(m.fechadasVisita, p.fechadasVisita)} vs ${periodTxt}</span></div>
      <div class="hero-text">${fmtInt(m.fechadas)} ${m.fechadas === 1 ? 'conversa chegou' : 'conversas chegaram'} com a loja fechada e ${m.fechadas === 1 ? 'foi atendida' : 'foram atendidas'} pela Ana em segundos, sem esperar a loja abrir.</div>
    </div>
    <div class="kpis">
      ${kpi('Conversas atendidas', fmtInt(m.n), chip(m.n, p.n))}
      ${kpi('Tempo médio de 1ª resposta', `${fmtInt(m.resp)} s`, chip(m.resp, p.resp, { better: 'down' }))}
      ${kpi('Chegaram com a loja fechada', `${fmtInt(m.pctFechada)}%`, `${chip(m.pctFechada, p.pctFechada, { kind: 'pp', better: 'none' })}<span>${fmtInt(m.fechadas)} conversas</span>`)}
      ${kpi('Visitas e exames marcados', fmtInt(m.visitas), chip(m.visitas, p.visitas))}
      ${kpi('Orçamentos pela receita', fmtInt(m.orc), `${chip(m.orc, p.orc)}<span>foto da receita lida pela Ana</span>`)}
      ${kpi('Taxa conversa → visita', `${fmt1(m.taxa)}%`, chip(m.taxa, p.taxa, { kind: 'pp' }))}
      ${kpi('Valor em orçamentos', brlK(m.valor), `${chip(m.valor, p.valor)}<span>lente + armação estimada</span>`)}
      ${kpi('Passadas para a consultora', fmtInt(m.transf), `${chip(m.transf, p.transf, { better: 'none' })}<span>${fmtInt(m.resolvidos)} resolvidas pela Ana</span>`)}
    </div>`;

  html += `
    <div class="card">
      <div class="card-head">
        <div><h2>${period === 'hoje' ? 'Conversas por hora' : 'Conversas por dia'}</h2><div class="card-sub">Total e as que chegaram com a loja fechada</div></div>
        <div class="legend"><span><i style="background:var(--s-total)"></i>Total</span><span><i style="background:var(--s-closed)"></i>Loja fechada</span></div>
      </div>
      <div class="chart" id="chart-main"></div>
    </div>
    <div class="grid2">
      <div class="card">
        <div class="card-head"><div><h2>Por que chamaram</h2><div class="card-sub">Assunto principal de cada conversa</div></div></div>
        <div class="hbars">${motivoBars(list)}</div>
      </div>
      <div class="card">
        <div class="card-head">
          <div><h2>Quando as mensagens chegam</h2><div class="card-sub">Por hora do dia, no período</div></div>
          <div class="legend"><span><i style="background:var(--s-total)"></i>Loja aberta</span><span><i style="background:var(--s-closed)"></i>Loja fechada</span></div>
        </div>
        <div class="chart" id="chart-hours"></div>
      </div>
    </div>
    <div class="grid2">
      <div class="card">
        <div class="card-head"><div><h2>Follow-up dos orçamentos</h2><div class="card-sub">Quem pediu orçamento e não marcou visita na hora</div></div>
          <button class="link" data-go="orcamentos">Ver orçamentos</button></div>
        ${funnel(m)}
      </div>
      <div class="card">
        <div class="card-head"><div><h2>Próximas visitas</h2><div class="card-sub">Marcadas pela Ana</div></div>
          <button class="link" data-go="visitas">Ver todas</button></div>
        ${proximas(5)}
      </div>
    </div>
    <div class="card">
      <div class="card-head"><div><h2>Lentes orçadas</h2><div class="card-sub">Tipo de lente indicado pela receita e pelo uso que o cliente contou</div></div></div>
      ${lentesTable(list)}
    </div>`;
  $('#content').innerHTML = html;
  drawPainelCharts(list, rg);
}

function heroDelta(cur, prev) {
  if (!prev) return '—';
  const d = ((cur - prev) / prev) * 100;
  return `${d > 0 ? '+' : d < 0 ? '−' : ''}${fmt1(Math.abs(d))}%`;
}

function drawPainelCharts(list, rg) {
  let labels = [], tips = [], tot = [], closed = [];
  if (period === 'hoje') {
    const hNow = NOW.getHours();
    for (let h = 0; h <= hNow; h++) { labels.push(`${h}h`); tips.push(`Hoje, ${h}h às ${h + 1}h`); tot.push(0); closed.push(0); }
    list.forEach(c => { const h = c.t.getHours(); tot[h]++; if (c.fechada) closed[h]++; });
  } else {
    const idx = new Map();
    for (let d = new Date(rg.start); d <= TODAY; d = addDays(d, 1)) {
      idx.set(iso(d), labels.length);
      labels.push(ddmm(d)); tips.push(+d === +TODAY ? `Hoje, ${ddmm(d)} (até agora)` : `${WD_LONG[d.getDay()]}, ${ddmm(d)}`); tot.push(0); closed.push(0);
    }
    list.forEach(c => { const i = idx.get(iso(c.t)); if (i == null) return; tot[i]++; if (c.fechada) closed[i]++; });
  }
  const draw = () => {
    const el = $('#chart-main'); if (!el) return;
    areaChart(el, labels, tips, [{ name: 'Total', color: 'var(--s-total)', values: tot }, { name: 'Loja fechada', color: 'var(--s-closed)', values: closed }]);
    const open = Array(24).fill(0), cl = Array(24).fill(0);
    list.forEach(c => (c.fechada ? cl : open)[c.t.getHours()]++);
    stackedHours($('#chart-hours'), open, cl);
  };
  draw();
  redraw = draw;
}
let redraw = null;
let rt;
addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => redraw && redraw(), 120); });

function motivoBars(list) {
  const counts = MOTIVO_IDS.map(id => [id, list.filter(c => c.motivo === id).length]).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...counts.map(c => c[1]));
  return counts.map(([id, n]) => `
    <div><div class="hbar-top"><span>${MOTIVOS[id].label}</span><span class="num">${fmtInt(n)} · ${fmtInt(list.length ? (n / list.length) * 100 : 0)}%</span></div>
    <div class="hbar-track"><div class="hbar-fill" style="width:${(n / max) * 100}%"></div></div></div>`).join('');
}

function funnel(m) {
  const steps = [
    ['Orçamentos sem visita na hora', m.fuEntrou],
    ['Receberam follow-up da Ana', m.fuEnviado],
    ['Responderam', m.fuResp],
    ['Marcaram visita', m.fuVisita],
  ];
  const max = Math.max(1, m.fuEntrou);
  return `<div class="funnel">${steps.map(([l, v]) => `
    <div class="fstep"><span>${l}</span><span class="fval num">${fmtInt(v)}</span>
    <div class="fbar"><div style="width:${(v / max) * 100}%"></div></div></div>`).join('')}</div>
    <div class="fnote">${m.fuVisita ? `${fmtInt(m.fuVisita)} ${m.fuVisita === 1 ? 'cliente voltou' : 'clientes voltaram'} depois do lembrete e ${m.fuVisita === 1 ? 'marcou' : 'marcaram'} visita. Sem o follow-up, esses orçamentos teriam ficado parados.` : 'Os follow-ups saem 1, 3 e 7 dias depois do orçamento, sempre de manhã.'}</div>`;
}

function allVisits() {
  return CONVS.filter(hasVisit).map(c => ({ c, v: c.visita })).sort((a, b) => a.v.at - b.v.at);
}
function proximas(n) {
  const list = allVisits().filter(x => x.v.at > NOW).slice(0, n);
  if (!list.length) return '<div class="empty">Nenhuma visita marcada para os próximos dias.</div>';
  return list.map(visitRow).join('');
}
function visitRow({ c, v }) {
  const st = visitStatus(v);
  const extra = [c.fechada ? nightBadge : '', v.fromFU ? '<span class="badge b-fu">Veio do follow-up</span>' : ''].join('');
  const det = c.motivo === 'orcamento' ? `${LENTES[c.lente].curto} · ${brl(c.valor)}` : v.motivo;
  return `<div class="visit" data-id="${c.id}">
    <div><div class="visit-time num">${hhmm(v.at)}</div><div class="visit-sub">${dayLabel(v.at)}</div></div>
    <div><div class="visit-name">${esc(c.nome)}</div><div class="visit-sub">${esc(det)}${O.lojas.length > 1 ? ` · Loja ${esc(v.loja || c.loja)}` : ''}</div>${extra ? `<div class="badges">${extra}</div>` : ''}</div>
    <div><span class="badge ${V_STATUS[st].cls}">${V_STATUS[st].label}</span></div>
  </div>`;
}

function lentesTable(list) {
  const orc = list.filter(c => c.motivo === 'orcamento');
  if (!orc.length) return '<div class="empty">Nenhum orçamento no período.</div>';
  const rows = LENTE_ORDEM.map(k => {
    const l = orc.filter(c => c.lente === k);
    return { k, n: l.length, valor: l.reduce((a, c) => a + c.valor, 0), vis: l.filter(hasVisit).length };
  }).filter(r => r.n);
  return `<div class="table-wrap"><table>
    <thead><tr><th>Lente</th><th class="r">Orçamentos</th><th class="r hide-sm">A partir de</th><th class="r">Viraram visita</th><th class="r hide-sm">Valor orçado</th></tr></thead>
    <tbody>${rows.map(r => `<tr><td><span class="hide-sm">${LENTES[r.k].nome}</span><span class="show-sm">${LENTES[r.k].curto}</span></td><td class="r num">${fmtInt(r.n)}</td><td class="r num hide-sm">${brl(LENTES[r.k].preco)}</td><td class="r num">${fmtInt(r.vis)} · ${fmtInt((r.vis / r.n) * 100)}%</td><td class="r num hide-sm">${brl(r.valor)}</td></tr>`).join('')}</tbody>
  </table></div>`;
}

/* ---------- Conversas ---------- */
function renderConversas() {
  const list = convsIn(range(period)).slice().reverse();
  const f = convFilter;
  const filtered = list.filter(c =>
    (!f.q || norm(c.nome).includes(norm(f.q)) || c.tel.includes(f.q)) &&
    (!f.motivo || c.motivo === f.motivo) &&
    (!f.status || statusOf(c) === f.status) &&
    (!f.fechada || c.fechada));
  const rows = filtered.slice(0, f.limit).map(c => `
    <tr class="click" data-id="${c.id}">
      <td><div>${esc(c.nome)}</div><div class="sub">${c.tel}</div></td>
      <td><div class="num">${dayLabel(c.t)}, ${hhmm(c.t)}</div>${c.fechada ? `<div class="badges">${nightBadge}</div>` : ''}</td>
      <td class="hide-sm">${MOTIVOS[c.motivo].label}${c.motivo === 'orcamento' ? `<div class="sub">${LENTES[c.lente].curto}</div>` : ''}</td>
      <td>${badge(statusOf(c))}</td>
      <td class="r num hide-sm">${c.resp1} s</td>
    </tr>`).join('');
  $('#content').innerHTML = `
    <div class="card">
      <div class="filters">
        <input type="search" id="f-q" placeholder="Buscar por nome" value="${esc(f.q)}">
        <select id="f-motivo"><option value="">Todos os assuntos</option>${MOTIVO_IDS.map(id => `<option value="${id}" ${f.motivo === id ? 'selected' : ''}>${MOTIVOS[id].label}</option>`).join('')}</select>
        <select id="f-status"><option value="">Todos os resultados</option>${Object.keys(STATUS).map(s => `<option value="${s}" ${f.status === s ? 'selected' : ''}>${STATUS[s].label}</option>`).join('')}</select>
        <label><input type="checkbox" id="f-fechada" ${f.fechada ? 'checked' : ''}> Só com a loja fechada</label>
        <span class="count-line">${fmtInt(filtered.length)} ${filtered.length === 1 ? 'conversa' : 'conversas'}</span>
      </div>
      ${filtered.length ? `<div class="table-wrap"><table>
        <thead><tr><th>Cliente</th><th>Chegou</th><th class="hide-sm">Assunto</th><th>Resultado</th><th class="r hide-sm">1ª resposta</th></tr></thead>
        <tbody>${rows}</tbody></table></div>
        ${filtered.length > f.limit ? `<button class="more" data-more="conv">Mostrar mais</button>` : ''}` : '<div class="empty">Nenhuma conversa com esses filtros.</div>'}
    </div>`;
  const rerender = () => { f.limit = 30; renderConversas(); };
  $('#f-q').addEventListener('input', e => { f.q = e.target.value; clearTimeout(rt); rt = setTimeout(() => { rerender(); const i = $('#f-q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); });
  $('#f-motivo').addEventListener('change', e => { f.motivo = e.target.value; rerender(); });
  $('#f-status').addEventListener('change', e => { f.status = e.target.value; rerender(); });
  $('#f-fechada').addEventListener('change', e => { f.fechada = e.target.checked; rerender(); });
}

/* ---------- Orçamentos ---------- */
function orcStatus(c) {
  const s = statusOf(c);
  if (s === 'visita') return c.visita.fromFU ? ['Voltou e marcou visita', 'b-visit'] : ['Visita marcada', 'b-visit'];
  if (s === 'emfollowup') { const k = fuSent(c); return [k ? `Follow-up ${k} de 3` : 'Aguardando 1º follow-up', 'b-fu']; }
  return [STATUS[s].label, STATUS[s].cls];
}
function renderOrcamentos() {
  const rg = range(period), pr = range(period, 1);
  const list = convsIn(rg).filter(c => c.motivo === 'orcamento');
  const m = metrics(convsIn(rg)), p = metrics(convsIn(pr));
  const emFU = list.filter(c => statusOf(c) === 'emfollowup').length;
  const valorVisita = list.filter(hasVisit).reduce((a, c) => a + c.valor, 0);
  const filtered = list.slice().reverse().filter(c => !orcFilter.status || statusOf(c) === orcFilter.status);
  const rows = filtered.slice(0, orcFilter.limit).map(c => {
    const [lb, cls] = orcStatus(c);
    return `<tr class="click" data-id="${c.id}">
      <td><div>${esc(c.nome)}</div><div class="sub">${dayLabel(c.t)}, ${hhmm(c.t)}</div></td>
      <td class="hide-sm"><div class="num">${rxResumo(c.receita)}</div></td>
      <td>${LENTES[c.lente].curto}<div class="sub">${c.receita.add ? 'Receita com adição' : c.receita.alto ? 'Grau alto' : esc(c.uso)}</div></td>
      <td class="r num">${brl(c.valor)}</td>
      <td><span class="badge ${cls}">${lb}</span></td>
    </tr>`;
  }).join('');
  $('#content').innerHTML = `
    <div class="kpis">
      ${kpi('Orçamentos pela receita', fmtInt(m.orc), chip(m.orc, p.orc))}
      ${kpi('Valor em orçamentos', brlK(m.valor), `${chip(m.valor, p.valor)}<span>lente + armação estimada</span>`)}
      ${kpi('Viraram visita', `${fmtInt(m.orc ? (m.orcVisita / m.orc) * 100 : 0)}%`, `${chip(m.orc ? (m.orcVisita / m.orc) * 100 : 0, p.orc ? (p.orcVisita / p.orc) * 100 : null, { kind: 'pp' })}<span>${brlK(valorVisita)} em visitas</span>`)}
      ${kpi('Em follow-up agora', fmtInt(emFU), `<span>${fmtInt(m.fuVisita)} já voltaram e marcaram visita</span>`)}
    </div>
    <div class="card">
      <div class="filters">
        <select id="o-status"><option value="">Todos os resultados</option>${['visita', 'emfollowup', 'respondeu', 'semresposta', 'transferido'].map(s => `<option value="${s}" ${orcFilter.status === s ? 'selected' : ''}>${STATUS[s].label}</option>`).join('')}</select>
        <span class="count-line">${fmtInt(filtered.length)} ${filtered.length === 1 ? 'orçamento' : 'orçamentos'}</span>
      </div>
      ${filtered.length ? `<div class="table-wrap"><table>
        <thead><tr><th>Cliente</th><th class="hide-sm">Receita lida pela Ana</th><th>Lente indicada</th><th class="r">Orçamento</th><th>Situação</th></tr></thead>
        <tbody>${rows}</tbody></table></div>
        ${filtered.length > orcFilter.limit ? '<button class="more" data-more="orc">Mostrar mais</button>' : ''}` : '<div class="empty">Nenhum orçamento com esse filtro.</div>'}
    </div>`;
  $('#o-status').addEventListener('change', e => { orcFilter.status = e.target.value; orcFilter.limit = 30; renderOrcamentos(); });
}

/* ---------- Visitas ---------- */
function renderVisitas() {
  const all = allVisits();
  const rg = range(period);
  const futuras = all.filter(x => x.v.at > NOW);
  const passadas = all.filter(x => x.v.at <= NOW && inRange(x.v.at, rg)).reverse();
  const vieram = passadas.filter(x => x.v.comparece).length;
  const semana = futuras.filter(x => x.v.at - NOW < 7 * DAY).length;
  const m = metrics(convsIn(rg));
  const group = arr => {
    const by = new Map();
    arr.forEach(x => { const k = iso(x.v.at); if (!by.has(k)) by.set(k, []); by.get(k).push(x); });
    return [...by.values()].map(g => `<div class="day-group"><div class="day-title">${dayLabel(g[0].v.at)} · ${WD_LONG[g[0].v.at.getDay()]}</div>${g.map(visitRow).join('')}</div>`).join('');
  };
  $('#content').innerHTML = `
    <div class="kpis">
      ${kpi('Próximos 7 dias', fmtInt(semana), '<span>visitas e exames na agenda</span>')}
      ${kpi('Marcadas no período', fmtInt(m.visitas), `<span>${fmtInt(m.fechadasVisita)} com a loja fechada</span>`)}
      ${kpi('Comparecimento', `${fmtInt(passadas.length ? (vieram / passadas.length) * 100 : 0)}%`, `<span>${fmtInt(vieram)} de ${fmtInt(passadas.length)} visitas</span>`)}
      ${kpi('Vieram do follow-up', fmtInt(m.fuVisita), '<span>orçamentos que estavam parados</span>')}
    </div>
    <div class="grid2">
      <div class="card"><div class="card-head"><div><h2>Agenda</h2><div class="card-sub">Lembrete enviado pela Ana no dia anterior</div></div></div>
        ${futuras.length ? group(futuras) : '<div class="empty">Nenhuma visita marcada.</div>'}</div>
      <div class="card"><div class="card-head"><div><h2>Já aconteceram</h2><div class="card-sub">No período selecionado</div></div></div>
        ${passadas.length ? group(passadas.slice(0, 40)) : '<div class="empty">Nenhuma visita no período.</div>'}
        ${passadas.length > 40 ? `<div class="card-sub" style="margin-top:12px">Mostrando as 40 mais recentes de ${fmtInt(passadas.length)}.</div>` : ''}</div>
    </div>`;
}

/* =====================================================================
   Conversa completa (modal)
   ===================================================================== */
const greet = t => (t.getHours() < 12 && t.getHours() >= 5 ? 'Bom dia' : t.getHours() < 18 && t.getHours() >= 5 ? 'Boa tarde' : 'Boa noite');
function buildChat(c) {
  const r = mulberry32(hashStr(c.id + 'chat'));
  const msgs = [];
  let t = new Date(c.t);
  const nm = firstName(c.nome);
  const add = (from, text, gapSec = 40) => { t = new Date(t.getTime() + gapSec * 1000); msgs.push({ from, text, t }); };
  const cli = (text, gap) => add('cli', text, gap ?? 40 + r() * 140);
  const ana = (text, gap) => add('ana', text, gap ?? 6 + r() * 12);
  const sys = text => msgs.push({ from: 'sys', text, t });
  const at = d => { t = new Date(d); };
  const hello = `${greet(c.t)}, ${nm}! Aqui é a Ana, da ${O.nome} 😊`;
  const visitaMsgs = (motivoTxt) => {
    const v = c.visita;
    if (!v || v.createdAt > NOW) return false;
    ana(`Tenho horário ${whenTxt(v.at)}${O.lojas.length > 1 ? `, na loja ${v.loja || c.loja}` : ''}. Pode ser?`);
    cli(pick(r, ['Pode ser!', 'Perfeito', 'Pode marcar', 'Ótimo, pode ser']));
    ana(`Combinado, ${nm}! Te espero ${whenTxt(v.at)}. ${motivoTxt} No dia anterior eu te mando um lembrete por aqui.`);
    sys(`📅 Visita marcada para ${whenTxt(v.at)} · ficha enviada para a loja`);
    return true;
  };
  const transf = txt => { ana('Vou chamar a nossa consultora, que vê isso certinho com você. Só um instante 😊'); sys(`↪ Passado para a consultora · ${txt}`); };

  msgs.push({ from: 'cli', t: new Date(t), text: '' });
  switch (c.motivo) {
    case 'orcamento': {
      msgs[0].text = pick(r, [`${greet(c.t)}! Queria um orçamento de óculos de grau`, 'Oi, quanto fica um óculos de grau?', `${greet(c.t)}, vocês fazem orçamento pela receita?`]);
      ana(`${hello} Me manda uma foto da sua receita que eu já vejo as opções de lente pra você.`, c.resp1);
      cli('📷 Foto da receita', 60 + r() * 200); msgs[msgs.length - 1].photo = true;
      const rx = c.receita;
      ana(`Recebi! Conferi aqui:\nOD ${fmtOlho(rx.od)}\nOE ${fmtOlho(rx.oe)}${rx.add ? `\nAdição ${fmtGrau(rx.add)}` : ''}\nEstá certinho?`, 14);
      cli(pick(r, ['Isso mesmo', 'Sim', 'Isso', 'Certinho']));
      ana(rx.add ? 'Como a sua receita tem adição, o ideal é a lente multifocal: você enxerga longe e perto com o mesmo óculos. Você usa mais para leitura, computador ou para dirigir?'
        : rx.alto ? 'Como o seu grau é mais alto, vale uma lente mais fina e leve, que fica mais bonita na armação. Você usa o óculos o dia todo?'
        : 'Você usa o óculos mais para tela, para dirigir ou no dia a dia?');
      cli(c.uso);
      ana(`Para esse uso, tenho duas opções:\n• ${LENTES[c.lente].nome}: a partir de ${brl(LENTES[c.lente].preco)} o par\n• ${LENTES[c.alt].nome}: a partir de ${brl(LENTES[c.alt].preco)} o par\nAs armações ficam ${O.armTxt}. Quer passar na loja para escolher a armação?`);
      if (c.final === 'transferido') { cli('Tem desconto à vista? Parcela em quantas vezes?'); transf(c.transf); break; }
      if (c.visita && !c.visita.fromFU) { cli(pick(r, ['Quero sim', 'Quero, quando posso ir?', 'Pode ser'])); visitaMsgs('Já deixei a sua receita e o orçamento separados aqui.'); break; }
      cli(pick(r, ['Vou pensar e te aviso', 'Vou ver com meu marido e te falo', 'Deixa eu me organizar e te chamo', 'Ok, obrigado']));
      ana('Claro! Qualquer dúvida é só me chamar por aqui 😊');
      const textos = [
        `Oi, ${nm}! Conseguiu pensar no orçamento das lentes? Se quiser, separo um horário pra você ver as armações 😊`,
        `${nm}, as opções que te passei continuam valendo. Quer que eu reserve um horário essa semana?`,
        `Oi, ${nm}! Vou encerrar o seu orçamento por aqui, tá? Se precisar, é só chamar que eu retomo de onde paramos.`,
      ];
      for (let k = 0; k < 3; k++) {
        if (c.fu[k] > NOW) break;
        at(c.fu[k]); msgs.push({ from: 'ana', text: textos[k], t: new Date(t) });
        sys(`Follow-up ${k + 1} de 3`);
        if (c.respStep === k && c.respondedAt <= NOW) {
          at(c.respondedAt);
          if (c.visita) { msgs.push({ from: 'cli', text: pick(r, ['Oi! Consigo passar essa semana sim', 'Oi Ana, quero sim! Quando tem horário?', 'Pode marcar pra mim']), t: new Date(t) }); visitaMsgs('Já deixei a sua receita e o orçamento separados aqui.'); }
          else { msgs.push({ from: 'cli', text: pick(r, ['Obrigado, mas por enquanto não vou fazer', 'Acabei deixando pra depois', 'Já resolvi, obrigada!']), t: new Date(t) }); ana('Imagina! Quando precisar, é só chamar 😊'); }
          break;
        }
      }
      break;
    }
    case 'semreceita':
      msgs[0].text = pick(r, ['Preciso fazer óculos mas não tenho receita', 'Vocês fazem exame de vista?', 'Minha receita venceu, como faço?']);
      if (O.exame) {
        ana(`${hello} ${O.oftalmo ? 'Aqui a gente agenda a consulta com oftalmologista pela própria ótica.' : 'Aqui a gente faz o exame de vista na loja.'} Quer que eu marque um horário?`, c.resp1);
        if (c.visita) { cli('Quero sim'); visitaMsgs('Leve um documento com foto.'); }
        else { cli('Vou ver a minha agenda e te falo'); ana('Tranquilo! É só me chamar que eu marco 😊'); }
      } else {
        ana(`${hello} Para fazer o óculos, precisa da receita de um oftalmologista. Quando tiver, me manda a foto que eu já faço o orçamento pra você.`, c.resp1);
        if (c.final === 'transferido') { cli('Vocês indicam algum oftalmologista?'); transf(c.transf); }
        else { cli('Ah, entendi. Obrigado!'); ana('Por nada! Fico no aguardo da receita 😊'); }
      }
      break;
    case 'sol':
      msgs[0].text = pick(r, ['Vocês têm óculos de sol polarizado?', 'Queria ver modelos de óculos de sol', 'Tem armação redonda?']);
      ana(`${hello} Temos sim! Você procura algum modelo ou faixa de preço?`, c.resp1);
      cli(pick(r, ['Algo até uns 500 reais', 'Quero um maior, estilo aviador', 'Pode ser quadrado, preto']));
      if (c.visita) { ana('Temos alguns nesse estilo. O melhor é experimentar no rosto 😊'); visitaMsgs('Vou deixar alguns modelos separados.'); }
      else if (c.final === 'transferido') { ana('Vou chamar a nossa consultora, que te manda fotos dos modelos que temos na loja 😊'); sys(`↪ Passado para a consultora · ${c.transf}`); }
      else { ana(`Temos várias opções nessa faixa. A loja fica em ${O.end}, ${O.horario}.`); cli('Vou passar aí, obrigado'); }
      break;
    case 'contato':
      msgs[0].text = pick(r, ['Vocês vendem lente de contato?', 'Tem lente de contato colorida?', 'Quanto custa a caixa de lente de contato?']);
      ana(`${hello} ${O.contato ? 'Trabalhamos sim com lentes de contato.' : 'Vou confirmar o que temos de lente de contato.'} Você já usa alguma marca ou seria a primeira vez?`, c.resp1);
      cli(pick(r, ['Já uso, a mensal', 'Seria a primeira vez', 'Uso a descartável diária']));
      if (c.visita) { ana('Na primeira vez vale fazer a adaptação com a gente, pra ver o conforto.'); visitaMsgs('Traga a sua receita, se tiver.'); }
      else if (c.final === 'transferido') transf(c.transf);
      else { ana('Me manda a foto da caixa ou da receita que eu já te passo o valor 😊'); cli('Mando sim, obrigada'); }
      break;
    case 'pronto':
      if (c.sub === 'pronto') {
        msgs[0].text = pick(r, ['Oi, meu óculos já ficou pronto?', 'Bom dia, queria saber do meu óculos', 'Já posso buscar o óculos?']);
        if (c.final === 'transferido') { ana(`${hello} Vou confirmar com o laboratório e já te retorno.`, c.resp1); sys(`↪ Passado para a consultora · ${c.transf}`); }
        else { ana(`${hello} Já está pronto sim! Pode retirar na loja, ${O.horario}.`, c.resp1); cli('Ótimo, passo amanhã'); ana('Combinado! Te esperamos 😊'); }
      } else {
        msgs[0].text = c.sub === 'ajuste' ? 'Meu óculos tá apertando atrás da orelha' : 'Comprei o multifocal e ainda tô estranhando';
        ana(`${hello} ${c.sub === 'ajuste' ? 'Isso a gente ajusta rapidinho na loja, sem custo.' : 'É normal levar alguns dias para acostumar, mas vale a gente dar uma olhada na adaptação.'}`, c.resp1);
        if (c.visita) visitaMsgs('É rapidinho.');
        else if (c.final === 'transferido') transf(c.transf);
        else { cli('Vou passar aí então'); ana(`Combinado! Estamos ${O.horario} 😊`); }
      }
      break;
    default: {
      const pergunta = { horario: 'Até que horas vocês abrem hoje?', endereco: 'Qual o endereço da loja?', pagamento: 'Vocês parcelam no cartão?', convenio: 'Vocês aceitam convênio?' }[c.sub];
      const resposta = { horario: `Atendemos ${O.horario}.`, endereco: `A loja fica em ${O.end}, Ponta Grossa.`, pagamento: 'Parcelamos sim! A consultora confirma as condições certinho quando você vier.', convenio: 'Vou confirmar com a consultora quais convênios atendemos.' }[c.sub];
      msgs[0].text = pergunta;
      ana(`${hello} ${resposta}`, c.resp1);
      if (c.visita) { cli('Queria passar aí pra ver armações'); visitaMsgs('Vou deixar tudo separado.'); }
      else if (c.final === 'transferido') sys(`↪ Passado para a consultora · ${c.transf}`);
      else { cli(pick(r, ['Obrigado!', 'Valeu', 'Ok, obrigada'])); }
    }
  }
  return msgs.filter(m => m.t <= NOW || m.from === 'sys');
}

function openConv(id) {
  const c = CONVS.find(x => x.id === id);
  if (!c) return;
  const st = statusOf(c);
  const msgs = buildChat(c);
  let lastDay = '';
  const chat = msgs.map(m => {
    let sep = '';
    const dk = iso(m.t);
    if (dk !== lastDay) { sep = `<div class="day-sep">${dayLabel(m.t)}</div>`; lastDay = dk; }
    if (m.from === 'sys') return `${sep}<div class="sys">${esc(m.text)}</div>`;
    return `${sep}<div class="msg ${m.from}${m.photo ? ' photo' : ''}">${esc(m.text)}<time>${hhmm(m.t)}</time></div>`;
  }).join('');
  const rx = c.receita;
  const rxTable = rx ? `<h3>Receita lida pela Ana</h3>
    <table class="rx"><thead><tr><th></th><th>Esf.</th><th>Cil.</th><th>Eixo</th></tr></thead><tbody>
    <tr><th>OD</th><td>${fmtGrau(rx.od.esf)}</td><td>${rx.od.cil ? fmtGrau(rx.od.cil) : '—'}</td><td>${rx.od.eixo ? rx.od.eixo + '°' : '—'}</td></tr>
    <tr><th>OE</th><td>${fmtGrau(rx.oe.esf)}</td><td>${rx.oe.cil ? fmtGrau(rx.oe.cil) : '—'}</td><td>${rx.oe.eixo ? rx.oe.eixo + '°' : '—'}</td></tr>
    </tbody></table>${rx.add ? `<div style="margin-top:6px">Adição: <b>${fmtGrau(rx.add)}</b></div>` : ''}
    <h3>Orçamento</h3><dl>
      <dt>Lente</dt><dd>${LENTES[c.lente].nome}</dd>
      <dt>Valor</dt><dd>${brl(LENTES[c.lente].preco)} + armação</dd>
      <dt>Estimado</dt><dd>${brl(c.valor)}</dd>
      <dt>Uso</dt><dd>${esc(c.uso)}</dd>
    </dl>` : '';
  const v = c.visita && c.visita.createdAt <= NOW ? c.visita : null;
  const visitBlock = v ? `<h3>Visita</h3><dl>
      <dt>Quando</dt><dd>${whenTxt(v.at)}</dd>
      ${O.lojas.length > 1 ? `<dt>Loja</dt><dd>${esc(v.loja || c.loja)}</dd>` : ''}
      <dt>Motivo</dt><dd>${esc(v.motivo)}</dd>
      <dt>Situação</dt><dd><span class="badge ${V_STATUS[visitStatus(v)].cls}">${V_STATUS[visitStatus(v)].label}</span></dd>
    </dl>` : '';
  $('#modal').innerHTML = `
    <div class="m-head">
      <div><h2>${esc(c.nome)}</h2><div class="card-sub">${c.tel} · ${MOTIVOS[c.motivo].label}</div></div>
      <button class="m-close" data-close aria-label="Fechar">×</button>
    </div>
    <div class="m-body">
      <div class="ficha">
        <h3>Atendimento</h3><dl>
          <dt>Chegou</dt><dd>${dayLabel(c.t)}, ${hhmm(c.t)}</dd>
          <dt>Loja</dt><dd>${c.fechada ? 'Fechada' : 'Aberta'}</dd>
          <dt>1ª resposta</dt><dd>${c.resp1} segundos</dd>
          <dt>Resultado</dt><dd>${badge(st)}</dd>
        </dl>
        ${rxTable}${visitBlock}
      </div>
      <div class="chat">${chat}</div>
    </div>`;
  $('#modal').showModal();
  $('#modal').scrollTop = 0;
}

/* =====================================================================
   Navegação
   ===================================================================== */
function renderShell() {
  document.title = `Painel · ${O.nome}`;
  const ini = O.nome.replace(/^(Óticas?|Ótica|Óculos)\s+/i, '').split(/\s+/).filter(w => w.length > 2 || /^[A-ZÁÉÍÓÚ]/.test(w)).slice(0, 2).map(w => w[0]).join('').toUpperCase() || 'OT';
  $('#avatar').textContent = ini;
  $('#brand-name').textContent = O.nome;
  $('#brand-sub').textContent = O.lojas.length > 1 ? `${O.lojas.length} lojas · Ponta Grossa` : 'Ponta Grossa';
  $('#nav').innerHTML = Object.keys(PAGES).map(k => `<button data-page="${k}" class="${k === page ? 'active' : ''}">${ICONS[k]}${PAGES[k].title}</button>`).join('');
  $('#period').innerHTML = PERIODS.map(([k, l]) => `<button data-period="${k}" class="${k === period ? 'active' : ''}">${l}</button>`).join('');
  $('#foot-text').textContent = `Ana · IA de atendimento no WhatsApp da ${O.nome} · Demonstração com dados fictícios`;
  $('#otica-select').innerHTML = Object.entries(OTICAS).sort((a, b) => a[1].nome.localeCompare(b[1].nome, 'pt-BR')).map(([k, o]) => `<option value="${k}" ${k === SLUG ? 'selected' : ''}>${esc(o.nome)}</option>`).join('');
}
function render() {
  redraw = null;
  hideTip();
  $('#title').textContent = PAGES[page].title;
  $('#subtitle').textContent = PAGES[page].sub;
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('active', b.dataset.page === page));
  document.querySelectorAll('#period button').forEach(b => b.classList.toggle('active', b.dataset.period === period));
  ({ painel: renderPainel, conversas: renderConversas, orcamentos: renderOrcamentos, visitas: renderVisitas })[page]();
}
function go(p) {
  if (!PAGES[p]) p = 'painel';
  page = p;
  if (location.hash.slice(1) !== p) history.replaceState(null, '', `${location.pathname}${location.search}#${p}`);
  render();
  scrollTo({ top: 0 });
}

document.addEventListener('click', e => {
  const el = e.target.closest('[data-page],[data-period],[data-go],[data-id],[data-more],[data-close]');
  if (!el) {
    if (e.target === $('#modal')) $('#modal').close();
    return;
  }
  if (el.dataset.page) go(el.dataset.page);
  else if (el.dataset.go) go(el.dataset.go);
  else if (el.dataset.period) { period = el.dataset.period; convFilter.limit = 30; orcFilter.limit = 30; render(); }
  else if (el.dataset.more === 'conv') { convFilter.limit += 50; renderConversas(); }
  else if (el.dataset.more === 'orc') { orcFilter.limit += 50; renderOrcamentos(); }
  else if (el.dataset.close != null) $('#modal').close();
  else if (el.dataset.id) openConv(el.dataset.id);
});
$('#otica-select').addEventListener('change', e => {
  const u = new URL(location.href);
  u.searchParams.set('otica', e.target.value);
  u.searchParams.delete('demo');
  location.href = u.toString();
});
addEventListener('hashchange', () => go(location.hash.slice(1)));

renderShell();
go(location.hash.slice(1) || 'painel');
