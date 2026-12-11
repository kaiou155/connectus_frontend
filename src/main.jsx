import { Component, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/global.css';

class ErroInesperado extends Component {
  state = { erro: null };

  static getDerivedStateFromError(erro) {
    return { erro };
  }

  componentDidCatch(erro, info) {
    console.error('Erro inesperado na tela', erro, info);
  }

  render() {
    if (!this.state.erro) return this.props.children;
    return (
      <div style={{ maxWidth: 520, margin: '80px auto', padding: 24, textAlign: 'center', fontFamily: 'sans-serif' }}>
        <h1 style={{ fontSize: 22 }}>Algo deu errado nesta tela</h1>
        <p style={{ color: '#6b5b3e' }}>O que já foi salvo continua guardado. Volte ao início para continuar.</p>
        <button
          type="button"
          onClick={() => window.location.assign('/')}
          style={{ padding: '10px 18px', borderRadius: 10, border: 0, background: '#e0a106', fontWeight: 600, cursor: 'pointer' }}
        >
          Voltar ao início
        </button>
      </div>
    );
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErroInesperado>
      <App />
    </ErroInesperado>
  </StrictMode>,
);
