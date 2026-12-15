import { Link } from 'react-router-dom';
import { Modal } from './ui';
import { LogoMarca } from './Marca';
import { PESOS_MATCHING, PLANOS } from '../utils/constants';

const porcento = (peso) => `${Math.round(peso * 100)}%`;
const menorPreco = Math.min(...Object.values(PLANOS).map((p) => p.preco));

const PASSOS = [
  {
    titulo: 'Cadastro do visitante',
    texto: 'O voluntário preenche idade, CEP, dias livres e o tipo de grupo, direto do celular.',
  },
  {
    titulo: 'Três sugestões de célula',
    texto: `Cada uma com a nota de distância (${porcento(PESOS_MATCHING.distancia)}), idade (${porcento(PESOS_MATCHING.idade)}), dia e horário (${porcento(PESOS_MATCHING.disponibilidade)}) e perfil do grupo (${porcento(PESOS_MATCHING.perfil)}).`,
  },
  {
    titulo: 'Acompanhamento',
    texto: 'O líder registra se a pessoa chegou à célula e continua participando.',
  },
];

export default function SobreConectusModal({ open, onClose }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="O que é o Conectus"
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            Voltar ao login
          </button>
          <Link to="/cadastro-igreja" className="btn btn--primary">
            Cadastrar minha igreja
          </Link>
        </>
      }
    >
      <div className="sobre-conectus">
        <div className="sobre-conectus__intro">
          <LogoMarca className="sobre-conectus__logo" />
          <p>
            Um sistema web para o Ministério de Boas-Vindas. Ele cruza os dados de quem chega à igreja com as células
            disponíveis e sugere as três mais compatíveis, em vez de planilhas e ligações para os líderes.
          </p>
        </div>

        <ol className="sobre-conectus__passos">
          {PASSOS.map((p, i) => (
            <li key={p.titulo}>
              <span className="badge badge--info">{i + 1}</span>
              <div>
                <div className="strong">{p.titulo}</div>
                <div className="small muted">{p.texto}</div>
              </div>
            </li>
          ))}
        </ol>

        <div className="sobre-conectus__perfis">
          <span className="small muted">Quem usa:</span>
          <span className="badge badge--neutral">Voluntário</span>
          <span className="badge badge--neutral">Líder de célula</span>
          <span className="badge badge--neutral">Liderança da igreja</span>
        </div>

        <div className="sobre-conectus__destaque small">
          <strong>7 dias grátis</strong> para testar. Depois, planos a partir de R$ {menorPreco} por mês.
        </div>
      </div>
    </Modal>
  );
}
