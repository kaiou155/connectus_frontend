import { useCallback, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Info, LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { config } from '../services/config';
import { TextField } from '../components/ui';
import { isEmail } from '../utils/validators';
import { AuthLogo } from '../components/Marca';
import SobreConectusModal from '../components/SobreConectusModal';

const CONTAS_DEMO = [
  { email: 'voluntario@conectus.app', papel: 'Voluntária', nome: 'Carolina Magalhães' },
  { email: 'pedro@conectus.app', papel: 'Líder', nome: 'Pedro Almeida · Vila Mariana' },
  { email: 'admin@conectus.app', papel: 'Administradora', nome: 'Julia Antonieli' },
  { email: 'isaac@conectus.app', papel: 'Admin (outra igreja)', nome: 'Isaac Montanari · Ribeirão Preto' },
];

export default function Login() {
  const { login, usuario } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [sobreAberto, setSobreAberto] = useState(false);
  const fecharSobre = useCallback(() => setSobreAberto(false), []);

  if (usuario) return <Navigate to="/" replace />;

  const entrar = async (e, credenciais) => {
    e?.preventDefault();
    const em = credenciais?.email ?? email;
    const se = credenciais?.senha ?? senha;
    if (!isEmail(em) || !se) {
      setErro('Informe um e-mail válido e a senha.');
      return;
    }
    setErro('');
    setEnviando(true);
    try {
      await login(em, se);
      navigate(location.state?.de?.pathname ?? '/', { replace: true });
    } catch (err) {
      setErro(err.message);
      setEnviando(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="card auth-card">
        <AuthLogo />
        <div className="eyebrow">Acesso</div>
        <h1 className="page-title">Entrar</h1>
        <p className="page-subtitle">Use suas credenciais do Conectus.</p>

        <form onSubmit={entrar} className="stack" style={{ marginTop: 22 }} noValidate>
          <TextField
            label="E-mail"
            type="email"
            autoComplete="email"
            placeholder="voce@conectus.app"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <TextField
            label="Senha"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            required
          />
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Link to="/esqueci-senha" className="btn btn--ghost btn--sm">
              Esqueci minha senha
            </Link>
          </div>
          {erro && (
            <div className="alert alert--danger" role="alert">
              {erro}
            </div>
          )}
          <button type="submit" className="btn btn--primary btn--lg btn--block" disabled={enviando}>
            <LogIn size={17} /> {enviando ? 'Entrando…' : 'Entrar'}
          </button>
        </form>

        <div className="auth-alternativas">
          <p className="small muted">Sua igreja ainda não usa o Conectus?</p>
          <div className="auth-alternativas__botoes">
            <Link to="/cadastro-igreja" className="btn">
              Cadastrar igreja
            </Link>
            <button type="button" className="btn btn--ghost" onClick={() => setSobreAberto(true)}>
              <Info size={16} /> O que é o Conectus?
            </button>
          </div>
        </div>

        <SobreConectusModal open={sobreAberto} onClose={fecharSobre} />

        {config.useMock && (
          <div className="demo-accounts">
            <div className="eyebrow">Contas de demonstração · senha conectus123</div>
            <div className="stack" style={{ gap: 6 }}>
              {CONTAS_DEMO.map((c) => (
                <button
                  key={c.email}
                  type="button"
                  className="btn btn--sm"
                  style={{ justifyContent: 'space-between' }}
                  disabled={enviando}
                  onClick={(e) => entrar(e, { email: c.email, senha: 'conectus123' })}
                >
                  <span>{c.nome}</span>
                  <span className="badge badge--neutral">{c.papel}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
