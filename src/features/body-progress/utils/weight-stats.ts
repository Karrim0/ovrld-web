export interface WeightPoint {
  measuredAt: string;
  weightKg: number;
}

function toChronological(measurements: WeightPoint[]): Array<{ timeMs: number; weightKg: number }> {
  return measurements
    .map((item) => ({
      timeMs: new Date(item.measuredAt).getTime(),
      weightKg: item.weightKg,
    }))
    .filter((item) => Number.isFinite(item.timeMs) && Number.isFinite(item.weightKg))
    .sort((a, b) => a.timeMs - b.timeMs);
}

/**
 * Average weight of readings within `windowDays` of the latest weigh-in.
 */
export function calculateMovingAverage(
  measurements: WeightPoint[],
  windowDays = 7,
): number | null {
  const ordered = toChronological(measurements);
  if (ordered.length === 0) return null;
  const latestMs = ordered.at(-1)!.timeMs;
  const cutoffMs = latestMs - Math.max(1, windowDays) * 86_400_000;
  const windowPoints = ordered.filter((point) => point.timeMs >= cutoffMs);
  if (windowPoints.length === 0) return null;
  const sum = windowPoints.reduce((total, point) => total + point.weightKg, 0);
  return Math.round((sum / windowPoints.length) * 100) / 100;
}

/**
 * Weekly weight change rate (kg/week). Uses linear regression over the last
 * 21 days when 3+ readings span at least 7 days; otherwise falls back to a
 * simple endpoint rate when 2+ readings span at least 3 days.
 */
export function calculateWeeklyWeightRate(measurements: WeightPoint[]): number | null {
  const ordered = toChronological(measurements);
  if (ordered.length < 2) return null;

  const latestMs = ordered.at(-1)!.timeMs;
  const recent = ordered.filter((point) => latestMs - point.timeMs <= 21 * 86_400_000);
  if (recent.length >= 3) {
    const firstMs = recent[0].timeMs;
    const spanDays = (recent.at(-1)!.timeMs - firstMs) / 86_400_000;
    if (spanDays >= 7) {
      const xs = recent.map((point) => (point.timeMs - firstMs) / 86_400_000);
      const ys = recent.map((point) => point.weightKg);
      const xMean = xs.reduce((sum, value) => sum + value, 0) / xs.length;
      const yMean = ys.reduce((sum, value) => sum + value, 0) / ys.length;
      const numerator = xs.reduce((sum, value, index) => sum + (value - xMean) * (ys[index] - yMean), 0);
      const denominator = xs.reduce((sum, value) => sum + (value - xMean) ** 2, 0);
      if (denominator > 0) {
        return Math.round((numerator / denominator) * 7 * 100) / 100;
      }
    }
  }

  const pairFirst = recent.length >= 2 ? recent[0] : ordered[0];
  const pairLast = recent.length >= 2 ? recent.at(-1)! : ordered.at(-1)!;
  const spanDays = (pairLast.timeMs - pairFirst.timeMs) / 86_400_000;
  if (spanDays < 3) return null;
  return Math.round(((pairLast.weightKg - pairFirst.weightKg) / spanDays) * 7 * 100) / 100;
}
