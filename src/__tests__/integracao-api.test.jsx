// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from '../App';
import { authService, feedbackService, membroService, triagemService } from '../services/api';
import { tokenStore } from '../services/http';

const modoReal = import.meta.env.VITE_USE_MOCK === 'false';
const sufixo = Date.now().toString(36);
const ESPERA = { timeout: 8000 };

const ir = (rota) => window.history.pushState({}, '', rota);
const navegar = (rotulo) => fireEvent.click(screen.getAllByRole('link', { name: rotulo })[0]);

async function entrar(email, senha = 'demo1234') {
  ir('/login');
  render(<App />);
  fireEvent.change(await screen.findByLabelText('E-mail'), { target: { value: email } });
  fireEvent.change(screen.getByLabelText('Senha'), { target: { value: senha } });
  fireEvent.click(screen.getByRole('button', { name: /^Entrar$/ }));
}

async function entrarComoVoluntario() {
  await entrar('voluntario@demo.com');
  await screen.findByText(/Bem-vindo ao Conectus/, {}, ESPERA);
}

async function entrarComoLider() {
  await entrar('lider1@demo.com');
  await screen.findByText(/Bem-vindo ao Conectus/, {}, ESPERA);
}

async function sessaoComo(email) {
  const { token } = await authService.login(email, 'demo1234');
  tokenStore.set(token);
}

async function membroNaCelula(nome, idCelula = 1) {
  await sessaoComo('voluntario@demo.com');
  const m = await membroService.criar({
    nomeCompleto: nome,
    dataNascimento: '2001-03-15',
    genero: 'M',
    estadoCivil: 'SOLTEIRO',
    telefone: '(11) 98765-4321',
    cep: '04010-100',
    bairro: 'Vila Mariana',
    cidade: 'São Paulo',
    consentimentoLgpd: true,
    disponibilidades: [{ diaSemana: 'QUA' }],
  });
  await triagemService.alocar(m.idMembro, { idCelula, modo: 'MANUAL' });
  tokenStore.clear();
  return m;
}

function preencherMembro(nome, extras = {}) {
  fireEvent.change(screen.getByLabelText('Nome completo'), { target: { value: nome } });
  fireEvent.change(screen.getByLabelText('Data de nascimento'), { target: { value: '2001-03-15' } });
  fireEvent.change(screen.getByLabelText('Gênero'), { target: { value: 'M' } });
  fireEvent.change(screen.getByLabelText('Estado civil'), { target: { value: 'SOLTEIRO' } });
  fireEvent.change(screen.getByLabelText('Telefone'), { target: { value: '11987654321' } });
  fireEvent.change(screen.getByLabelText('CEP'), { target: { value: '04010100' } });
  fireEvent.change(screen.getByLabelText('Bairro'), { target: { value: 'Vila Mariana' } });
  fireEvent.change(screen.getByLabelText('Cidade'), { target: { value: 'São Paulo' } });
  fireEvent.change(screen.getByLabelText('Dia'), { target: { value: 'QUA' } });
  if (extras.semConsentimento !== true) fireEvent.click(screen.getByRole('checkbox', { name: /O visitante autorizou/ }));
  if (extras.email) fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: extras.email } });
}

