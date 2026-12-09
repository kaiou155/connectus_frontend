import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, KeyRound, LogOut, Pencil, Plus, Power, Ticket } from 'lucide-react';
import { plataformaService } from '../services/api';
import { config } from '../services/config';
import { useAsync } from '../hooks/useAsync';
import { useToast } from '../context/ToastContext';
import {
  Badge, ConfirmDialog, EmptyState, ErrorState, Loading, Modal, Segmented, SelectField, TextField,
} from '../components/ui';
import { CHAVE_PLATAFORMA_DEMO, PLANOS, STATUS_ASSINATURA } from '../utils/constants';
import { formatarData, formatarNumero } from '../utils/format';

/*
 * Painel interno da plataforma (RN18, seção 5.2 do TCC): usado pela equipe do Conectus,
 * separado do ambiente das igrejas. Não usa login de igreja: as rotas /plataforma do back-end
 * exigem o cabeçalho x-plataforma-key com o valor de PLATAFORMA_ADMIN_KEY.
 */

// A chave fica só nesta aba do navegador (sessionStorage) e some ao fechá-la.
const CHAVE_SESSAO = 'conectus.plataforma.chave';
const chaveSalva = {
  get: () => {
    try {
      return window.sessionStorage.getItem(CHAVE_SESSAO);
    } catch {
      return null;
    }
  },
  set: (v) => {
    try {
      window.sessionStorage.setItem(CHAVE_SESSAO, v);
    } catch {
      /* sem sessionStorage: a chave vale até recarregar a página */
    }
  },
  clear: () => {
    try {
      window.sessionStorage.removeItem(CHAVE_SESSAO);
    } catch {
      /* nada a limpar */
    }
  },
};

const mensagemDeErro = (e) => {
  if (e?.status === 401) return 'Chave da plataforma inválida.';
  return e?.message ?? 'Não foi possível conectar.';
};

