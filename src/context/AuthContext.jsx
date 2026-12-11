import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authService } from '../services/api';
import { setBloqueioHandler, setUnauthorizedHandler, tokenStore } from '../services/http';

const AuthContext = createContext(null);

function tokenExpirado(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return !payload.exp || payload.exp * 1000 < Date.now();
  } catch {
    return true;
  }
}

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [carregando, setCarregando] = useState(true);

  const logout = useCallback(() => {
    tokenStore.clear();
    setUsuario(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    setBloqueioHandler(() => {
      authService.me().then(setUsuario).catch(() => {});
    });
    const token = tokenStore.get();
    if (!token || tokenExpirado(token)) {
      tokenStore.clear();
      setCarregando(false);
      return;
    }
    authService
      .me()
      .then(setUsuario)
      .catch(() => tokenStore.clear())
      .finally(() => setCarregando(false));
  }, [logout]);

  const login = useCallback(async (email, senha) => {
    const { token, usuario: u, assinatura } = await authService.login(email, senha);
    const completo = assinatura !== undefined ? { ...u, assinatura } : u;
    tokenStore.set(token);
    setUsuario(completo);
    return completo;
  }, []);

  const iniciarSessao = useCallback((token, u) => {
    tokenStore.set(token);
    setUsuario(u);
  }, []);

  const atualizarSessao = useCallback(async () => {
    const u = await authService.me();
    setUsuario(u);
    return u;
  }, []);

  const value = useMemo(
    () => ({
      usuario,
      carregando,
      login,
      logout,
      iniciarSessao,
      atualizarSessao,
      temPerfil: (...perfis) => Boolean(usuario && perfis.includes(usuario.perfil)),
    }),
    [usuario, carregando, login, logout, iniciarSessao, atualizarSessao],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de <AuthProvider>');
  return ctx;
};
