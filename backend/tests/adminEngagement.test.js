require('dotenv').config({ path: require('path').resolve(__dirname, '../.env.test') });
const request = require('supertest');
const app = require('../server');
const { createTestAdmin } = require('./helpers/adminSeed');

let admin;

beforeAll(async () => {
  admin = await createTestAdmin('admin');
});

afterAll(async () => {
  await admin?.cleanup();
});

describe('GET /api/admin/metrics/engagement', () => {
  it.each([
    ['7d', 7],
    ['30d', 30],
    ['90d', 90],
  ])('200 — range %s devolve %i dias de série', async (range, days) => {
    const res = await request(app).get('/api/admin/metrics/engagement').query({ range }).set(admin.auth);

    expect(res.status).toBe(200);
    expect(res.body.data.range).toBe(range);
    expect(res.body.data.dau).toHaveLength(days);
    expect(res.body.data.sessions_completed_by_day).toHaveLength(days);
    expect(res.body.data.mau).toBeGreaterThanOrEqual(res.body.data.wau);
    expect(res.body.data.avg_streak).toBeGreaterThanOrEqual(0);
    expect(res.body.data.avg_streak).toBeLessThanOrEqual(7);
  });

  it('200 — range inválido cai no padrão de 30 dias', async () => {
    const res = await request(app).get('/api/admin/metrics/engagement').query({ range: 'xyz' }).set(admin.auth);
    expect(res.status).toBe(200);
    expect(res.body.data.range).toBe('30d');
  });

  it('200 — período personalizado devolve um ponto por dia do período', async () => {
    const res = await request(app)
      .get('/api/admin/metrics/engagement')
      .query({ from: '2026-11-01', to: '2026-11-10' })
      .set(admin.auth);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ range: 'custom', from: '2026-11-01', to: '2026-11-10' });
    expect(res.body.data.dau).toHaveLength(10);
    expect(res.body.data.dau[0].day).toBe('2026-11-01');
    expect(res.body.data.sessions_completed_by_day.at(-1).day).toBe('2026-11-10');
  });

  it.each([
    ['só uma data', { from: '2026-11-01' }],
    ['formato inválido', { from: '01/11/2026', to: '10/11/2026' }],
    ['data inexistente', { from: '2026-02-30', to: '2026-03-02' }],
    ['inicial depois da final', { from: '2026-11-10', to: '2026-11-01' }],
    ['data final no futuro', { from: '2026-11-01', to: '2999-01-01' }],
    ['período maior que 366 dias', { from: '2024-01-01', to: '2025-12-31' }],
  ])('400 — período inválido (%s)', async (_label, query) => {
    const res = await request(app).get('/api/admin/metrics/engagement').query(query).set(admin.auth);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('INVALID_PERIOD');
  });
});