// ------------------------------------------------------------------ datas dos cupons
const doisDigitos = (n) => String(n).padStart(2, '0');
/** ISO → "aaaa-mm-dd" no fuso do navegador, para o <input type="date">. */
const paraCampoData = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}-${doisDigitos(d.getDate())}`;
};
const hojeCampo = () => paraCampoData(new Date().toISOString());
/** O cupom vale do início do primeiro dia até o fim do último, no horário local. */
const inicioDoDia = (campo) => new Date(`${campo}T00:00:00`).toISOString();
const fimDoDia = (campo) => new Date(`${campo}T23:59:59`).toISOString();

/** Mesma regra de validarCupom do back-end. */
export function situacaoCupom(p, agora = Date.now()) {
  if (!p.ativo) return { label: 'Desativado', tom: 'neutral' };
  if (new Date(p.dtainicio).getTime() > agora) return { label: 'Agendado', tom: 'info' };
  if (new Date(p.dtaexpiracao).getTime() < agora) return { label: 'Expirado', tom: 'danger' };
  if (p.max_usos !== null && p.total_usos >= p.max_usos) return { label: 'Esgotado', tom: 'warning' };
  return { label: 'Válido', tom: 'success' };
}

// ------------------------------------------------------------------ entrada
function EntradaPlataforma({ aviso, onEntrar }) {
  const [chave, setChave] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  const entrar = async (e, valor = chave) => {
    e?.preventDefault();
    if (!valor.trim()) {
      setErro('Informe a chave da plataforma.');
      return;
    }
    setErro('');
    setEnviando(true);
    try {
      // valida a chave com uma consulta real antes de abrir o painel
      await plataformaService.igrejas(valor.trim());
      onEntrar(valor.trim());
    } catch (err) {
      setErro(mensagemDeErro(err));
      setEnviando(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="card auth-card">
        <div className="eyebrow">Equipe Conectus</div>
        <h1 className="page-title">Painel da plataforma</h1>
        <p className="page-subtitle">Área interna para acompanhar as igrejas e cadastrar cupons de desconto.</p>

        <form onSubmit={entrar} className="stack" style={{ marginTop: 22 }} noValidate>
          {aviso && <div className="alert alert--warning">{aviso}</div>}
          <TextField
            label="Chave da plataforma"
            type="password"
            autoComplete="off"
            value={chave}
            onChange={(e) => setChave(e.target.value)}
            hint="Valor de PLATAFORMA_ADMIN_KEY no .env do back-end."
          />
          {erro && (
            <div className="alert alert--danger" role="alert">
              {erro}
            </div>
          )}
          <button type="submit" className="btn btn--primary btn--lg btn--block" disabled={enviando}>
            <KeyRound size={17} /> {enviando ? 'Verificando…' : 'Entrar no painel'}
          </button>
        </form>

        {config.useMock && (
          <div className="demo-accounts">
            <div className="eyebrow">Modo demonstração · chave {CHAVE_PLATAFORMA_DEMO}</div>
            <button type="button" className="btn btn--sm btn--block" disabled={enviando} onClick={(e) => entrar(e, CHAVE_PLATAFORMA_DEMO)}>
              Usar a chave de demonstração
            </button>
          </div>
        )}

        <p className="small muted" style={{ textAlign: 'center', marginTop: 18 }}>
          É de uma igreja? <Link to="/login" className="strong">Entrar no Conectus</Link>
        </p>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ igrejas
function textoSituacao(a) {
  if (!a) return 'Sem assinatura';
  if (!a.liberado) return 'Somente leitura';
  if (a.status === 'TESTE') return a.diasRestantes === 0 ? 'Teste termina hoje' : `Faltam ${a.diasRestantes} dia(s) de teste`;
  if (a.acessoAte) return `Acesso até ${formatarData(a.acessoAte)}`;
  return '';
}

function usoComLimite(valor, limite) {
  return Number.isFinite(limite) ? `${formatarNumero(valor)} / ${formatarNumero(limite)}` : formatarNumero(valor);
}

function AbaIgrejas({ chave, onChaveInvalida }) {
  const { dados, erro, carregando, recarregar } = useAsync(() => plataformaService.igrejas(chave), [chave]);
  const [busca, setBusca] = useState('');
  const [situacao, setSituacao] = useState('');

  useEffect(() => {
    if (erro?.status === 401) onChaveInvalida();
  }, [erro, onChaveInvalida]);

  const lista = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return (dados ?? []).filter((i) => {
      if (termo && !`${i.nomeIgreja} ${i.cidade}`.toLowerCase().includes(termo)) return false;
      if (situacao === 'BLOQUEADA') return i.assinatura && !i.assinatura.liberado;
      if (situacao) return i.assinatura?.status === situacao;
      return true;
    });
  }, [dados, busca, situacao]);

  if (carregando && !dados) return <Loading />;
  if (erro && !dados) return <ErrorState erro={erro} onRetry={recarregar} />;

  const todas = dados ?? [];
  const conta = (fn) => todas.filter(fn).length;

  return (
    <>
      <div className="grid grid--4" style={{ marginBottom: 16 }}>
        <div className="card kpi">
          <div className="kpi__label">Igrejas</div>
          <div className="kpi__value">{todas.length}</div>
          <div className="kpi__delta">cadastradas na plataforma</div>
        </div>
        <div className="card kpi">
          <div className="kpi__label">Em teste</div>
          <div className="kpi__value">{conta((i) => i.assinatura?.status === 'TESTE')}</div>
          <div className="kpi__delta">período gratuito</div>
        </div>
        <div className="card kpi">
          <div className="kpi__label">Assinantes</div>
          <div className="kpi__value">{conta((i) => ['ATIVA', 'ATRASADA'].includes(i.assinatura?.status))}</div>
          <div className="kpi__delta">ativas ou em carência</div>
        </div>
        <div className="card kpi">
          <div className="kpi__label">Somente leitura</div>
          <div className="kpi__value">{conta((i) => i.assinatura && !i.assinatura.liberado)}</div>
          <div className="kpi__delta">teste encerrado ou inadimplentes</div>
        </div>
      </div>

      <div className="filters">
        <TextField className="field--search" label="Buscar" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome ou cidade" />
        <SelectField
          label="Situação"
          value={situacao}
          onChange={(e) => setSituacao(e.target.value)}
          placeholder="Todas"
          options={[
            ...Object.entries(STATUS_ASSINATURA).map(([value, s]) => ({ value, label: s.label })),
            { value: 'BLOQUEADA', label: 'Somente leitura' },
          ]}
        />
      </div>

      {lista.length === 0 ? (
        <EmptyState icon={Building2} title={todas.length ? 'Nenhuma igreja com esses filtros' : 'Nenhuma igreja cadastrada'}>
          {todas.length ? 'Mude a busca ou a situação.' : 'As igrejas aparecem aqui depois do cadastro em /cadastro-igreja.'}
        </EmptyState>
      ) : (
        <section className="card">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Igreja</th>
                  <th>Plano</th>
                  <th>Situação</th>
                  <th className="num">Membros</th>
                  <th className="num">Células</th>
                  <th className="num">Usuários</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((i) => {
                  const a = i.assinatura;
                  const plano = a ? PLANOS[a.plano] : null;
                  const s = a ? STATUS_ASSINATURA[a.status] : null;
                  return (
                    <tr key={i.idIgreja}>
                      <td>
                        <div className="strong">{i.nomeIgreja}</div>
                        <div className="tiny muted">
                          {i.cidade}/{i.estado} · nº {i.idIgreja}
                          {!i.ativo && <> · <Badge tone="danger">Igreja desativada</Badge></>}
                        </div>
                      </td>
                      <td>{plano?.label ?? a?.plano ?? '—'}</td>
                      <td>
                        {s ? <Badge tone={s.tom}>{s.label}</Badge> : <Badge tone="neutral">—</Badge>}
                        <div className="tiny muted">{textoSituacao(a)}</div>
                      </td>
                      <td className="num">{usoComLimite(i.uso.membros, plano?.limites.membros)}</td>
                      <td className="num">{usoComLimite(i.uso.celulas, plano?.limites.celulas)}</td>
                      <td className="num">{usoComLimite(i.uso.usuarios, plano?.limites.usuarios)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="tiny muted" style={{ marginBottom: 0 }}>
            Membros e células incluem os inativos e desligados; o limite do plano vem da tabela de planos.
          </p>
        </section>
      )}
    </>
  );
}

// ------------------------------------------------------------------ cupons
const VAZIO = { codigo: '', descricao: '', percDesconto: '', dtainicio: '', dtaexpiracao: '', maxUsos: '' };

function validarNovoCupom(f) {
  const er = {};
  if (!/^[A-Za-z0-9_-]{3,30}$/.test(f.codigo)) er.codigo = '3 a 30 caracteres (letras, números, - e _).';
  if (f.descricao.length > 200) er.descricao = 'Máximo de 200 caracteres.';
  const perc = Number(f.percDesconto);
  if (f.percDesconto === '' || !Number.isFinite(perc) || perc < 1 || perc > 100) er.percDesconto = 'Informe um valor entre 1 e 100.';
  if (!f.dtainicio) er.dtainicio = 'Informe a data de início.';
  if (!f.dtaexpiracao) er.dtaexpiracao = 'Informe a data de expiração.';
  else if (f.dtainicio && f.dtaexpiracao < f.dtainicio) er.dtaexpiracao = 'Deve ser igual ou posterior ao início.';
  if (f.maxUsos !== '' && !(Number.isInteger(Number(f.maxUsos)) && Number(f.maxUsos) >= 1)) {
    er.maxUsos = 'Informe um número inteiro maior que zero.';
  }
  return er;
}

function NovoCupomModal({ open, chave, onClose, onCriado, onChaveInvalida }) {
  const toast = useToast();
  const [f, setF] = useState(VAZIO);
  const [erros, setErros] = useState({});
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (open) {
      setF({ ...VAZIO, dtainicio: hojeCampo() });
      setErros({});
    }
  }, [open]);

  const set = (k, transformar = (v) => v) => (e) => setF((v) => ({ ...v, [k]: transformar(e.target.value) }));

  const salvar = async (e) => {
    e?.preventDefault();
    const er = validarNovoCupom(f);
    setErros(er);
    if (Object.keys(er).length) return;
    setEnviando(true);
    try {
      const criado = await plataformaService.criarPromocao(chave, {
        codigo: f.codigo.trim(),
        descricao: f.descricao.trim() || undefined,
        percDesconto: Number(f.percDesconto),
        dtainicio: inicioDoDia(f.dtainicio),
        dtaexpiracao: fimDoDia(f.dtaexpiracao),
        maxUsos: f.maxUsos === '' ? undefined : Number(f.maxUsos),
      });
      toast.sucesso(`Cupom ${criado.codigo} criado.`);
      onCriado();
    } catch (err) {
      if (err.status === 401) return onChaveInvalida();
      if (err.status === 409) setErros({ codigo: err.message });
      else setErros(err.campos ?? {});
      toast.erro(err);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Novo cupom de desconto"
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={enviando}>Cancelar</button>
          <button className="btn btn--primary" onClick={salvar} disabled={enviando}>{enviando ? 'Salvando…' : 'Criar cupom'}</button>
        </>
      }
    >
      <form className="form-grid" style={{ marginTop: 14 }} onSubmit={salvar} noValidate>
        <TextField label="Código" value={f.codigo} onChange={set('codigo', (v) => v.toUpperCase())} error={erros.codigo} hint="É o que o administrador da igreja digita no pagamento." />
        <TextField label="Desconto (%)" type="number" min="1" max="100" value={f.percDesconto} onChange={set('percDesconto')} error={erros.percDesconto} />
        <TextField className="span-2" label="Descrição" value={f.descricao} onChange={set('descricao')} error={erros.descricao} hint="Opcional. Aparece para a igreja quando o cupom é aplicado." />
        <TextField label="Válido a partir de" type="date" value={f.dtainicio} onChange={set('dtainicio')} error={erros.dtainicio} />
        <TextField label="Válido até" type="date" value={f.dtaexpiracao} onChange={set('dtaexpiracao')} error={erros.dtaexpiracao} />
        <TextField label="Máximo de usos" type="number" min="1" value={f.maxUsos} onChange={set('maxUsos')} error={erros.maxUsos} hint="Em branco: sem limite." />
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}

function EditarCupomModal({ cupom, chave, onClose, onSalvo, onChaveInvalida }) {
  const toast = useToast();
  const [f, setF] = useState({ dtaexpiracao: '', maxUsos: '' });
  const [erros, setErros] = useState({});
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (cupom) {
      setF({ dtaexpiracao: paraCampoData(cupom.dtaexpiracao), maxUsos: cupom.max_usos ?? '' });
      setErros({});
    }
  }, [cupom]);

  if (!cupom) return null;

  const salvar = async () => {
    const er = {};
    if (!f.dtaexpiracao) er.dtaexpiracao = 'Informe a data de expiração.';
    const max = f.maxUsos === '' ? null : Number(f.maxUsos);
    if (max !== null && !(Number.isInteger(max) && max >= 1)) er.maxUsos = 'Informe um número inteiro maior que zero.';
    else if (max !== null && max < cupom.total_usos) er.maxUsos = `O cupom já foi usado ${cupom.total_usos} vez(es).`;
    else if (max === null && cupom.max_usos !== null) er.maxUsos = 'Depois de definido, o limite não pode voltar a "sem limite".';
    setErros(er);
    if (Object.keys(er).length) return;

    const dados = {};
    if (f.dtaexpiracao !== paraCampoData(cupom.dtaexpiracao)) dados.dtaexpiracao = fimDoDia(f.dtaexpiracao);
    if (max !== null && max !== cupom.max_usos) dados.maxUsos = max;
    if (!Object.keys(dados).length) return onClose();

    setEnviando(true);
    try {
      await plataformaService.atualizarPromocao(chave, cupom.id_promocao, dados);
      toast.sucesso(`Cupom ${cupom.codigo} atualizado.`);
      onSalvo();
    } catch (err) {
      if (err.status === 401) return onChaveInvalida();
      setErros(err.campos ?? {});
      toast.erro(err);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Editar cupom ${cupom.codigo}`}
      size="sm"
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={enviando}>Cancelar</button>
          <button className="btn btn--primary" onClick={salvar} disabled={enviando}>{enviando ? 'Salvando…' : 'Salvar'}</button>
        </>
      }
    >
      <p className="small muted" style={{ marginTop: 10 }}>
        Código, desconto e início não mudam depois de criados: para isso, desative este cupom e crie outro.
      </p>
      <div className="stack">
        <TextField label="Válido até" type="date" value={f.dtaexpiracao} onChange={(e) => setF((v) => ({ ...v, dtaexpiracao: e.target.value }))} error={erros.dtaexpiracao} />
        <TextField
          label="Máximo de usos"
          type="number"
          min="1"
          value={f.maxUsos}
          onChange={(e) => setF((v) => ({ ...v, maxUsos: e.target.value }))}
          error={erros.maxUsos}
          hint={`Usado ${cupom.total_usos} vez(es) até agora.`}
        />
      </div>
    </Modal>
  );
}

