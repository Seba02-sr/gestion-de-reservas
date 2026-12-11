import { ChevronLeftIcon, ChevronRightIcon } from "@heroicons/react/24/outline"
import { paginasVisibles } from "../../util/paginacion"

interface PaginacionProps {
  pagina: number
  totalPaginas: number
  onCambiar: (pagina: number) => void
}

export default function Paginacion({ pagina, totalPaginas, onCambiar }: PaginacionProps) {
  if (totalPaginas <= 1) return null
  return (
    <nav className="rarn-paginacion" aria-label="Paginación de resultados">
      <button
        type="button"
        className="rarn-paginacion__btn rarn-paginacion__btn--flecha"
        disabled={pagina <= 1}
        onClick={() => onCambiar(pagina - 1)}
      >
        <ChevronLeftIcon className="h-4 w-4" aria-hidden />
        Anterior
      </button>
      <ul className="rarn-paginacion__paginas">
        {paginasVisibles(pagina, totalPaginas).map((p, i) =>
          p === "…" ? (
            <li key={`e${i}`} className="rarn-paginacion__elipsis" aria-hidden>
              …
            </li>
          ) : (
            <li key={p}>
              <button
                type="button"
                className={`rarn-paginacion__btn${p === pagina ? " is-actual" : ""}`}
                aria-current={p === pagina ? "page" : undefined}
                aria-label={`Página ${p}`}
                onClick={() => onCambiar(p)}
              >
                {p}
              </button>
            </li>
          )
        )}
      </ul>
      <button
        type="button"
        className="rarn-paginacion__btn rarn-paginacion__btn--flecha"
        disabled={pagina >= totalPaginas}
        onClick={() => onCambiar(pagina + 1)}
      >
        Siguiente
        <ChevronRightIcon className="h-4 w-4" aria-hidden />
      </button>
    </nav>
  )
}
