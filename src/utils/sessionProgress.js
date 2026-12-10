/**
 * Regras de conclusão e pontuação das sessões de áudio.
 * RNE-002: só registra a conclusão com pelo menos 60 s de escuta real.
 * RNE-010: pontos atribuídos uma única vez por sessão a cada dia.
 * RNE-011: nível derivado do total de pontos.
 */

// Tempo mínimo de escuta real para a conclusão ser registrada (RNE-002)
export const MIN_LISTEN_MS = 60 * 1000;

// Maior salto entre duas atualizações do player que ainda conta como escuta.
// O player atualiza a cada ~500 ms; saltos maiores (avançar 10 s, pular para o
// fim) são navegação, não escuta.
export const MAX_TICK_MS = 2000;

// Pontos por minuto de duração da sessão
export const POINTS_PER_MINUTE = 1;

// Pontos necessários para subir cada nível
export const POINTS_PER_LEVEL = 50;

/**
 * Soma ao tempo escutado o trecho entre duas posições do player, ignorando
 * saltos para frente, voltas e atualizações fora de ordem.
 */
export function accumulateListened(listenedMs, previousPositionMs, currentPositionMs) {
  const delta = currentPositionMs - previousPositionMs;
  if (delta > 0 && delta <= MAX_TICK_MS) return listenedMs + delta;
  return listenedMs;
}

/** A conclusão só é registrada com pelo menos MIN_LISTEN_MS de escuta real. */
export function canRegisterCompletion(listenedMs) {
  return listenedMs >= MIN_LISTEN_MS;
}

/**
 * Início do dia (00:00 no horário do aparelho) da data informada, em ISO.
 * Delimita o "por dia" da RNE-010.
 */
export function startOfDayISO(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

/** Pontos da sessão: zero se a pessoa já recebeu pontos por ela hoje. */
export function pointsForSession(durationMinutes, alreadyRewarded) {
  if (alreadyRewarded) return 0;
  return Math.max(0, Math.round((durationMinutes || 0) * POINTS_PER_MINUTE));
}

/** Nível a partir do total de pontos: começa em 1 e sobe a cada POINTS_PER_LEVEL. */
export function levelFromPoints(totalPoints) {
  return Math.floor(Math.max(0, totalPoints || 0) / POINTS_PER_LEVEL) + 1;
}
