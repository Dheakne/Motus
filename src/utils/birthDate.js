/**
 * Data de nascimento e idade mínima (RNE-015).
 * O cadastro exige a data, e só maiores de 18 anos concluem a conta.
 * O backend repete a mesma regra em authService.registerUser.
 */

export const MIN_AGE = 18;

/**
 * Converte "DD/MM/AAAA" (ou só os 8 dígitos) em Date (meia-noite local).
 * Retorna null para formato errado ou data inexistente (ex.: 31/02).
 */
export function parseBirthDate(value) {
  const digits = (value || "").replace(/\D/g, "");
  if (digits.length !== 8) return null;
  const day = Number(digits.slice(0, 2));
  const month = Number(digits.slice(2, 4));
  const year = Number(digits.slice(4, 8));
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

/** Idade completa em anos na data `today`. */
export function ageOn(birth, today = new Date()) {
  let age = today.getFullYear() - birth.getFullYear();
  const hadBirthday =
    today.getMonth() > birth.getMonth() ||
    (today.getMonth() === birth.getMonth() && today.getDate() >= birth.getDate());
  if (!hadBirthday) age -= 1;
  return age;
}

/**
 * Valida a data de nascimento do cadastro e do perfil.
 * Retorna a mensagem de erro, ou null se a data for válida.
 */
export function birthDateError(value, today = new Date()) {
  if (!value || !value.trim()) return "Informe sua data de nascimento";
  const birth = parseBirthDate(value);
  if (!birth || birth > today || birth.getFullYear() < 1900) {
    return "Data de nascimento inválida. Use o formato DD/MM/AAAA";
  }
  if (ageOn(birth, today) < MIN_AGE) {
    return "O Motus é destinado a pessoas com 18 anos ou mais";
  }
  return null;
}
