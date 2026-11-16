// Shared look for the dashboard and analytics pages. Deliberately not a client
// module: the dashboard page is a server component and reads these directly.

export const CHART = {
  ink: "var(--ink)",
  green: "var(--primary)",
  greenMid: "oklch(0.6 0.14 155)",
  muted: "oklch(0.62 0.03 155)",
  // The one accent. Hi-vis yellow is too light to read on a white card, so
  // every accent mark is drawn with an ink outline (see accentStroke).
  accent: "var(--hivis)",
  grid: "var(--border)",
  tick: "var(--muted-foreground)",
};

export function accentStroke(color: string) {
  return color === CHART.accent ? CHART.ink : undefined;
}

export const CHART_TICK = { fontSize: 11, fill: CHART.tick };

export const CHART_TOOLTIP = {
  fontSize: 12,
  borderRadius: 8,
  border: "1px solid var(--border)",
  background: "var(--popover)",
  color: "var(--popover-foreground)",
};

export const STAT_LABEL = "text-sm font-medium text-muted-foreground";

const STAT_VALUE = "text-3xl font-semibold tracking-tight tabular-nums";

// A zero is a normal reading, so it is dimmed instead of styled as a warning.
export function statValue(value: number | string) {
  return value === 0 ? `${STAT_VALUE} text-muted-foreground` : STAT_VALUE;
}
