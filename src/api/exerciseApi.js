import { api } from './api';
import { getAuthToken } from './authApi';

/**
 * Marca o dia de hoje no exercício semanal pelo backend (Seções 20 e 22.2).
 * O servidor calcula a semana e o dia no fuso de São Paulo e recusa marcar
 * o mesmo dia duas vezes (RNE-007): erro `ALREADY_MARKED`.
 */
export async function markTodayExercise() {
  return api.patch('/api/exercises/progress/mark-today', {}, await getAuthToken());
}