beforeEach(() => {
  window.localStorage.clear();
  window.scrollTo = () => {};
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe.skipIf(!modoReal)('Integração front ↔ back (API real)', () => {
  describe('Login e sessão', () => {
    it('senha errada mostra a mensagem enviada pelo servidor e permanece no login', async () => {
      await entrar('voluntario@demo.com', 'senha-errada');
      const alerta = await screen.findByRole('alert', {}, ESPERA);
      expect(alerta.textContent).toContain('E-mail ou senha inválidos');
      expect(screen.getByRole('heading', { name: 'Entrar' })).toBeTruthy();
      expect(tokenStore.get()).toBeNull();
    });

    it('e-mail mal formatado é barrado antes de chamar a API', async () => {
      const chamada = vi.spyOn(globalThis, 'fetch');
      await entrar('isso-nao-e-email');
      expect((await screen.findByRole('alert')).textContent).toContain('Informe um e-mail válido');
      expect(chamada).not.toHaveBeenCalled();
    });

    it('servidor fora do ar mostra mensagem de conexão, sem quebrar a tela', async () => {
      vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'));
      await entrar('voluntario@demo.com');
      expect((await screen.findByRole('alert', {}, ESPERA)).textContent).toContain('Sem conexão com o servidor');
    });

    it('token inválido guardado no navegador leva de volta ao login', async () => {
      const b64 = (o) => btoa(JSON.stringify(o)).replace(/=/g, '');
      const falso = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 1, exp: Math.floor(Date.now() / 1000) + 3600 })}.assinatura-falsa`;
      tokenStore.set(falso);
      ir('/membros');
      render(<App />);
      expect(await screen.findByRole('heading', { name: 'Entrar' }, ESPERA)).toBeTruthy();
      expect(tokenStore.get()).toBeNull();
    });

    it('sessão que expira durante o uso encerra a sessão ao primeiro 401', async () => {
      await entrarComoVoluntario();
      tokenStore.set('token.invalido.agora');
      navegar('Membros');
      expect(await screen.findByRole('heading', { name: 'Entrar' }, ESPERA)).toBeTruthy();
      expect(tokenStore.get()).toBeNull();
    });
  });

  describe('Voluntário', () => {
    it('cadastra membro deixando e-mail e indicador em branco e é levado à triagem', async () => {
      await entrarComoVoluntario();
      fireEvent.click(screen.getByRole('link', { name: /Cadastrar novo membro/ }));
      await screen.findByRole('heading', { name: 'Cadastrar membro' });
      preencherMembro(`Paulo Henrique ${sufixo}`);
      fireEvent.click(screen.getByRole('button', { name: 'Cadastrar e triar' }));
      await screen.findByRole('heading', { name: 'Encontrar a célula ideal' }, ESPERA);
      expect(await screen.findByText('Melhor opção', {}, ESPERA)).toBeTruthy();
    });

    it('conclui a triagem automática e vê a confirmação de conexão', async () => {
      await entrarComoVoluntario();
      fireEvent.click(screen.getByRole('link', { name: /Cadastrar novo membro/ }));
      await screen.findByRole('heading', { name: 'Cadastrar membro' });
      preencherMembro(`Triagem Auto ${sufixo}`);
      fireEvent.click(screen.getByRole('button', { name: 'Cadastrar e triar' }));
      await screen.findByText('Melhor opção', {}, ESPERA);
      fireEvent.click(screen.getAllByRole('button', { name: /Escolher/ })[0]);
      const dialogo = await screen.findByRole('dialog');
      fireEvent.click(within(dialogo).getByRole('button', { name: 'Confirmar alocação' }));
      expect(await screen.findByText('Conexão realizada!', {}, ESPERA)).toBeTruthy();
    });

    it('e-mail já cadastrado: o erro do servidor aparece no campo e o formulário não se perde', async () => {
      const email = `repetido-${sufixo}@teste.com`;
      await sessaoComo('voluntario@demo.com');
      await membroService.criar({
        nomeCompleto: 'Primeiro Cadastro', dataNascimento: '2000-01-01', genero: 'F', estadoCivil: 'SOLTEIRO',
        telefone: '(11) 91234-5678', email, cep: '04010-100', bairro: 'Vila Mariana',
        consentimentoLgpd: true,
      });
      tokenStore.clear();
      await entrarComoVoluntario();
      fireEvent.click(screen.getByRole('link', { name: /Cadastrar novo membro/ }));
      await screen.findByRole('heading', { name: 'Cadastrar membro' });
      preencherMembro(`Segundo Cadastro ${sufixo}`, { email });
      fireEvent.click(screen.getByRole('button', { name: 'Cadastrar e triar' }));
      expect(await screen.findByText('E-mail já cadastrado.', {}, ESPERA)).toBeTruthy();
      expect(screen.getByLabelText('Nome completo').value).toBe(`Segundo Cadastro ${sufixo}`);
    });

    it('formulário incompleto é barrado no cliente com os campos destacados', async () => {
      await entrarComoVoluntario();
      fireEvent.click(screen.getByRole('link', { name: /Cadastrar novo membro/ }));
      await screen.findByRole('heading', { name: 'Cadastrar membro' });
      const chamada = vi.spyOn(globalThis, 'fetch');
      fireEvent.click(screen.getByRole('button', { name: 'Cadastrar e triar' }));
      expect(await screen.findByText('Informe nome e sobrenome.')).toBeTruthy();
      expect(screen.getByText('Selecione o gênero.')).toBeTruthy();
      expect(chamada.mock.calls.filter(([url]) => String(url).includes('/membros')).length).toBe(0);
    });

    it('sem a autorização LGPD o cadastro é barrado no cliente e nada é enviado', async () => {
      await entrarComoVoluntario();
      fireEvent.click(screen.getByRole('link', { name: /Cadastrar novo membro/ }));
      await screen.findByRole('heading', { name: 'Cadastrar membro' });
      preencherMembro(`Sem Consentimento ${sufixo}`, { semConsentimento: true });
      const chamada = vi.spyOn(globalThis, 'fetch');
      fireEvent.click(screen.getByRole('button', { name: 'Cadastrar e triar' }));
      expect(await screen.findByText('Confirme a autorização do visitante para continuar.')).toBeTruthy();
      expect(chamada.mock.calls.filter(([url]) => String(url).includes('/membros')).length).toBe(0);
    });

    it('triagem manual na fila aloca o membro na célula escolhida', async () => {
      await sessaoComo('voluntario@demo.com');
      const m = await membroService.criar({
        nomeCompleto: `Fila Manual ${sufixo}`, dataNascimento: '2001-03-15', genero: 'M', estadoCivil: 'SOLTEIRO',
        telefone: '(11) 98765-4321', cep: '04010-100', bairro: 'Vila Mariana',
        consentimentoLgpd: true,
      });
      tokenStore.clear();
      await entrarComoVoluntario();
      navegar('Triagem');
      await screen.findByText(m.nomeCompleto, {}, ESPERA);
      fireEvent.click(screen.getByRole('button', { name: /Triagem manual/ }));
      const select = await screen.findByLabelText(`Célula para ${m.nomeCompleto}`);
      const opcao = within(select).getAllByRole('option').find((o) => /Vila Mariana - Jovens/.test(o.textContent));
      fireEvent.change(select, { target: { value: opcao.value } });
      fireEvent.click(within(select.closest('.list-row')).getByRole('button', { name: /Confirmar/ }));
      await waitFor(() => expect(screen.queryByLabelText(`Célula para ${m.nomeCompleto}`)).toBeNull(), ESPERA);
    });

    it('lista de espera abre sem erro e não mostra o menu de feedback', async () => {
      await entrarComoVoluntario();
      navegar('Lista de espera');
      expect(await screen.findByRole('heading', { name: 'Lista de espera' }, ESPERA)).toBeTruthy();
      expect(screen.queryByRole('link', { name: 'Feedback' })).toBeNull();
      expect(screen.queryByRole('link', { name: 'Dashboards' })).toBeNull();
    });

    it('acesso direto a páginas de outros perfis mostra "Acesso restrito"', async () => {
      await entrar('voluntario@demo.com');
      await screen.findByText(/Bem-vindo ao Conectus/, {}, ESPERA);
      window.history.pushState({}, '', '/feedback');
      window.dispatchEvent(new PopStateEvent('popstate'));
      expect(await screen.findByText('Acesso restrito', {}, ESPERA)).toBeTruthy();
    });
    it('acesso direto à assinatura mostra "Acesso restrito" (somente administrador)', async () => {
      await entrar('voluntario@demo.com');
      await screen.findByText(/Bem-vindo ao Conectus/, {}, ESPERA);
      window.history.pushState({}, '', '/assinatura');
      window.dispatchEvent(new PopStateEvent('popstate'));
      expect(await screen.findByText('Acesso restrito', {}, ESPERA)).toBeTruthy();
    });
  });

  describe('Líder', () => {
    it('vê somente os membros da própria célula na tela de membros', async () => {
      const m = await membroNaCelula(`Integrante Lider ${sufixo}`);
      await entrarComoLider();
      navegar('Membros');
      expect(await screen.findByText(m.nomeCompleto, {}, ESPERA)).toBeTruthy();
      expect(screen.getByRole('heading', { name: /Membros · Vila Mariana - Jovens/ })).toBeTruthy();
      expect(screen.queryByRole('link', { name: 'Triagem' })).toBeNull();
    });

    it('registra feedback rápido e o selo do membro é atualizado', async () => {
      const m = await membroNaCelula(`Feedback Rapido ${sufixo}`);
      await entrarComoLider();
      navegar('Feedback');
      const card = (await screen.findByText(m.nomeCompleto, {}, ESPERA)).closest('.card');
      fireEvent.click(within(card).getByRole('button', { name: /Participando/ }));
      await waitFor(() => expect(within(card).getByText('Participando', { selector: '.badge' })).toBeTruthy(), ESPERA);
    });

    it('registra avaliação completa deixando o próximo contato em branco', async () => {
      const m = await membroNaCelula(`Feedback Completo ${sufixo}`);
      await entrarComoLider();
      navegar('Feedback');
      const card = (await screen.findByText(m.nomeCompleto, {}, ESPERA)).closest('.card');
      fireEvent.click(within(card).getByRole('button', { name: /Avaliação completa/ }));
      const dialogo = await screen.findByRole('dialog');
      fireEvent.change(within(dialogo).getByLabelText('Status de adaptação'), { target: { value: 'RESPONDEU' } });
      fireEvent.change(within(dialogo).getByLabelText('Nota de integração'), { target: { value: '4' } });
      fireEvent.click(within(dialogo).getByRole('button', { name: 'Registrar feedback' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), ESPERA);
      await waitFor(() => expect(within(card).getByText(/nota 4\/5/)).toBeTruthy(), ESPERA);
    });

    it('avaliação completa sem status ou nota é barrada com mensagem', async () => {
      const m = await membroNaCelula(`Feedback Vazio ${sufixo}`);
      await entrarComoLider();
      navegar('Feedback');
      const card = (await screen.findByText(m.nomeCompleto, {}, ESPERA)).closest('.card');
      fireEvent.click(within(card).getByRole('button', { name: /Avaliação completa/ }));
      const dialogo = await screen.findByRole('dialog');
      fireEvent.click(within(dialogo).getByRole('button', { name: 'Registrar feedback' }));
      expect(await within(dialogo).findByText('Informe o status de adaptação e a nota de integração.')).toBeTruthy();
    });

    it('exige o motivo para registrar a saída e depois remove o membro da célula', async () => {
      const m = await membroNaCelula(`Saida Lider ${sufixo}`);
      await entrarComoLider();
      navegar('Feedback');
      const card = (await screen.findByText(m.nomeCompleto, {}, ESPERA)).closest('.card');
      fireEvent.click(within(card).getByRole('button', { name: /Retirar/ }));
      const dialogo = await screen.findByRole('dialog');
      fireEvent.click(within(dialogo).getByRole('button', { name: 'Confirmar saída' }));
      expect(await within(dialogo).findByText('Informe o motivo da saída.')).toBeTruthy();
      fireEvent.change(within(dialogo).getByLabelText('Motivo da saída'), { target: { value: 'Mudou de bairro' } });
      fireEvent.click(within(dialogo).getByRole('button', { name: 'Confirmar saída' }));
      await waitFor(() => expect(screen.queryByText(m.nomeCompleto)).toBeNull(), ESPERA);
    });

    it('acesso direto à assinatura mostra "Acesso restrito" (somente administrador)', async () => {
      await entrar('lider1@demo.com');
      await screen.findByText(/Bem-vindo ao Conectus/, {}, ESPERA);
      window.history.pushState({}, '', '/assinatura');
      window.dispatchEvent(new PopStateEvent('popstate'));
      expect(await screen.findByText('Acesso restrito', {}, ESPERA)).toBeTruthy();
    });

    it('acesso direto à triagem mostra "Acesso restrito"', async () => {
      await entrar('lider1@demo.com');
      await screen.findByText(/Bem-vindo ao Conectus/, {}, ESPERA);
      window.history.pushState({}, '', '/triagem');
      window.dispatchEvent(new PopStateEvent('popstate'));
      expect(await screen.findByText('Acesso restrito', {}, ESPERA)).toBeTruthy();
    });

    it('feedback direto pelo serviço com datas nulas é aceito pela API', async () => {
      const m = await membroNaCelula(`Feedback Servico ${sufixo}`);
      await sessaoComo('lider1@demo.com');
      const r = await feedbackService.registrar({
        idMembro: m.idMembro, statusAdaptacao: 'PARTICIPANDO', notaIntegracao: 5, permaneceuNaCelula: true,
        dataVisita: null, dataProximoContato: null,
      });
      expect(r.statusAdaptacao).toBe('PARTICIPANDO');
    });
  });
});
