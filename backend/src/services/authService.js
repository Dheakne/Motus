const supabase = require('../config/supabase');
const createAuthClient = require('../config/supabaseAuth');
const logger = require('../utils/logger');

// Idade mínima para criar conta (RNE-015). O app repete a regra em src/utils/birthDate.js.
exports.MIN_AGE = 18;

/** Idade completa em anos na data `today`. */
exports.ageOn = (birth, today = new Date()) => {
  let age = today.getFullYear() - birth.getFullYear();
  const hadBirthday =
    today.getMonth() > birth.getMonth() ||
    (today.getMonth() === birth.getMonth() && today.getDate() >= birth.getDate());
  if (!hadBirthday) age -= 1;
  return age;
};

exports.parseAdultBirthDate = (birthDate, today = new Date()) => {
  const invalidDate = () => {
    const err = new Error('Data de nascimento inválida. Use o formato DD/MM/YYYY');
    err.code = 'INVALID_BIRTH_DATE';
    err.status = 400;
    return err;
  };

  const parts = (birthDate || '').split('/');
  if (parts.length !== 3) throw invalidDate();
  const [day, month, year] = parts;
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  if (
    isNaN(date.getTime()) ||
    date.getDate() !== Number(day) ||
    date.getMonth() !== Number(month) - 1 ||
    date.getFullYear() !== Number(year) ||
    date > today
  ) {
    throw invalidDate();
  }
  if (exports.ageOn(date, today) < exports.MIN_AGE) {
    const err = new Error('O Motus é destinado a pessoas com 18 anos ou mais');
    err.code = 'UNDERAGE';
    err.status = 400;
    throw err;
  }
  return `${year}-${month}-${day}`;
};

/**
 * Autentica um usuário existente e retorna a sessão com o perfil.
 * @param {string} email
 * @param {string} password
 * @returns {Promise<object>} Sessão Supabase + perfil do usuário
 */
exports.loginUser = async (email, password) => {
  const { data: session, error: authError } = await createAuthClient().auth.signInWithPassword({
    email,
    password,
  });

  if (authError || !session?.user) {
    const err = new Error('Email ou senha incorretos');
    err.code = 'INVALID_CREDENTIALS';
    err.status = 401;
    throw err;
  }

  const { data: profile, error: profileError } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('user_id', session.user.id)
    .maybeSingle();

  if (profileError) {
    const err = new Error('Erro ao buscar perfil do usuário');
    err.code = 'INTERNAL_ERROR';
    err.status = 500;
    throw err;
  }

  return {
    access_token: session.session.access_token,
    refresh_token: session.session.refresh_token,
    expires_in: session.session.expires_in,
    token_type: 'bearer',
    user: {
      id: session.user.id,
      email: session.user.email,
      created_at: session.user.created_at,
    },
    profile,
  };
};

/**
 * Cadastra novo usuário no Supabase Auth e cria o perfil na tabela user_profiles.
 * @param {object} params
 * @param {string} params.email
 * @param {string} params.password
 * @param {string} params.name
 * @param {string} params.lastName
 * @param {string} [params.phone]
 * @param {string} params.birthDate - formato DD/MM/YYYY, obrigatório (RNE-015)
 * @returns {Promise<object>} Sessão Supabase + perfil criado
 */
exports.registerUser = async ({
  email,
  password,
  name,
  lastName,
  phone,
  birthDate,
  consent_terms,
  consent_health_data,
}) => {
  const parsedBirthDate = exports.parseAdultBirthDate(birthDate);

  const { data: session, error: authError } = await createAuthClient().auth.signUp({
    email,
    password,
  });

  if (authError) {
    if (
      authError.message?.toLowerCase().includes('already registered') ||
      authError.message?.toLowerCase().includes('already been registered')
    ) {
      const err = new Error('Este email já está cadastrado');
      err.code = 'EMAIL_ALREADY_EXISTS';
      err.status = 409;
      throw err;
    }
    const err = new Error('Erro ao criar conta');
    err.code = 'INTERNAL_ERROR';
    err.status = 500;
    throw err;
  }

  // Supabase retorna sucesso obfuscado (identities vazio) quando o email já existe.
  // Sem isso, o código seguiria para o insert em user_profiles e quebraria com 500
  // por colisão de PK em vez de retornar 409.
  if (session.user?.identities?.length === 0) {
    const err = new Error('Este email já está cadastrado');
    err.code = 'EMAIL_ALREADY_EXISTS';
    err.status = 409;
    throw err;
  }

  const userId = session.user.id;

  const { data: profile, error: profileError } = await supabase
    .from('user_profiles')
    .insert([
      {
        user_id: userId,
        display_name: name,
        full_name: `${name} ${lastName}`.trim(),
        phone: phone || '',
        birth_date: parsedBirthDate,
        level: 1,
        total_points: 0,
        has_seen_tutus: false,
        is_premium: false,
        consent_terms: consent_terms || false,
        consent_health_data: consent_health_data || false,
        consented_at:
          consent_terms && consent_health_data ? new Date().toISOString() : null,
      },
    ])
    .select()
    .single();

  if (profileError) {
    logger.error({ userId, profileError }, 'CRITICAL: user_profiles insert failed after auth.signUp');
    const err = new Error('Erro ao criar perfil do usuário');
    err.code = 'INTERNAL_ERROR';
    err.status = 500;
    throw err;
  }

  return {
    access_token: session.session?.access_token,
    refresh_token: session.session?.refresh_token,
    expires_in: session.session?.expires_in,
    token_type: 'bearer',
    user: {
      id: session.user.id,
      email: session.user.email,
      created_at: session.user.created_at,
    },
    profile,
  };
};

exports.completeProfile = async (user, { name, lastName, phone, birthDate }) => {
  const { data: existing, error: fetchError } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();

  if (fetchError) {
    const err = new Error('Erro ao buscar perfil');
    err.code = 'INTERNAL_ERROR';
    err.status = 500;
    throw err;
  }

  let parsedBirthDate;
  try {
    parsedBirthDate = exports.parseAdultBirthDate(birthDate);
  } catch (err) {
    if (err.code === 'UNDERAGE' && !existing) {
      const { error: deleteError } = await supabase.auth.admin.deleteUser(user.id);
      if (deleteError) logger.error({ userId: user.id, deleteError }, 'Falha ao apagar conta de menor');
    }
    throw err;
  }

  const fullName = `${name} ${lastName}`.trim();
  const consentFields = {
    birth_date: parsedBirthDate,
    consent_terms: true,
    consent_health_data: true,
    consented_at: new Date().toISOString(),
  };

  let query;
  if (existing) {
    query = supabase
      .from('user_profiles')
      .update({
        ...consentFields,
        display_name: existing.display_name || name,
        full_name: existing.full_name || fullName,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', user.id);
  } else {
    query = supabase.from('user_profiles').insert([
      {
        user_id: user.id,
        display_name: name,
        full_name: fullName,
        phone: phone || '',
        level: 1,
        total_points: 0,
        has_seen_tutus: false,
        is_premium: false,
        ...consentFields,
      },
    ]);
  }

  const { data: profile, error: saveError } = await query.select().single();
  if (saveError) {
    logger.error({ userId: user.id, saveError }, 'Falha ao completar perfil');
    const err = new Error('Erro ao salvar o perfil');
    err.code = 'INTERNAL_ERROR';
    err.status = 500;
    throw err;
  }
  return profile;
};
