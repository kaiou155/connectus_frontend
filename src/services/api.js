import { http } from './http';

export const authService = {
  login: (email, senha) => http.post('/auth/login', { email, senha }),
  me: () => http.get('/auth/me'),
  esqueciSenha: (email) => http.post('/auth/esqueci-senha', { email }),
  redefinirSenha: (token, novaSenha) => http.post('/auth/redefinir-senha', { token, novaSenha }),
  alterarSenha: (senhaAtual, novaSenha) => http.post('/auth/alterar-senha', { senhaAtual, novaSenha }),
};

export const igrejaService = {
  atual: () => http.get('/igrejas/atual'),
  atualizar: (dados) => http.put('/igrejas/atual', dados),
  criar: (dados) => http.post('/igrejas', dados),
};

export const usuarioService = {
  listar: (params) => http.get('/usuarios', { params }),
  criar: (dados) => http.post('/usuarios', dados),
  atualizar: (id, dados) => http.put(`/usuarios/${id}`, dados),
  alterarStatus: (id, ativo, confirmar = false) =>
    http.patch(`/usuarios/${id}/status`, { ativo, confirmar }),
  redefinirSenha: (id, senhaTemporaria) => http.post(`/usuarios/${id}/redefinir-senha`, { senhaTemporaria }),
};

export const liderService = {
  listar: (params) => http.get('/lideres', { params }),
  obter: (id) => http.get(`/lideres/${id}`),
};

export const celulaService = {
  listar: (params) => http.get('/celulas', { params }),
  obter: (id) => http.get(`/celulas/${id}`),
  criar: (dados) => http.post('/celulas', dados),
  atualizar: (id, dados) => http.put(`/celulas/${id}`, dados),
  alterarStatus: (id, ativa, confirmar = false) =>
    http.patch(`/celulas/${id}/status`, { ativa, confirmar }),
};

export const membroService = {
  listar: (params) => http.get('/membros', { params }),
  obter: (id) => http.get(`/membros/${id}`),
  criar: (dados) => http.post('/membros', dados),
  atualizar: (id, dados) => http.put(`/membros/${id}`, dados),
  registrarSaida: (id, { motivo, reencaminhar = false }) =>
    http.post(`/membros/${id}/saida`, { motivo, reencaminhar }),
  desvincular: (id, motivo) => http.post(`/membros/${id}/desvincular`, { motivo }),
  excluir: (id) => http.delete(`/membros/${id}`),
};

export const triagemService = {
  pendentes: () => http.get('/triagem/pendentes'),
  matching: (idMembro) => http.post(`/triagem/${idMembro}/matching`),
  alocar: (idMembro, { idCelula, modo, idLog }) =>
    http.post(`/triagem/${idMembro}/alocacao`, { idCelula, modo, idLog }),
  rejeitarSugestao: (idMembro, { idLog, motivo }) =>
    http.post(`/triagem/${idMembro}/rejeicao`, { idLog, motivo }),
  historico: (idMembro) => http.get(`/triagem/${idMembro}/logs`),
};

export const listaEsperaService = {
  listar: (params) => http.get('/lista-espera', { params }),
  adicionar: (idMembro, motivo) => http.post('/lista-espera', { idMembro, motivo }),
  registrarTentativa: (idEspera) => http.post(`/lista-espera/${idEspera}/tentativas`),
};

export const notificacaoService = {
  listar: () => http.get('/notificacoes'),
  marcarLida: (id) => http.patch(`/notificacoes/${id}`, { lida: true }),
};

export const feedbackService = {
  acompanhamento: (params) => http.get('/feedbacks/acompanhamento', { params }),
  listar: (params) => http.get('/feedbacks', { params }),
  registrar: (dados) => http.post('/feedbacks', dados),
};

export const relatorioService = {
  resumo: () => http.get('/relatorios/resumo'),
  novosMembros: (params) => http.get('/relatorios/novos-membros', { params }),
  ocupacao: () => http.get('/relatorios/ocupacao'),
  distribuicaoGeografica: (params) => http.get('/relatorios/distribuicao-geografica', { params }),
};

export const buscaService = {
  buscar: (q) => http.get('/busca', { params: { q } }),
};

export const planoService = {
  listar: () => http.get('/planos'),
};

export const assinaturaService = {
  obter: () => http.get('/assinatura'),
  validarCupom: (codigo) => http.get(`/assinatura/cupom/${encodeURIComponent(codigo.trim())}`),
  checkout: ({ plano, cupom, emailPagador }) => http.post('/assinatura/checkout', { plano, cupom, emailPagador }),
  sincronizar: () => http.post('/assinatura/sincronizar'),
  trocarPlano: (plano) => http.post('/assinatura/plano', { plano }),
  cancelar: () => http.post('/assinatura/cancelar'),
};

export const plataformaService = {
  igrejas: (chave) => http.get('/plataforma/igrejas', { chavePlataforma: chave }),
  promocoes: (chave) => http.get('/plataforma/promocoes', { chavePlataforma: chave }),
  criarPromocao: (chave, dados) => http.post('/plataforma/promocoes', dados, { chavePlataforma: chave }),
  atualizarPromocao: (chave, id, dados) =>
    http.patch(`/plataforma/promocoes/${id}`, dados, { chavePlataforma: chave }),
};
