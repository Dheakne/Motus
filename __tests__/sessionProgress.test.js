import {
  MIN_LISTEN_MS,
  accumulateListened,
  canRegisterCompletion,
  levelFromPoints,
  pointsForSession,
  startOfDayISO,
} from '../src/utils/sessionProgress';

describe('sessionProgress', () => {
  describe('accumulateListened (escuta real, RNE-002)', () => {
    test('soma o avanço normal do player (~500 ms)', () => {
      expect(accumulateListened(0, 1000, 1500)).toBe(500);
    });
    test('ignora salto para frente de 10 s (botão avançar)', () => {
      expect(accumulateListened(3000, 5000, 15000)).toBe(3000);
    });
    test('ignora pular direto para o fim', () => {
      expect(accumulateListened(0, 0, 600000)).toBe(0);
    });
    test('ignora volta (botão retroceder)', () => {
      expect(accumulateListened(8000, 20000, 10000)).toBe(8000);
    });
    test('ignora atualização sem avanço', () => {
      expect(accumulateListened(500, 2000, 2000)).toBe(500);
    });
  });

  describe('canRegisterCompletion (mínimo de 60 s, RNE-002)', () => {
    test('59,9 s de escuta não registra', () => {
      expect(canRegisterCompletion(MIN_LISTEN_MS - 100)).toBe(false);
    });
    test('exatamente 60 s registra', () => {
      expect(canRegisterCompletion(MIN_LISTEN_MS)).toBe(true);
    });
    test('escuta só com saltos não chega aos 60 s', () => {
      let listened = 0;
      let pos = 0;
      for (let i = 0; i < 30; i++) {
        listened = accumulateListened(listened, pos, pos + 10000);
        pos += 10000;
      }
      expect(canRegisterCompletion(listened)).toBe(false);
    });
  });

  describe('pointsForSession (uma vez por sessão por dia, RNE-010)', () => {
    test('primeira conclusão do dia: 1 ponto por minuto', () => {
      expect(pointsForSession(10, false)).toBe(10);
    });
    test('sessão já pontuada hoje: zero pontos', () => {
      expect(pointsForSession(10, true)).toBe(0);
    });
    test('duração ausente não gera pontos negativos', () => {
      expect(pointsForSession(undefined, false)).toBe(0);
    });
  });

  describe('startOfDayISO (limite do "por dia", RNE-010)', () => {
    test('qualquer horário do dia cai na meia-noite local do mesmo dia', () => {
      const start = new Date(startOfDayISO(new Date(2026, 11, 2, 15, 42, 10)));
      expect(start.getFullYear()).toBe(2026);
      expect(start.getMonth()).toBe(11);
      expect(start.getDate()).toBe(2);
      expect(start.getHours()).toBe(0);
      expect(start.getMinutes()).toBe(0);
    });
    test('23:59 ainda pertence ao mesmo dia', () => {
      const a = startOfDayISO(new Date(2026, 11, 2, 0, 0, 0));
      const b = startOfDayISO(new Date(2026, 11, 2, 23, 59, 59));
      expect(a).toBe(b);
    });
    test('virada do dia muda o limite', () => {
      const hoje = startOfDayISO(new Date(2026, 11, 2, 23, 59, 59));
      const amanha = startOfDayISO(new Date(2026, 11, 3, 0, 0, 1));
      expect(hoje).not.toBe(amanha);
    });
  });

  describe('levelFromPoints (nível derivado dos pontos, RNE-011)', () => {
    test('0 pontos é nível 1', () => {
      expect(levelFromPoints(0)).toBe(1);
    });
    test('49 pontos ainda é nível 1', () => {
      expect(levelFromPoints(49)).toBe(1);
    });
    test('50 pontos sobe para nível 2', () => {
      expect(levelFromPoints(50)).toBe(2);
    });
    test('125 pontos é nível 3', () => {
      expect(levelFromPoints(125)).toBe(3);
    });
    test('valor nulo ou negativo é tratado como 0', () => {
      expect(levelFromPoints(null)).toBe(1);
      expect(levelFromPoints(-10)).toBe(1);
    });
  });
});
