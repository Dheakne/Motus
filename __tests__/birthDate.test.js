import { ageOn, birthDateError, parseBirthDate } from '../src/utils/birthDate';

// Data fixa para os testes não dependerem do dia em que rodam
const TODAY = new Date(2026, 11, 2); // 02/12/2026

describe('birthDate (RNE-015)', () => {
  describe('parseBirthDate', () => {
    test('aceita DD/MM/AAAA', () => {
      const d = parseBirthDate('15/01/1990');
      expect([d.getDate(), d.getMonth(), d.getFullYear()]).toEqual([15, 0, 1990]);
    });
    test('aceita só os 8 dígitos', () => {
      expect(parseBirthDate('15011990')).not.toBeNull();
    });
    test('recusa data inexistente (31/02)', () => {
      expect(parseBirthDate('31/02/2000')).toBeNull();
    });
    test('recusa formato incompleto', () => {
      expect(parseBirthDate('15/01/90')).toBeNull();
    });
  });

  describe('ageOn', () => {
    test('aniversário hoje conta o ano completo', () => {
      expect(ageOn(new Date(2008, 11, 2), TODAY)).toBe(18);
    });
    test('véspera do aniversário ainda não conta', () => {
      expect(ageOn(new Date(2008, 11, 3), TODAY)).toBe(17);
    });
  });

  describe('birthDateError', () => {
    test('data vazia é obrigatória', () => {
      expect(birthDateError('', TODAY)).toBe('Informe sua data de nascimento');
    });
    test('data inválida', () => {
      expect(birthDateError('99/99/9999', TODAY)).toMatch(/inválida/);
    });
    test('data no futuro é inválida', () => {
      expect(birthDateError('01/01/2030', TODAY)).toMatch(/inválida/);
    });
    test('17 anos é recusado', () => {
      expect(birthDateError('03/12/2008', TODAY)).toMatch(/18 anos/);
    });
    test('18 anos completos hoje é aceito', () => {
      expect(birthDateError('02/12/2008', TODAY)).toBeNull();
    });
    test('adulto é aceito', () => {
      expect(birthDateError('15/01/1990', TODAY)).toBeNull();
    });
  });
});
