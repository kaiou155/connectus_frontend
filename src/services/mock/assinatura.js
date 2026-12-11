import { PLANOS } from '../../utils/constants';

export const TRIAL_DIAS = 7;
export const CARENCIA_DIAS = 5;
const DIA = 86400000;

export const CUPONS = {
  TCC2026: { percDesconto: 20, descricao: '20% de desconto para a banca do TCC' },
  BEMVINDO: { percDesconto: 10, descricao: '10% de desconto na primeira assinatura' },
};

export function promocoesDe(db, agora = Date.now()) {
  if (!db.promocoes) {
    db.promocoes = Object.entries(CUPONS).map(([codigo, c], i) => ({
      id_promocao: i + 1,
      codigo,
      descricao: c.descricao,
      perc_desconto: c.percDesconto,
      dtainicio: new Date(agora - 30 * DIA).toISOString(),
      dtaexpiracao: new Date(agora + 365 * DIA).toISOString(),
      ativo: true,
      max_usos: null,
      total_usos: 0,
      dtahora_criado: new Date(agora - 30 * DIA).toISOString(),
      dtahora_atualizado: new Date(agora - 30 * DIA).toISOString(),
    }));
  }
  return db.promocoes;
}

export function promocaoValida(db, codigo, agora = Date.now()) {
  const p = promocoesDe(db).find((x) => x.codigo === String(codigo ?? '').trim().toUpperCase());
  const valido =
    !!p &&
    p.ativo &&
    new Date(p.dtainicio).getTime() <= agora &&
    new Date(p.dtaexpiracao).getTime() >= agora &&
    (p.max_usos === null || p.total_usos < p.max_usos);
  return valido ? p : null;
}

const semInfinito = (n) => (Number.isFinite(n) ? n : null);

export const planoPublico = (id) => {
  const p = PLANOS[id];
  return {
    idPlano: id,
    nome: p.label,
    descricao: p.descricao,
    valor: p.preco,
    limites: {
      membros: semInfinito(p.limites.membros),
      celulas: semInfinito(p.limites.celulas),
      usuarios: semInfinito(p.limites.usuarios),
    },
    historicoMeses: semInfinito(p.historicoMeses),
  };
};

export const listarPlanos = () => ({
  trialDias: TRIAL_DIAS,
  planos: Object.keys(PLANOS).map(planoPublico),
});

export function assinaturaDe(db, idIgreja, agora = Date.now()) {
  db.assinaturas ??= [];
  let a = db.assinaturas.find((x) => x.idIgreja === idIgreja);
  if (!a) {
    const igreja = db.igrejas.find((i) => i.idIgreja === idIgreja);
    a = {
      idAssinatura: db.assinaturas.length + 1,
      idIgreja,
      status: 'ATIVA',
      idPlano: igreja?.plano ?? 'ESSENCIAL',
      idPlanoPendente: null,
      inicioTeste: null,
      fimTeste: null,
      vencimento: new Date(agora + 18 * DIA).toISOString(),
      ultimoPagamento: new Date(agora - 12 * DIA).toISOString(),
      dataCancelamento: null,
      assinanteMp: true,
      valorCobrado: PLANOS[igreja?.plano ?? 'ESSENCIAL'].preco,
      cupom: null,
      checkoutPendente: null,
      faturas: [],
    };
    a.faturas.push(faturaPaga(a, agora - 12 * DIA));
    db.assinaturas.push(a);
  }
  return a;
}

export function novaAssinaturaEmTeste(db, idIgreja, idPlano, agora = Date.now()) {
  db.assinaturas ??= [];
  const a = {
    idAssinatura: db.assinaturas.length + 1,
    idIgreja,
    status: 'TESTE',
    idPlano,
    idPlanoPendente: null,
    inicioTeste: new Date(agora).toISOString(),
    fimTeste: new Date(agora + TRIAL_DIAS * DIA).toISOString(),
    vencimento: null,
    ultimoPagamento: null,
    dataCancelamento: null,
    assinanteMp: false,
    valorCobrado: null,
    cupom: null,
    checkoutPendente: null,
    faturas: [],
  };
  db.assinaturas.push(a);
  return a;
}

export function faturaPaga(a, quando = Date.now()) {
  const d = new Date(quando);
  return {
    idFatura: (a.faturas?.length ?? 0) + 1,
    mes: d.getMonth() + 1,
    ano: d.getFullYear(),
    plano: a.idPlano,
    vencimento: d.toISOString().slice(0, 10),
    pagoEm: d.toISOString(),
    valorTotal: PLANOS[a.idPlano].preco,
    valorPago: a.valorCobrado ?? PLANOS[a.idPlano].preco,
    status: 'PAGA',
    motivoRecusa: null,
  };
}

export function avaliarAcesso(a, agora = Date.now()) {
  const data = (v) => (v ? new Date(v).getTime() : null);
  switch (a.status) {
    case 'TESTE': {
      const fim = data(a.fimTeste);
      if (fim && agora <= fim) return { status: 'TESTE', liberado: true, motivoBloqueio: null, acessoAte: fim };
      return { status: 'EXPIRADA', liberado: false, motivoBloqueio: 'TESTE_ENCERRADO', acessoAte: fim };
    }
    case 'ATIVA':
    case 'ATRASADA': {
      const venc = data(a.vencimento);
      if (!venc) return { status: a.status, liberado: true, motivoBloqueio: null, acessoAte: null };
      const limite = venc + CARENCIA_DIAS * DIA;
      if (agora <= venc && a.status === 'ATIVA') return { status: 'ATIVA', liberado: true, motivoBloqueio: null, acessoAte: venc };
      if (agora <= limite) return { status: 'ATRASADA', liberado: true, motivoBloqueio: null, acessoAte: limite };
      return { status: 'EXPIRADA', liberado: false, motivoBloqueio: 'PAGAMENTO_ATRASADO', acessoAte: limite };
    }
    case 'CANCELADA': {
      const venc = data(a.vencimento);
      if (venc && agora <= venc) return { status: 'CANCELADA', liberado: true, motivoBloqueio: null, acessoAte: venc };
      return { status: 'EXPIRADA', liberado: false, motivoBloqueio: 'ASSINATURA_CANCELADA', acessoAte: venc };
    }
    default:
      return { status: 'EXPIRADA', liberado: false, motivoBloqueio: 'ASSINATURA_EXPIRADA', acessoAte: null };
  }
}

export function resumoAcesso(a, agora = Date.now()) {
  const s = avaliarAcesso(a, agora);
  return {
    status: s.status,
    liberado: s.liberado,
    motivoBloqueio: s.motivoBloqueio,
    acessoAte: s.acessoAte ? new Date(s.acessoAte).toISOString() : null,
    diasRestantes: s.acessoAte ? Math.max(0, Math.ceil((s.acessoAte - agora) / DIA)) : null,
    plano: a.idPlano,
  };
}

export function mensagemBloqueio(motivo, admin) {
  const base = {
    TESTE_ENCERRADO: 'O período de teste gratuito terminou.',
    PAGAMENTO_ATRASADO: 'O pagamento da assinatura está em atraso.',
    ASSINATURA_CANCELADA: 'A assinatura foi cancelada.',
    ASSINATURA_EXPIRADA: 'A assinatura expirou.',
  }[motivo ?? 'ASSINATURA_EXPIRADA'];
  return `${base} O sistema está em modo somente leitura. ${
    admin ? 'Regularize em Configurações > Assinatura.' : 'Peça ao administrador da igreja para regularizar a assinatura.'
  }`;
}
