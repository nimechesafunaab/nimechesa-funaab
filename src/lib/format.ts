/** Computed results: `sig` significant figures, trailing zeros kept (5.00). */
export function fmt(v: number, sig = 3): string {
  if (Number.isNaN(v)) return "—";
  if (!Number.isFinite(v)) return v > 0 ? "∞" : "−∞";
  if (v === 0) return "0";
  const a = Math.abs(v);
  if (a >= 1e6 || a < 1e-3) return v.toExponential(sig - 1);
  if (a >= 10 ** sig) return v.toFixed(0);
  return v.toPrecision(sig);
}

/** Same as fmt, written for KaTeX (1.23e-4 → 1.23\times10^{-4}). */
export function fmtTex(v: number, sig = 3): string {
  const s = fmt(v, sig);
  if (s === "∞") return "\\infty";
  if (s === "−∞") return "-\\infty";
  const [mantissa, exp] = s.split("e");
  return exp === undefined ? s : `${mantissa}\\times10^{${Number(exp)}}`;
}

/** User-entered parameters: up to 4 significant figures, no padding (100, 0.05). */
export function fmtParam(v: number): string {
  return Number.isFinite(v) ? String(Number(v.toPrecision(4))) : fmt(v);
}

/** "m12" → "m_{12}"; anything else is reduced to safe characters inside \text{}. */
export function texLabel(label: string): string {
  const match = /^([A-Za-z]+)(\d+)$/.exec(label);
  if (match) return `${match[1]}_{${match[2]}}`;
  const safe = label.replace(/[^A-Za-z0-9 ]/g, "");
  return safe ? `\\text{${safe}}` : "?";
}

/** Large or tiny numbers as "2.09 × 10⁵" for readouts (Reynolds numbers, relative roughness). */
export function fmtSci(v: number, sig = 3): string {
  const a = Math.abs(v);
  if (!Number.isFinite(v) || v === 0 || (a >= 1e-2 && a < 1e4)) return fmt(v, sig);
  const [mantissa, exp] = v.toExponential(sig - 1).split("e");
  const sup = String(Number(exp)).replace(/./g, (c) => "⁰¹²³⁴⁵⁶⁷⁸⁹⁻"["0123456789-".indexOf(c)]);
  return `${mantissa} × 10${sup}`;
}
