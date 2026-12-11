export type ItemPaginacion = number | "…"

/**
 * Páginas a mostrar: siempre la primera, la última y las vecinas de la actual, con "…" en los saltos.
 * paginasVisibles(5, 10) -> [1, "…", 4, 5, 6, "…", 10]
 */
export function paginasVisibles(actual: number, total: number, vecinas = 1): ItemPaginacion[] {
  const items: ItemPaginacion[] = []
  for (let p = 1; p <= total; p++) {
    if (p === 1 || p === total || Math.abs(p - actual) <= vecinas) items.push(p)
    else if (items[items.length - 1] !== "…") items.push("…")
  }
  // Un "…" que reemplaza una sola página no ahorra nada: se muestra la página
  return items.map((it, i) => (it === "…" && items[i + 1] === (items[i - 1] as number) + 2 ? (items[i - 1] as number) + 1 : it))
}
