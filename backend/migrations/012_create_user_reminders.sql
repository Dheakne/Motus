-- Migration 012: cria a tabela user_reminders (lembretes configurados pelo usuário, RF-008)
-- Cada pessoa cria até 5 lembretes, cada um com tipo, horário e dias da semana.
-- A configuração fica na conta (acompanha o login em outro aparelho); as notificações
-- em si são locais e agendadas pelo app no aparelho.
-- Executar no Supabase SQL Editor

CREATE TABLE IF NOT EXISTS user_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  -- 'category' = lembrete de uma categoria de áudio; 'exercise' = exercício semanal
  kind text NOT NULL CHECK (kind IN ('category', 'exercise')),
  -- Categoria do lembrete (só para kind = 'category'). Se a categoria for apagada,
  -- o lembrete vai junto.
  category_id uuid REFERENCES categories(id) ON DELETE CASCADE,
  hour smallint NOT NULL CHECK (hour BETWEEN 0 AND 23),
  minute smallint NOT NULL CHECK (minute BETWEEN 0 AND 59),
  -- Dias da semana no padrão do JavaScript: 0 = domingo ... 6 = sábado
  days smallint[] NOT NULL CHECK (
    cardinality(days) BETWEEN 1 AND 7 AND days <@ ARRAY[0, 1, 2, 3, 4, 5, 6]::smallint[]
  ),
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz,
  CHECK ((kind = 'category') = (category_id IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS idx_user_reminders_user ON user_reminders (user_id);

-- Limite de 5 lembretes por pessoa, garantido no banco (o app também confere)
CREATE OR REPLACE FUNCTION enforce_user_reminders_limit()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF (SELECT count(*) FROM user_reminders WHERE user_id = NEW.user_id) >= 5 THEN
    RAISE EXCEPTION 'REMINDER_LIMIT: no máximo 5 lembretes por usuário'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_user_reminders_limit ON user_reminders;
CREATE TRIGGER trg_user_reminders_limit
  BEFORE INSERT ON user_reminders
  FOR EACH ROW EXECUTE FUNCTION enforce_user_reminders_limit();

-- O app grava com o login do próprio usuário (anon key + sessão): cada pessoa
-- lê, cria, altera e apaga só os próprios lembretes (RNE-001).
ALTER TABLE user_reminders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_reminders_select_own" ON user_reminders;
CREATE POLICY "user_reminders_select_own" ON user_reminders
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_reminders_insert_own" ON user_reminders;
CREATE POLICY "user_reminders_insert_own" ON user_reminders
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_reminders_update_own" ON user_reminders;
CREATE POLICY "user_reminders_update_own" ON user_reminders
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_reminders_delete_own" ON user_reminders;
CREATE POLICY "user_reminders_delete_own" ON user_reminders
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);
