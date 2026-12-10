import {
  MAX_REMINDERS,
  clampTime,
  daysLabel,
  formatReminderTime,
  reminderContent,
  reminderError,
  reminderTarget,
  shiftTime,
  toExpoWeekday,
  toggleDay,
} from '../src/utils/reminders';

describe('reminders (RF-008)', () => {
  describe('toExpoWeekday', () => {
    test('domingo (0 no JS) vira 1 no expo-notifications', () => {
      expect(toExpoWeekday(0)).toBe(1);
    });
    test('sábado (6 no JS) vira 7', () => {
      expect(toExpoWeekday(6)).toBe(7);
    });
  });

  describe('formatReminderTime', () => {
    test('completa com zero à esquerda', () => {
      expect(formatReminderTime(7, 5)).toBe('07:05');
    });
  });

  describe('shiftTime', () => {
    test('avança 5 minutos', () => {
      expect(shiftTime(8, 0, 5)).toEqual({ hour: 8, minute: 5 });
    });
    test('passa da meia-noite para 00h', () => {
      expect(shiftTime(23, 30, 60)).toEqual({ hour: 0, minute: 30 });
    });
    test('volta de 00:00 para 23:55', () => {
      expect(shiftTime(0, 0, -5)).toEqual({ hour: 23, minute: 55 });
    });
  });

  describe('clampTime (valor digitado)', () => {
    test('minuto qualquer é aceito', () => {
      expect(clampTime(37, 59)).toBe(37);
    });
    test('minuto acima de 59 vira 59', () => {
      expect(clampTime(75, 59)).toBe(59);
    });
    test('hora acima de 23 vira 23', () => {
      expect(clampTime(99, 23)).toBe(23);
    });
    test('valor inválido vira 0', () => {
      expect(clampTime(NaN, 23)).toBe(0);
    });
  });

  describe('shiftTime de 1 em 1 minuto', () => {
    test('59 + 1 minuto vira a hora seguinte', () => {
      expect(shiftTime(8, 59, 1)).toEqual({ hour: 9, minute: 0 });
    });
  });

  describe('daysLabel', () => {
    test('todos os dias', () => {
      expect(daysLabel([0, 1, 2, 3, 4, 5, 6])).toBe('Todos os dias');
    });
    test('dias úteis', () => {
      expect(daysLabel([1, 2, 3, 4, 5])).toBe('Dias úteis');
    });
    test('fins de semana', () => {
      expect(daysLabel([6, 0])).toBe('Fins de semana');
    });
    test('lista começando na segunda', () => {
      expect(daysLabel([0, 1, 3])).toBe('Seg, Qua, Dom');
    });
  });

  describe('toggleDay', () => {
    test('desmarca um dia', () => {
      expect(toggleDay([1, 2, 3], 2)).toEqual([1, 3]);
    });
    test('marca um dia mantendo a ordem', () => {
      expect(toggleDay([1, 3], 2)).toEqual([1, 2, 3]);
    });
    test('não deixa ficar sem nenhum dia', () => {
      expect(toggleDay([4], 4)).toEqual([4]);
    });
  });

  describe('reminderError', () => {
    const valid = { kind: 'category', category_id: 'abc', days: [1] };
    test('lembrete válido', () => {
      expect(reminderError(valid, 0, true)).toBeNull();
    });
    test(`novo lembrete além do limite de ${MAX_REMINDERS}`, () => {
      expect(reminderError(valid, MAX_REMINDERS, true)).toMatch(/até 5/);
    });
    test('editar o 5º lembrete continua permitido', () => {
      expect(reminderError(valid, MAX_REMINDERS, false)).toBeNull();
    });
    test('sem tipo escolhido', () => {
      expect(reminderError({ ...valid, kind: null }, 0, true)).toMatch(/tipo/);
    });
    test('categoria sem categoria escolhida', () => {
      expect(reminderError({ ...valid, category_id: null }, 0, true)).toMatch(/tipo/);
    });
    test('exercício semanal não precisa de categoria', () => {
      expect(reminderError({ kind: 'exercise', category_id: null, days: [1] }, 0, true)).toBeNull();
    });
  });

  describe('reminderContent', () => {
    test('usa o nome da categoria como título', () => {
      expect(reminderContent('category', 'Meditação', 0).title).toBe('Meditação');
    });
    test('alterna a mensagem pelo dia', () => {
      const a = reminderContent('category', 'Gratidão', 0).body;
      const b = reminderContent('category', 'Gratidão', 1).body;
      expect(a).not.toBe(b);
    });
    test('categoria nova (criada no painel) usa mensagem genérica', () => {
      expect(reminderContent('category', 'Respiração', 0).body).toBeTruthy();
    });
    test('exercício semanal', () => {
      expect(reminderContent('exercise', null, 0).title).toBe('Exercício semanal');
    });
  });

  describe('reminderTarget', () => {
    test('exercício abre a lista de exercícios', () => {
      expect(reminderTarget('exercise').screen).toBe('ExerciseList');
    });
    test('categoria abre a tela da categoria com os parâmetros', () => {
      const t = reminderTarget('category', { id: 'c1', title: 'Meditação', color: '#fff' });
      expect(t).toEqual({
        screen: 'Category',
        params: { categoryId: 'c1', categoryTitle: 'Meditação', categoryColor: '#fff' },
      });
    });
  });
});
