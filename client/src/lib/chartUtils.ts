export interface DailyCount {
  date: string; // "YYYY-MM-DD"
  count: number;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function parseDay(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return { year, month, day };
}

export function formatShortLabel(date: string): string {
  const { month, day } = parseDay(date);
  return `${MONTHS[month - 1]} ${day}`;
}

export function formatFullLabel(date: string): string {
  const { year, month, day } = parseDay(date);
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

// Rounds the max up to a clean number (1/2/5/10 x a power of ten) so gridlines
// land on values like 0/25/50/75/100 instead of the raw data max.
export function niceScale(maxValue: number, steps: number): { max: number; step: number } {
  if (maxValue <= 0) return { max: steps, step: 1 };
  const magnitude = 10 ** Math.floor(Math.log10(maxValue));
  const residual = maxValue / magnitude;
  const niceResidual = residual <= 1 ? 1 : residual <= 2 ? 2 : residual <= 5 ? 5 : 10;
  const max = niceResidual * magnitude;
  return { max, step: max / steps };
}
