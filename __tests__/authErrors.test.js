import { authErrorMessage } from '../src/utils/authErrors';

const FALLBACK = 'Não foi possível entrar. Tente novamente.';

describe('authErrorMessage', () => {
  test('email ou senha errados', () => {
    expect(authErrorMessage({ status: 401, error: 'INVALID_CREDENTIALS' }, FALLBACK)).toBe(
      'Email ou senha incorretos',
    );
  });

  test('mostra só a primeira mensagem de validação do servidor', () => {
    const err = {
      status: 400,
      error: 'VALIDATION_ERROR',
      message: 'Digite um email válido; A senha deve ter pelo menos 6 caracteres',
    };
    expect(authErrorMessage(err, FALLBACK)).toBe('Digite um email válido');
  });

  test('muitas tentativas', () => {
    expect(authErrorMessage({ status: 429 }, FALLBACK)).toMatch(/Muitas tentativas/);
  });

  test('servidor fora do ar', () => {
    expect(authErrorMessage({ status: 502 }, FALLBACK)).toMatch(/indisponível/);
  });

  test('sem internet', () => {
    expect(authErrorMessage(new TypeError('Network request failed'), FALLBACK)).toMatch(/internet/);
  });

  test('erro desconhecido usa a mensagem padrão', () => {
    expect(authErrorMessage(new Error('Something odd'), FALLBACK)).toBe(FALLBACK);
  });
});
