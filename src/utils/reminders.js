/**
 * Regras dos lembretes (RF-008 / RNE-014).
 * Lógica pura: textos, dias da semana, validação e destino ao tocar na notificação.
 */

export const MAX_REMINDERS = 5;

// Dias no padrão do JavaScript (Date.getDay): 0 = domingo ... 6 = sábado
export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

// Ordem de exibição começando na segunda, como o cartão semanal do app
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
export const DAY_LETTERS = { 0: "D", 1: "S", 2: "T", 3: "Q", 4: "Q", 5: "S", 6: "S" };
export const DAY_NAMES = { 0: "Dom", 1: "Seg", 2: "Ter", 3: "Qua", 4: "Qui", 5: "Sex", 6: "Sáb" };

/** expo-notifications usa 1 = domingo ... 7 = sábado. */
export function toExpoWeekday(jsDay) {
  return jsDay + 1;
}

/** "07:05" */
export function formatReminderTime(hour, minute) {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** Resumo dos dias: "Todos os dias", "Dias úteis", "Fins de semana" ou "Seg, Qua, Sex". */
export function daysLabel(days) {
  const set = new Set(days);
  if (set.size === 7) return "Todos os dias";
  if (set.size === 5 && [1, 2, 3, 4, 5].every((d) => set.has(d))) return "Dias úteis";
  if (set.size === 2 && set.has(0) && set.has(6)) return "Fins de semana";
  return WEEK_ORDER.filter((d) => set.has(d)).map((d) => DAY_NAMES[d]).join(", ");
}

/** Liga/desliga um dia, mantendo a ordem. Nunca deixa a lista vazia. */
export function toggleDay(days, day) {
  const set = new Set(days);
  if (set.has(day)) {
    if (set.size === 1) return [...days];
    set.delete(day);
  } else {
    set.add(day);
  }
  return ALL_DAYS.filter((d) => set.has(d));
}

/** Soma `delta` ao horário, dando a volta no dia. */
export function shiftTime(hour, minute, deltaMinutes) {
  const total = (((hour * 60 + minute + deltaMinutes) % 1440) + 1440) % 1440;
  return { hour: Math.floor(total / 60), minute: total % 60 };
}

/** Limita um valor digitado ao intervalo 0..max (hora: 23, minutos: 59). */
export function clampTime(value, max) {
  if (!Number.isFinite(value)) return 0;
  return Math.min(max, Math.max(0, Math.trunc(value)));
}

/** Erro de validação de um lembrete, ou null. */
export function reminderError(reminder, existingCount, isNew) {
  if (isNew && existingCount >= MAX_REMINDERS) {
    return `Você pode ter até ${MAX_REMINDERS} lembretes`;
  }
  if (!reminder.kind) return "Escolha o tipo do lembrete";
  if (reminder.kind === "category" && !reminder.category_id) {
    return "Escolha o tipo do lembrete";
  }
  if (!reminder.days || reminder.days.length === 0) {
    return "Escolha pelo menos um dia";
  }
  return null;
}

// Textos suaves, sem cobrança (pesquisa com usuários: 71,4% preferem notificações suaves)
const MESSAGES = {
  "Meditação": [
    "Que tal uma pausa para respirar? 🌿",
    "Alguns minutos de calma podem fazer diferença hoje.",
  ],
  "Gratidão": [
    "Pelo que você é grato hoje? 💛",
    "Um momento para notar as coisas boas do dia.",
  ],
  "Atenção Concentrada": [
    "Hora de recolher a atenção para o presente. 🎯",
    "Uma prática curta para ajudar no foco.",
  ],
  "Reflexão": [
    "Um tempo para olhar para dentro com carinho. 💡",
    "Que tal refletir um pouco sobre o seu dia?",
  ],
  "Descanso": [
    "Hora de desacelerar e preparar o descanso. 🌙",
    "Seu corpo merece uma pausa tranquila.",
  ],
};
const DEFAULT_MESSAGES = [
  "Um momento para cuidar de você, no seu ritmo. 🌿",
  "Que tal uma pausa para o seu bem-estar?",
];
const EXERCISE_MESSAGES = [
  "Seu exercício da semana está te esperando, no seu ritmo. 📖",
  "Um passo pequeno hoje já conta. Que tal o exercício da semana?",
];

/**
 * Título e texto da notificação. `variant` alterna entre as mensagens
 * (o app usa o dia da semana, para variar ao longo da semana).
 */
export function reminderContent(kind, categoryTitle, variant = 0) {
  if (kind === "exercise") {
    return {
      title: "Exercício semanal",
      body: EXERCISE_MESSAGES[variant % EXERCISE_MESSAGES.length],
    };
  }
  const list = MESSAGES[categoryTitle] || DEFAULT_MESSAGES;
  return {
    title: categoryTitle || "Motus",
    body: list[variant % list.length],
  };
}

/** Tela que abre ao tocar na notificação (nome da rota + parâmetros). */
export function reminderTarget(kind, category) {
  if (kind === "exercise") return { screen: "ExerciseList", params: {} };
  if (!category) return { screen: "Home", params: {} };
  return {
    screen: "Category",
    params: {
      categoryId: category.id,
      categoryTitle: category.title,
      categoryColor: category.color,
    },
  };
}
