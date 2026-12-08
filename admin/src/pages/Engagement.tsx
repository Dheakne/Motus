import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getEngagement } from '../api/metricsApi';
import type { EngagementPeriod, EngagementRange } from '../api/metricsApi';
import KpiCard from '../components/KpiCard';
import ChartCard from '../components/charts/ChartCard';
import TrendChart from '../components/charts/TrendChart';
import BarsChart from '../components/charts/BarsChart';
import { ErrorBox } from '../components/QueryState';
import { formatDayLong, formatDayShort, formatDecimal, formatNumber } from '../utils/format';

const RANGES: Array<{ value: EngagementRange; label: string }> = [
  { value: '7d', label: '7 dias' },
  { value: '30d', label: '30 dias' },
  { value: '90d', label: '90 dias' },
];

const MAX_PERIOD_DAYS = 366;

const plural = (n: number, one: string, many: string) => `${formatNumber(n)} ${n === 1 ? one : many}`;

/** Data local como "YYYY-MM-DD" (formato do input type="date") */
const toInputDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const daysBetween = (from: string, to: string) =>
  Math.round((new Date(`${to}T12:00:00`).getTime() - new Date(`${from}T12:00:00`).getTime()) / 86400000) + 1;

/** Mensagem de erro do período personalizado, ou null se estiver válido */
function periodError(from: string, to: string, today: string): string | null {
  if (!from || !to) return 'Escolha a data inicial e a final.';
  if (from > to) return 'A data inicial deve ser anterior à data final.';
  if (to > today) return 'A data final não pode ser no futuro.';
  if (daysBetween(from, to) > MAX_PERIOD_DAYS) return `Escolha um período de até ${MAX_PERIOD_DAYS} dias.`;
  return null;
}

export default function Engagement() {
  const today = toInputDate(new Date());
  const [range, setRange] = useState<EngagementRange | 'custom'>('30d');
  // Período personalizado começa nos últimos 30 dias
  const [customFrom, setCustomFrom] = useState(() => toInputDate(new Date(Date.now() - 29 * 86400000)));
  const [customTo, setCustomTo] = useState(today);

  const customError = range === 'custom' ? periodError(customFrom, customTo, today) : null;
  const period: EngagementPeriod = range === 'custom' ? { from: customFrom, to: customTo } : { range };

  const { data, error, isPending, isFetching, refetch } = useQuery({
    queryKey: ['metrics', 'engagement', period],
    queryFn: () => getEngagement(period),
    placeholderData: keepPreviousData,
    enabled: !customError,
  });
  const chartSubtitle =
    data?.range === 'custom'
      ? `De ${formatDayLong(data.from)} a ${formatDayLong(data.to)}`
      : `Últimos ${RANGES.find((r) => r.value === data?.range)?.label ?? ''}`;

  return (
    <section>
      <div className="toolbar">
        <h2 className="page-title" style={{ margin: 0 }}>
          Engajamento
        </h2>
        <div className="tabs" role="group" aria-label="Período">
          {RANGES.map((r) => (
            <button
              key={r.value}
              className={`tab${r.value === range ? ' is-active' : ''}`}
              aria-pressed={r.value === range}
              onClick={() => setRange(r.value)}
            >
              {r.label}
            </button>
          ))}
          <button
            className={`tab${range === 'custom' ? ' is-active' : ''}`}
            aria-pressed={range === 'custom'}
            onClick={() => setRange('custom')}
          >
            Personalizado
          </button>
        </div>
      </div>

      {range === 'custom' && (
        <div className="period-picker">
          <label className="period-field">
            De
            <input
              className="input"
              type="date"
              value={customFrom}
              max={customTo || today}
              onChange={(e) => setCustomFrom(e.target.value)}
            />
          </label>
          <label className="period-field">
            até
            <input
              className="input"
              type="date"
              value={customTo}
              min={customFrom}
              max={today}
              onChange={(e) => setCustomTo(e.target.value)}
            />
          </label>
          {customError && (
            <p className="form-error" role="alert">
              {customError}
            </p>
          )}
        </div>
      )}

      {error && <ErrorBox error={error} onRetry={() => refetch()} />}

      <div className="kpi-grid">
        <KpiCard label="Ativos nos últimos 7 dias" value={data ? formatNumber(data.wau) : null} loading={isPending} />
        <KpiCard label="Ativos nos últimos 30 dias" value={data ? formatNumber(data.mau) : null} loading={isPending} />
        <KpiCard
          label="Média de dias marcados na semana"
          value={data ? `${formatDecimal(data.avg_streak)} de 7` : null}
          hint={data ? `${plural(data.weekly_participants, 'pessoa fazendo', 'pessoas fazendo')} exercício nesta semana` : undefined}
          loading={isPending}
        />
      </div>

      {data && (
        <div className={`chart-grid${isFetching ? ' is-loading' : ''}`}>
          <ChartCard title="Usuários ativos por dia" subtitle={chartSubtitle}>
            <TrendChart
              data={data.dau}
              xKey="day"
              yKey="active_users"
              formatValue={(v) => plural(v, 'usuário ativo', 'usuários ativos')}
            />
          </ChartCard>
          <ChartCard title="Sessões de áudio concluídas por dia" subtitle={chartSubtitle}>
            <BarsChart
              data={data.sessions_completed_by_day}
              xKey="day"
              yKey="count"
              formatX={formatDayShort}
              formatTooltipLabel={formatDayLong}
              formatValue={(v) => plural(v, 'sessão concluída', 'sessões concluídas')}
            />
          </ChartCard>
        </div>
      )}
    </section>
  );
}
