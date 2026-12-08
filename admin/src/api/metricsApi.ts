import { apiFetch } from './client';

export interface OverviewMetrics {
  total_users: number;
  new_users_24h: number;
  new_users_7d: number;
  new_users_30d: number;
  premium_users: number;
  premium_rate: number;
  sessions_completed_total: number;
  active_challenges: number;
  /** null quando a migration 008 (reports.status) ainda não foi rodada */
  open_reports: number | null;
  user_growth: Array<{ day: string; new_users: number; total_users: number }>;
}

export const getOverview = () => apiFetch<OverviewMetrics>('/api/admin/metrics/overview');

export type EngagementRange = '7d' | '30d' | '90d';

export interface EngagementMetrics {
  range: EngagementRange | 'custom';
  /** Primeiro e último dia da série ("YYYY-MM-DD") */
  from: string;
  to: string;
  dau: Array<{ day: string; active_users: number }>;
  wau: number;
  mau: number;
  /** Média de dias marcados (0–7) por quem escolheu exercício na semana atual */
  avg_streak: number;
  weekly_participants: number;
  sessions_completed_by_day: Array<{ day: string; count: number }>;
}

/** Período fixo (7/30/90 dias) ou personalizado (datas "YYYY-MM-DD") */
export type EngagementPeriod = { range: EngagementRange } | { from: string; to: string };

export const getEngagement = (period: EngagementPeriod) => {
  const query = 'range' in period ? `range=${period.range}` : `from=${period.from}&to=${period.to}`;
  return apiFetch<EngagementMetrics>(`/api/admin/metrics/engagement?${query}`);
};

export interface PremiumMetrics {
  period: { from: string; to: string };
  active_premium_users: number;
  active_by_source: { stripe: number; admin: number };
  active_by_plan: { monthly: number; annual: number };
  new_subscriptions: number;
  new_admin_grants: number;
  cancellations: number;
  churn_rate: number;
  /** Receita recorrente mensal em centavos (anual ÷ 12) */
  mrr_cents: number;
}

export const getPremiumMetrics = (days = 30) =>
  apiFetch<PremiumMetrics>(`/api/admin/metrics/premium?days=${days}`);
