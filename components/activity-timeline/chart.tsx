import React, { type CSSProperties } from "react";
import "./chart.css";

const HOUR = 3_600_000;

export function activityDurationLabel(ms: number) {
  const minutes = Math.round(ms / 60_000);
  if (ms > 0 && ms < 60_000) return "<1 分钟";
  if (minutes < 60) return `${minutes} 分钟`;
  const hours = `${Math.floor(minutes / 60)} 小时`;
  return minutes % 60 ? `${hours} ${minutes % 60} 分钟` : hours;
}

type Category = { id: string; label: string; color: string; paused?: boolean };
type Period = { start: number; label: string; axisLabel?: string; durations: ReadonlyMap<string, number> };

export interface ActivityChartProps {
  periods: Period[];
  categories: Category[];
  hourly?: boolean;
  selected: number | null;
  onSelect: (start: number | null) => void;
}

function axisStep(max: number, hourly: boolean) {
  if (hourly) return Math.max(1, Math.ceil(max / HOUR)) * HOUR / 4;
  const hours = Math.max(1, max / (4 * HOUR));
  const magnitude = 10 ** Math.floor(Math.log10(hours));
  const multiplier = [1, 2, 5, 10].find(step => step * magnitude >= hours) ?? 10;
  return multiplier * magnitude * HOUR;
}

export function ActivityChart({ periods, categories, hourly = false, selected, onSelect }: ActivityChartProps) {
  const totals = periods.map(period => [...period.durations.values()].reduce((sum, duration) => sum + duration, 0));
  const pausedCategory = categories.find(category => category.paused);
  const step = axisStep(Math.max(0, ...totals), hourly);
  return (
    <div className="at-chart" role="group" aria-label="活动用时">
      <div className="at-chart-scroll">
        <div className="at-chart-plot" style={{ "--at-periods": periods.length } as CSSProperties}>
          <div className="at-axis" aria-hidden="true">
            {[4, 3, 2, 1, 0].map(tick => <span key={tick}>{tick ? activityDurationLabel(step * tick) : "0"}</span>)}
          </div>
          <div className="at-grid" aria-hidden="true"><i /><i /><i /><i /><i /></div>
          <div className="at-periods">
            {periods.map((period, index) => {
              const total = totals[index];
              const paused = pausedCategory ? (period.durations.get(pausedCategory.id) ?? 0) : 0;
              const label = paused
                ? `${period.label} · 活动 ${activityDurationLabel(total - paused)} · 暂停 ${activityDurationLabel(paused)}`
                : `${period.label} · ${activityDurationLabel(total)}`;
              return (
                <div className="at-period" key={period.start}>
                  <button className="at-period-button" type="button" aria-label={label} title={label}
                    aria-pressed={selected === period.start}
                    onClick={() => onSelect(selected === period.start ? null : period.start)}>
                    {categories.filter(category => period.durations.has(category.id)).map(category => {
                      const duration = period.durations.get(category.id)!;
                      return (
                        <span key={category.id} className={category.paused ? "at-paused" : undefined} style={{
                          height: `${duration * 100 / (step * 4)}%`, backgroundColor: category.color,
                        }} title={`${category.label} · ${activityDurationLabel(duration)}`} />
                      );
                    })}
                  </button>
                  <span className="at-period-label" aria-hidden="true">{period.axisLabel}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      {categories.length > 0 && (
        <div className="at-legend" aria-label="活动分类">
          {categories.map(category => (
            <span key={category.id} title={category.id}>
              <i className={category.paused ? "at-paused" : undefined} style={{ backgroundColor: category.color }} />
              {category.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
