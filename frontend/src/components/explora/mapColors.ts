// Colores idénticos a _variables.scss
function readVar(name: string, fallback: string): string {
  try {
    if (typeof window === "undefined") return fallback;
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  } catch {
    return fallback;
  }
}

export const MAP_COLORS = {
  low:  readVar("--map-fill-low",  "#93C5FD"),  // Blue-300
  mid:  readVar("--map-fill-mid",  "#3B82F6"),  // Blue-500
  high: readVar("--map-fill-high", "#1E40AF"),  // Blue-800
  off:  readVar("--map-fill-off",  "#CBD5E1"),  // Slate-300
} as const;

export interface Umbrales {
  lowMax: number;
  midMax: number;
}

/** Tercios de la provincia con más hoteles, así la escala sirve con 6 hoteles o con 600. */
export function umbrales(max: number): Umbrales {
  const lowMax = Math.max(1, Math.round(max / 3));
  const midMax = Math.max(lowMax + 1, Math.round((2 * max) / 3));
  return { lowMax, midMax };
}

export function colorPara(hoteles: number, u: Umbrales): string {
  if (hoteles <= 0) return MAP_COLORS.off;
  if (hoteles <= u.lowMax) return MAP_COLORS.low;
  if (hoteles <= u.midMax) return MAP_COLORS.mid;
  return MAP_COLORS.high;
}

/** Rangos de la leyenda: "1", "2–3", "4+". */
export function rangosLeyenda(u: Umbrales): { color: string; texto: string }[] {
  const rango = (a: number, b: number) => (a === b ? `${a}` : `${a}–${b}`);
  return [
    { color: MAP_COLORS.low, texto: rango(1, u.lowMax) },
    { color: MAP_COLORS.mid, texto: rango(u.lowMax + 1, u.midMax) },
    { color: MAP_COLORS.high, texto: `${u.midMax + 1}+` },
  ];
}
