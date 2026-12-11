import { memo } from "react"
import { Link } from "react-router-dom"
import { MapPinIcon, StarIcon } from "@heroicons/react/24/solid"
import type { HabitacionResponse } from "../../api/types"
import { formatCurrencyARS } from "../../util/format"
import { imagenDeHotel } from "../../util/hotelImage"
import { etiquetaAmenity } from "../../util/amenities"

interface Props {
  habitacion: HabitacionResponse
  /** Query con las fechas/huéspedes buscados, para que el detalle calcule el total. */
  busqueda?: string
  noches?: number
  distanciaKm?: number
}

function HabitacionCardBase({ habitacion: h, busqueda = "", noches = 0, distanciaKm }: Props) {
  const total = h.precioNoche != null && noches > 0 ? h.precioNoche * noches : null
  return (
    <article className="rarn-hotel-card" aria-label={`Habitación ${h.numero} de ${h.hotel.nombre}`}>
      <div className="rarn-hotel-card__media">
        <img src={imagenDeHotel(h.hotel.id)} alt="" loading="lazy" decoding="async" />
        <div className="rarn-hotel-card__rating-badge" aria-label={`${h.hotel.categoria} estrellas`}>
          <StarIcon className="icon" />
          <span>{h.hotel.categoria}</span>
        </div>
      </div>

      <div className="rarn-hotel-card__body">
        <h3 className="rarn-hotel-card__title" title={h.hotel.nombre}>{h.hotel.nombre}</h3>
        <div className="rarn-hotel-card__location">
          <MapPinIcon className="icon" />
          <span title={h.hotel.domicilio}>
            {h.hotel.domicilio}
            {distanciaKm != null && ` · a ${distanciaKm.toFixed(1)} km`}
          </span>
        </div>
        <p className="rarn-hotel-card__detalle">
          Habitación {h.numero} · {h.tipoHabitacion} · hasta {h.capacidad} huésped{h.capacidad === 1 ? "" : "es"}
        </p>
        <div className="rarn-hotel-card__tags">
          {h.amenities.slice(0, 3).map((a) => (
            <span key={a} className="rarn-chip">
              {etiquetaAmenity(a)}
            </span>
          ))}
          {h.amenities.length > 3 && <span className="rarn-chip">+{h.amenities.length - 3}</span>}
        </div>

        <div className="rarn-hotel-card__footer">
          <div className="rarn-hotel-card__price">
            {h.precioNoche != null ? (
              <>
                <div className="rarn-hotel-card__price-stack">
                  <span className="price-value">{formatCurrencyARS(h.precioNoche)}</span>
                  <span className="muted">por noche</span>
                </div>
                {total != null && (
                  <span className="muted">
                    Total {noches} noche{noches === 1 ? "" : "s"}: {formatCurrencyARS(total)}
                  </span>
                )}
              </>
            ) : (
              <span className="muted">Sin tarifa vigente</span>
            )}
          </div>
          <Link to={`/habitaciones/${h.habitacionId}${busqueda}`} className="rarn-hotel-card__button">
            Ver detalle
          </Link>
        </div>
      </div>
    </article>
  )
}

export const HabitacionCard = memo(HabitacionCardBase)
