export const COLORS = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#2563eb', '#a855f7', '#0f172a', '#ffffff'];
export const FONTS = {
  sans: 'system-ui, sans-serif',
  serif: 'Georgia, serif',
  mono: 'ui-monospace, monospace',
};
export const LINES = ['solid', 'dashed', 'dotted'] as const;
export const LIMITS = { width: [1, 12], textSize: [12, 72], stepSize: [24, 96] } as const;

export interface AnnotationStyle {
  color: string;
  width: number;
  textSize: number;
  stepSize: number;
  font: keyof typeof FONTS;
  outline: boolean;
  line: typeof LINES[number];
}

export const DEFAULT_STYLE: AnnotationStyle = {
  color: COLORS[0], width: 4, textSize: 24, stepSize: 40,
  font: 'sans', outline: true, line: 'solid',
};

/** Never pass arbitrary CSS or font names from a shared profile to the editor. */
export function readStyle(value: unknown): AnnotationStyle | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return;
  const v = value as Partial<AnnotationStyle>;
  const result = { ...DEFAULT_STYLE };
  for (const key of Object.keys(LIMITS) as (keyof typeof LIMITS)[]) {
    const n = v[key];
    const [min, max] = LIMITS[key];
    if (typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max) result[key] = n;
  }
  if (typeof v.font === 'string' && Object.hasOwn(FONTS, v.font)) result.font = v.font;
  if (v.line && LINES.includes(v.line)) result.line = v.line;
  if (v.color && COLORS.includes(v.color)) result.color = v.color;
  if (typeof v.outline === 'boolean') result.outline = v.outline;
  return result;
}

export function contrastInk(color: string): string {
  const [r, g, b] = [1, 3, 5].map(i => {
    const c = parseInt(color.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000000' : '#ffffff';
}
