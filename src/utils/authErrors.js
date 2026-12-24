const MESSAGES = {
  INVALID_CREDENTIALS: "Email ou senha incorretos",
  EMAIL_ALREADY_EXISTS: "Este email já está cadastrado",
  INVALID_BIRTH_DATE: "Data de nascimento inválida. Use o formato DD/MM/AAAA",
  UNDERAGE: "O Motus é destinado a pessoas com 18 anos ou mais",
};

export function authErrorMessage(err, fallback) {
  if (err?.status === 429) return "Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.";
  if (err?.status >= 500) return "O servidor está indisponível no momento. Tente novamente em instantes.";
  if (MESSAGES[err?.error]) return MESSAGES[err.error];
  if (err?.error && err.message) return err.message.split(";")[0];
  if (err instanceof TypeError) {
    return "Não foi possível conectar ao servidor. Verifique sua internet e tente novamente.";
  }
  return fallback;
}