function AbaCupons({ chave, onChaveInvalida }) {
  const toast = useToast();
  const { dados, erro, carregando, recarregar } = useAsync(() => plataformaService.promocoes(chave), [chave]);
  const [novo, setNovo] = useState(false);
  const [editar, setEditar] = useState(null);
  const [desativar, setDesativar] = useState(null);
  const [alterando, setAlterando] = useState(null);

  useEffect(() => {
    if (erro?.status === 401) onChaveInvalida();
  }, [erro, onChaveInvalida]);

  const alterarAtivo = async (cupom, ativo) => {
    setAlterando(cupom.id_promocao);
    try {
      await plataformaService.atualizarPromocao(chave, cupom.id_promocao, { ativo });
      toast.sucesso(`Cupom ${cupom.codigo} ${ativo ? 'reativado' : 'desativado'}.`);
      setDesativar(null);
      await recarregar({ silencioso: true });
    } catch (err) {
      if (err.status === 401) return onChaveInvalida();
      toast.erro(err);
    } finally {
      setAlterando(null);
    }
  };

  if (carregando && !dados) return <Loading />;
  if (erro && !dados) return <ErrorState erro={erro} onRetry={recarregar} />;

  const lista = dados ?? [];

  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
        <p className="small muted" style={{ margin: 0, maxWidth: 640 }}>
          O administrador da igreja informa o código ao contratar um plano. O desconto entra no valor da cobrança mensal
          no Mercado Pago, e o uso só é contado quando a assinatura é autorizada.
        </p>
        <button className="btn btn--primary" onClick={() => setNovo(true)}><Plus size={15} /> Novo cupom</button>
      </div>

      {lista.length === 0 ? (
        <EmptyState icon={Ticket} title="Nenhum cupom cadastrado" action={<button className="btn btn--sm btn--primary" onClick={() => setNovo(true)}><Plus size={14} /> Criar o primeiro cupom</button>}>
          Os cupons criados aqui podem ser usados por qualquer igreja no pagamento.
        </EmptyState>
      ) : (
        <section className="card">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Cupom</th>
                  <th className="num">Desconto</th>
                  <th>Validade</th>
                  <th className="num">Usos</th>
                  <th>Situação</th>
                  <th aria-label="Ações" />
                </tr>
              </thead>
              <tbody>
                {lista.map((p) => {
                  const s = situacaoCupom(p);
                  return (
                    <tr key={p.id_promocao}>
                      <td>
                        <div className="strong">{p.codigo}</div>
                        {p.descricao && <div className="tiny muted">{p.descricao}</div>}
                      </td>
                      <td className="num">{formatarNumero(p.perc_desconto)}%</td>
                      <td className="small">{formatarData(p.dtainicio)} a {formatarData(p.dtaexpiracao)}</td>
                      <td className="num">{p.max_usos === null ? `${p.total_usos} · sem limite` : `${p.total_usos} / ${p.max_usos}`}</td>
                      <td><Badge tone={s.tom}>{s.label}</Badge></td>
                      <td>
                        <div className="row" style={{ justifyContent: 'flex-end', gap: 6, flexWrap: 'nowrap' }}>
                          <button className="btn btn--ghost btn--sm" onClick={() => setEditar(p)} aria-label={`Editar ${p.codigo}`}>
                            <Pencil size={14} /> Editar
                          </button>
                          {p.ativo ? (
                            <button className="btn btn--ghost btn--sm" onClick={() => setDesativar(p)} disabled={alterando === p.id_promocao} aria-label={`Desativar ${p.codigo}`}>
                              <Power size={14} /> Desativar
                            </button>
                          ) : (
                            <button className="btn btn--sm" onClick={() => alterarAtivo(p, true)} disabled={alterando === p.id_promocao} aria-label={`Reativar ${p.codigo}`}>
                              <Power size={14} /> Reativar
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <NovoCupomModal
        open={novo}
        chave={chave}
        onClose={() => setNovo(false)}
        onCriado={() => {
          setNovo(false);
          recarregar({ silencioso: true });
        }}
        onChaveInvalida={onChaveInvalida}
      />
      <EditarCupomModal
        cupom={editar}
        chave={chave}
        onClose={() => setEditar(null)}
        onSalvo={() => {
          setEditar(null);
          recarregar({ silencioso: true });
        }}
        onChaveInvalida={onChaveInvalida}
      />
      <ConfirmDialog
        open={!!desativar}
        title={`Desativar o cupom ${desativar?.codigo ?? ''}?`}
        message="Novas contratações não poderão usar este código. As igrejas que já usaram o cupom continuam com o desconto."
        confirmLabel="Desativar"
        danger
        loading={alterando !== null}
        onCancel={() => setDesativar(null)}
        onConfirm={() => alterarAtivo(desativar, false)}
      />
    </>
  );
}

// ------------------------------------------------------------------ painel
export default function Plataforma() {
  const [chave, setChave] = useState(() => chaveSalva.get());
  const [aviso, setAviso] = useState('');
  const [aba, setAba] = useState('IGREJAS');

  const entrar = (valor) => {
    chaveSalva.set(valor);
    setAviso('');
    setChave(valor);
  };
  const sair = (mensagem = '') => {
    chaveSalva.clear();
    setAviso(mensagem);
    setChave(null);
  };
  const [onChaveInvalida] = useState(() => () => sair('A chave da plataforma não é mais aceita pelo servidor. Informe-a de novo.'));

  if (!chave) return <EntradaPlataforma aviso={aviso} onEntrar={entrar} />;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header__inner">
          <span className="brand" aria-label="Conectus — painel da plataforma">
            <span className="brand__mark">C</span>
            <span>
              <span className="brand__name">CONECTUS</span>
              <span className="brand__tagline">Painel da plataforma</span>
            </span>
          </span>
          <div className="header-actions" style={{ marginLeft: 'auto' }}>
            <button className="btn btn--ghost btn--sm" onClick={() => sair()}>
              <LogOut size={15} /> Sair do painel
            </button>
          </div>
        </div>
      </header>

      <main className="app-main">
        <header className="page-head">
          <div className="page-head__row">
            <div>
              <div className="eyebrow">Equipe Conectus</div>
              <h1 className="page-title">Painel da plataforma</h1>
              <p className="page-subtitle">Igrejas assinantes e cupons de desconto. Separado do ambiente das igrejas.</p>
            </div>
          </div>
        </header>

        <div style={{ marginBottom: 18 }}>
          <Segmented
            label="Seção do painel"
            value={aba}
            onChange={setAba}
            options={[
              { value: 'IGREJAS', label: 'Igrejas', icon: Building2 },
              { value: 'CUPONS', label: 'Cupons', icon: Ticket },
            ]}
          />
        </div>

        {aba === 'IGREJAS' ? (
          <AbaIgrejas chave={chave} onChaveInvalida={onChaveInvalida} />
        ) : (
          <AbaCupons chave={chave} onChaveInvalida={onChaveInvalida} />
        )}
      </main>
    </div>
  );
}
