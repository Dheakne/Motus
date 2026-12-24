require('dotenv').config({ path: require('path').resolve(__dirname, '../.env.test') });
const request = require('supertest');
const app = require('../server');
const { createTestUser, deleteTestUser, supabase } = require('./helpers/seed');

const PASSWORD = 'test123456';
const CONSENT = { consent_terms: true, consent_health_data: true };

async function createUserWithoutProfile() {
  const email = `google_like_${Date.now()}_${Math.random().toString(36).slice(2, 7)}@motus-test.com`;
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    email_confirm: true,
    password: PASSWORD,
  });
  if (error) throw error;
  return { user: data.user, email };
}

async function tokenFor(email, password = PASSWORD) {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return res.body.data?.access_token;
}

function birthDateYearsAgo(years) {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${now.getFullYear() - years}`;
}

describe('POST /api/auth/complete-profile', () => {
  const toDelete = [];

  afterAll(async () => {
    for (const id of toDelete) await deleteTestUser(id);
  });

  it('sem token (401)', async () => {
    const res = await request(app)
      .post('/api/auth/complete-profile')
      .send({ name: 'Ana', birthDate: '15/01/1990', ...CONSENT });
    expect(res.status).toBe(401);
  });

  it('conta nova (Google) ganha perfil completo (200)', async () => {
    const { user, email } = await createUserWithoutProfile();
    toDelete.push(user.id);
    const token = await tokenFor(email);

    const res = await request(app)
      .post('/api/auth/complete-profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Ana', lastName: 'Souza', birthDate: '15/01/1990', ...CONSENT });

    expect(res.status).toBe(200);
    expect(res.body.data.profile.display_name).toBe('Ana');
    expect(res.body.data.profile.birth_date).toBe('1990-01-15');
    expect(res.body.data.profile.consent_terms).toBe(true);
    expect(res.body.data.profile.consent_health_data).toBe(true);
    expect(res.body.data.profile.level).toBe(1);
  });

  it('conta antiga sem data completa o perfil sem perder pontos (200)', async () => {
    const testUser = await createTestUser();
    toDelete.push(testUser.user.id);
    await supabase
      .from('user_profiles')
      .update({ total_points: 42 })
      .eq('user_id', testUser.user.id);
    const token = await tokenFor(testUser.email, testUser.password);

    const res = await request(app)
      .post('/api/auth/complete-profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Outro', birthDate: '15/01/1990', ...CONSENT });

    expect(res.status).toBe(200);
    expect(res.body.data.profile.total_points).toBe(42);
    expect(res.body.data.profile.display_name).toBe('Test');
    expect(res.body.data.profile.birth_date).toBe('1990-01-15');
  });

  it('sem consentimentos (400)', async () => {
    const { user, email } = await createUserWithoutProfile();
    toDelete.push(user.id);
    const token = await tokenFor(email);

    const res = await request(app)
      .post('/api/auth/complete-profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Ana', birthDate: '15/01/1990', consent_terms: true });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('VALIDATION_ERROR');
  });

  it('menor de 18 em conta nova: recusa e apaga a conta (400)', async () => {
    const { user, email } = await createUserWithoutProfile();
    const token = await tokenFor(email);

    const res = await request(app)
      .post('/api/auth/complete-profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Ana', birthDate: birthDateYearsAgo(17), ...CONSENT });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('UNDERAGE');

    const { data } = await supabase.auth.admin.getUserById(user.id);
    expect(data?.user ?? null).toBeNull();
  });
});
