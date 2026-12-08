const handle = require('./handle');
const { getOverview, getEngagement } = require('../../services/admin/metricsService');
const { getPremiumReport } = require('../../services/premiumReportService');
const { daysAgoIso, toDayKey } = require('../../utils/metricsUtils');
const { httpError } = require('../../utils/adminQuery');

const PREMIUM_PERIODS = new Set([7, 30, 90]);
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_PERIOD_DAYS = 366;

/**
 * Lê ?from=YYYY-MM-DD&to=YYYY-MM-DD. Sem os dois, devolve null (usa o range).
 * @throws 400 INVALID_PERIOD se as datas forem inválidas
 */
function parsePeriod({ from, to }) {
  if (!from && !to) return null;
  const invalid = (message) => httpError(400, 'INVALID_PERIOD', message);
  const isDay = (v) => typeof v === 'string' && DAY_RE.test(v) && new Date(`${v}T12:00:00Z`).toISOString().startsWith(v);
  if (!isDay(from) || !isDay(to)) throw invalid('Informe a data inicial e a final no formato AAAA-MM-DD.');
  if (from > to) throw invalid('A data inicial deve ser anterior ou igual à data final.');
  if (to > toDayKey(new Date())) throw invalid('A data final não pode ser no futuro.');
  const days = (new Date(`${to}T12:00:00Z`) - new Date(`${from}T12:00:00Z`)) / 86400000 + 1;
  if (days > MAX_PERIOD_DAYS) throw invalid(`O período pode ter no máximo ${MAX_PERIOD_DAYS} dias.`);
  return { from, to };
}

/**
 * GET /api/admin/metrics/overview
 * KPIs gerais da plataforma + crescimento de usuários (30 dias).
 */
exports.overview = handle(() => getOverview());

/**
 * GET /api/admin/metrics/engagement?range=7d|30d|90d
 * GET /api/admin/metrics/engagement?from=YYYY-MM-DD&to=YYYY-MM-DD (período personalizado)
 * DAU/WAU/MAU, média de dias marcados na semana e sessões concluídas por dia.
 */
exports.engagement = handle((req) => getEngagement(req.query.range, parsePeriod(req.query)));

/**
 * GET /api/admin/metrics/premium?days=7|30|90
 * Assinantes ativos (pagantes × liberados), planos, MRR, novos e cancelamentos no período.
 * Usa o premiumReportService (PLANO_PREMIUM.md, seção 9).
 */
exports.premium = handle((req) => {
  const days = PREMIUM_PERIODS.has(Number(req.query.days)) ? Number(req.query.days) : 30;
  return getPremiumReport({ from: daysAgoIso(days), to: new Date().toISOString() });
});
