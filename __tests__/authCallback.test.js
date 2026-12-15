import { isProfileComplete, namesFromGoogle, parseAuthCallback } from '../src/utils/authCallback';

describe('authCallback (login com Google)', () => {
  describe('parseAuthCallback', () => {
    test('lê os tokens depois do "#"', () => {
      const url = 'motusapp://auth/callback#access_token=abc&refresh_token=def&expires_in=3600';
      expect(parseAuthCallback(url)).toEqual({ access_token: 'abc', refresh_token: 'def' });
    });
    test('funciona com o endereço do Expo Go', () => {
      const url = 'exp://192.168.1.40:8081/--/auth/callback#access_token=a&refresh_token=b';
      expect(parseAuthCallback(url).access_token).toBe('a');
    });
    test('lê o erro depois do "?"', () => {
      const url = 'motusapp://auth/callback?error=access_denied&error_description=Acesso+negado';
      expect(parseAuthCallback(url)).toEqual({ error: 'Acesso negado' });
    });
    test('lê o erro depois do "#"', () => {
      const url = 'motusapp://auth/callback#error=server_error&error_description=Falhou';
      expect(parseAuthCallback(url).error).toBe('Falhou');
    });
    test('sem tokens é erro', () => {
      expect(parseAuthCallback('motusapp://auth/callback').error).toBeTruthy();
    });
    test('sem endereço é cancelamento', () => {
      expect(parseAuthCallback(undefined).error).toBeTruthy();
    });
  });

  describe('isProfileComplete', () => {
    const full = { birth_date: '1990-01-15', consent_terms: true, consent_health_data: true };
    test('perfil completo', () => {
      expect(isProfileComplete(full)).toBe(true);
    });
    test('sem perfil (primeiro login com Google)', () => {
      expect(isProfileComplete(null)).toBe(false);
    });
    test('sem data de nascimento', () => {
      expect(isProfileComplete({ ...full, birth_date: null })).toBe(false);
    });
    test('sem consentimento de saúde', () => {
      expect(isProfileComplete({ ...full, consent_health_data: false })).toBe(false);
    });
  });

  describe('namesFromGoogle', () => {
    test('usa nome e sobrenome da conta', () => {
      expect(namesFromGoogle({ given_name: 'Ana', family_name: 'Souza' })).toEqual({
        name: 'Ana',
        lastName: 'Souza',
      });
    });
    test('divide o nome completo quando não há partes separadas', () => {
      expect(namesFromGoogle({ full_name: 'Ana Maria Souza' })).toEqual({
        name: 'Ana',
        lastName: 'Maria Souza',
      });
    });
    test('sem dados retorna vazio', () => {
      expect(namesFromGoogle({})).toEqual({ name: '', lastName: '' });
    });
  });
});
