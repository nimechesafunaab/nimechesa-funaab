/** SVG path of a gear outline with trapezoid teeth, centred on 0,0; an optional bore is cut with evenodd. */
export function gearPath(teeth: number, outer: number, root: number, bore = 0) {
  const step = (Math.PI * 2) / teeth;
  const pt = (r: number, a: number) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  let d = "";
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    // root land, rising flank, tip land, falling flank
    d += `${i ? "L" : "M"}${pt(root, a)} L${pt(outer, a + step * 0.22)} L${pt(outer, a + step * 0.46)} L${pt(root, a + step * 0.68)} `;
  }
  d += "Z";
  if (bore > 0) d += ` M${bore} 0 A${bore} ${bore} 0 1 0 ${-bore} 0 A${bore} ${bore} 0 1 0 ${bore} 0 Z`;
  return d;
}
