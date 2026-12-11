import React, { useEffect, useMemo, useRef, useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { buscarHabitaciones } from "../api/habitaciones"
import type { BusquedaHabitaciones, HabitacionResponse } from "../api/types"
import { HabitacionCard } from "../components/habitaciones/HabitacionCard"
import Alert from "../components/ui/Alert"
import Button from "../components/ui/Button"
import Card from "../components/ui/Card"
import Paginacion from "../components/ui/Paginacion"
import { Field, Input, Select } from "../components/ui/Field"
import { useAsync } from "../hooks/useAsync"
import { AMENITIES } from "../util/amenities"
import { ciudadDeDomicilio } from "../util/ciudades"
import { formatFecha, nochesEntre } from "../util/date"
import { distanciaKm } from "../util/geo"
import { cargarProvincias, provinciaDe, type Provincia } from "../util/provincias"
import { ordenar, type Orden } from "../util/orden"

const POR_PAGINA = 12

const num = (v: string | null): number | undefined => {
  if (v === null || v.trim() === "") return undefined
  const n = Number(v)
  return Number.isFinite(n) ? n : undefined
}

const Resultados: React.FC = () => {
  const [params] = useSearchParams()
  const navigate = useNavigate()

  // Búsqueda que viene de la URL (SearchBar / hoteles destacados)
  const base = useMemo<BusquedaHabitaciones>(
    () => ({
      checkIn: params.get("checkIn") ?? undefined,
      checkOut: params.get("checkOut") ?? undefined,
      cantidadHuespedes: num(params.get("cantidadHuespedes")),
      lat: num(params.get("lat")),
      lng: num(params.get("lng")),
      radioKm: num(params.get("radioKm")),
      hotelId: num(params.get("hotelId")),
    }),
    [params]
  )

  // Provincia, ciudad y página van en la URL (compartible, y el mapa de la home entra con ?provincia=).
  // El backend no los conoce: se filtra en el cliente (provincia por coordenadas, ciudad por domicilio).
  const provinciaId = params.get("provincia") ?? ""
  const ciudad = params.get("ciudad") ?? ""
  const pagina = Math.max(1, Math.floor(num(params.get("pagina")) ?? 1))

  // Filtros del panel lateral: se editan en `form` y se aplican al tocar "Aplicar"
  const [form, setForm] = useState({
    precioMin: "",
    precioMax: "",
    estrellas: "",
    amenities: [] as string[],
    provincia: provinciaId,
    ciudad,
  })
  const [aplicados, setAplicados] = useState({ precioMin: "", precioMax: "", estrellas: "", amenities: [] as string[] })
  const [orden, setOrden] = useState<Orden>("relevancia")
  const resultadosRef = useRef<HTMLElement>(null)

  // Si la URL cambia (chips, mapa) el panel lo refleja
  useEffect(() => {
    setForm((f) => ({ ...f, provincia: provinciaId, ciudad }))
  }, [provinciaId, ciudad])

  const consulta: BusquedaHabitaciones = {
    ...base,
    precioMin: num(aplicados.precioMin),
    precioMax: num(aplicados.precioMax),
    estrellas: num(aplicados.estrellas),
    amenities: aplicados.amenities,
  }

  const { data, loading: buscando, error, reload } = useAsync(
    (signal) => buscarHabitaciones(consulta, signal),
    [JSON.stringify(consulta)]
  )

  const { data: provincias, loading: cargandoProvincias, error: errorProvincias } = useAsync(() => cargarProvincias(), [])
  const provincia = provincias?.find((p) => p.id === provinciaId)
  const loading = buscando || (!!provinciaId && cargandoProvincias)

  // Provincia y ciudad de cada hotel de los resultados (se calcula una vez por hotel)
  const ubicacion = useMemo(() => {
    const porHotel = new Map<number, { provincia?: Provincia; ciudad?: string }>()
    for (const h of data ?? []) {
      if (porHotel.has(h.hotel.id)) continue
      porHotel.set(h.hotel.id, {
        provincia: provincias ? provinciaDe(h.hotel.latitud, h.hotel.longitud, provincias) : undefined,
        ciudad: ciudadDeDomicilio(h.hotel.domicilio),
      })
    }
    return porHotel
  }, [data, provincias])
  const provinciaDeHab = (h: HabitacionResponse) => ubicacion.get(h.hotel.id)?.provincia
  const ciudadDeHab = (h: HabitacionResponse) => ubicacion.get(h.hotel.id)?.ciudad

  // Opciones del panel: solo las provincias y ciudades que tienen resultados
  const opcionesProvincia = useMemo(() => {
    const vistas = new Map<string, string>()
    for (const { provincia: p } of ubicacion.values()) if (p) vistas.set(p.id, p.nombre)
    return [...vistas].sort((a, b) => a[1].localeCompare(b[1], "es"))
  }, [ubicacion])
  const opcionesCiudad = useMemo(() => {
    const vistas = new Set<string>()
    for (const { provincia: p, ciudad: c } of ubicacion.values()) {
      if (c && (!form.provincia || p?.id === form.provincia)) vistas.add(c)
    }
    return [...vistas].sort((a, b) => a.localeCompare(b, "es"))
  }, [ubicacion, form.provincia])

  const noches = nochesEntre(base.checkIn, base.checkOut)
  const hayPunto = base.lat !== undefined && base.lng !== undefined
  const dist = (h: HabitacionResponse) =>
    hayPunto ? distanciaKm(base.lat!, base.lng!, h.hotel.latitud, h.hotel.longitud) : undefined

  const lista = useMemo(() => {
    let habitaciones = data ?? []
    if (provinciaId) habitaciones = provincias ? habitaciones.filter((h) => provinciaDeHab(h)?.id === provinciaId) : []
    if (ciudad) habitaciones = habitaciones.filter((h) => ciudadDeHab(h) === ciudad)
    return ordenar(habitaciones, orden, dist)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, ubicacion, provinciaId, ciudad, orden, base.lat, base.lng])

  const totalPaginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA))
  const paginaActual = Math.min(pagina, totalPaginas)
  const desde = (paginaActual - 1) * POR_PAGINA
  const visibles = lista.slice(desde, desde + POR_PAGINA)

  const busquedaQuery = useMemo(() => {
    const p = new URLSearchParams()
    if (base.checkIn && base.checkOut) {
      p.set("checkIn", base.checkIn)
      p.set("checkOut", base.checkOut)
    }
    if (base.cantidadHuespedes) p.set("cantidadHuespedes", String(base.cantidadHuespedes))
    const s = p.toString()
    return s ? `?${s}` : ""
  }, [base])

  const nombreHotel = base.hotelId !== undefined ? lista[0]?.hotel.nombre ?? `hotel #${base.hotelId}` : null

  /** Cambia parámetros de la URL ("" o undefined = quitar). Cualquier cambio de filtro vuelve a la página 1. */
  const actualizarUrl = (cambios: Record<string, string | undefined>) => {
    const p = new URLSearchParams(params)
    if (!("pagina" in cambios)) p.delete("pagina")
    for (const [k, v] of Object.entries(cambios)) {
      if (v) p.set(k, v)
      else p.delete(k)
    }
    const resto = p.toString()
    navigate(resto ? `/buscar?${resto}` : "/buscar")
  }
  const quitarParametro = (nombre: string) => actualizarUrl({ [nombre]: undefined })

  const irAPagina = (n: number) => {
    actualizarUrl({ pagina: n > 1 ? String(n) : undefined })
    resultadosRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" })
  }

  const titulo = nombreHotel
    ? `Habitaciones de ${nombreHotel}`
    : ciudad
      ? `Habitaciones en ${ciudad}`
      : provincia
        ? `Habitaciones en ${provincia.nombre}`
        : "Habitaciones disponibles"

  const toggleAmenity = (a: string) =>
    setForm((f) => ({ ...f, amenities: f.amenities.includes(a) ? f.amenities.filter((x) => x !== a) : [...f.amenities, a] }))

  return (
    <main className="rarn-page">
      <h1 className="rarn-page__title">{titulo}</h1>
      <p className="rarn-page__subtitle">
        {params.get("destino") && <>Cerca de {params.get("destino")} · </>}
        {base.checkIn && base.checkOut
          ? `${formatFecha(base.checkIn)} → ${formatFecha(base.checkOut)} (${noches} noche${noches === 1 ? "" : "s"})`
          : "Sin fechas: se muestran todas las habitaciones habilitadas"}
        {base.cantidadHuespedes ? ` · ${base.cantidadHuespedes}+ huéspedes` : ""}
      </p>
      {(base.hotelId !== undefined || provinciaId || ciudad) && (
        <p className="mb-4 flex flex-wrap gap-2">
          {base.hotelId !== undefined && (
            <span className="rarn-chip">
              Hotel filtrado
              <button type="button" className="rarn-chip__remove" onClick={() => quitarParametro("hotelId")} aria-label="Quitar filtro de hotel">
                ×
              </button>
            </span>
          )}
          {provinciaId && (
            <span className="rarn-chip">
              Provincia: {provincia?.nombre ?? provinciaId}
              <button type="button" className="rarn-chip__remove" onClick={() => quitarParametro("provincia")} aria-label="Quitar filtro de provincia">
                ×
              </button>
            </span>
          )}
          {ciudad && (
            <span className="rarn-chip">
              Ciudad: {ciudad}
              <button type="button" className="rarn-chip__remove" onClick={() => quitarParametro("ciudad")} aria-label="Quitar filtro de ciudad">
                ×
              </button>
            </span>
          )}
        </p>
      )}

      <div className="rarn-results">
        <Card className="rarn-filters" title="Filtros">
          <form
            className="rarn-form"
            onSubmit={(e) => {
              e.preventDefault()
              const { provincia: prov, ciudad: ciu, ...backend } = form
              setAplicados(backend)
              actualizarUrl({ provincia: prov, ciudad: ciu })
            }}
          >
            <Field label="Provincia" htmlFor="f-provincia">
              <Select
                id="f-provincia"
                value={form.provincia}
                disabled={!provincias}
                onChange={(e) => setForm({ ...form, provincia: e.target.value, ciudad: "" })}
              >
                <option value="">Todas</option>
                {opcionesProvincia.map(([id, nombre]) => (
                  <option key={id} value={id}>
                    {nombre}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Ciudad" htmlFor="f-ciudad">
              <Select id="f-ciudad" value={form.ciudad} onChange={(e) => setForm({ ...form, ciudad: e.target.value })}>
                <option value="">Todas</option>
                {opcionesCiudad.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Precio mínimo (por noche)" htmlFor="pmin">
              <Input id="pmin" type="number" min={0} value={form.precioMin} onChange={(e) => setForm({ ...form, precioMin: e.target.value })} />
            </Field>
            <Field label="Precio máximo (por noche)" htmlFor="pmax">
              <Input id="pmax" type="number" min={0} value={form.precioMax} onChange={(e) => setForm({ ...form, precioMax: e.target.value })} />
            </Field>
            <Field label="Estrellas (mínimo)" htmlFor="estrellas">
              <Select id="estrellas" value={form.estrellas} onChange={(e) => setForm({ ...form, estrellas: e.target.value })}>
                <option value="">Todas</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n}+ ★
                  </option>
                ))}
              </Select>
            </Field>
            <fieldset>
              <legend className="rarn-label mb-1">Amenities (todos los elegidos)</legend>
              <div className="rarn-filters__amenities">
                {Object.entries(AMENITIES).map(([valor, etiqueta]) => (
                  <label key={valor}>
                    <input type="checkbox" checked={form.amenities.includes(valor)} onChange={() => toggleAmenity(valor)} />
                    {etiqueta}
                  </label>
                ))}
              </div>
            </fieldset>
            <Button type="submit" className="rarn-btn--block">
              Aplicar filtros
            </Button>
          </form>
        </Card>

        <section ref={resultadosRef} aria-live="polite" className="rarn-results__lista">
          <div className="rarn-results__bar">
            <p className="text-sm">
              <span>{loading ? "Buscando..." : `${lista.length} ${lista.length === 1 ? "habitación" : "habitaciones"}`}</span>
              {!loading && totalPaginas > 1 && (
                <span className="rarn-results__rango">
                  {" "}
                  · mostrando {desde + 1}–{desde + visibles.length}
                </span>
              )}
            </p>
            <div className="w-56">
              <Select
                aria-label="Ordenar por"
                value={orden}
                onChange={(e) => {
                  setOrden(e.target.value as Orden)
                  if (pagina > 1) quitarParametro("pagina")
                }}
              >
                <option value="relevancia">Orden: relevancia</option>
                <option value="precio-asc">Precio: menor a mayor</option>
                <option value="precio-desc">Precio: mayor a menor</option>
                <option value="estrellas">Más estrellas</option>
                {hayPunto && <option value="distancia">Más cerca</option>}
              </Select>
            </div>
          </div>

          {provinciaId && !cargandoProvincias && !errorProvincias && provincias && !provincia && (
            <Alert kind="error">No existe la provincia {provinciaId}.</Alert>
          )}

          {errorProvincias && provinciaId && <Alert kind="error">No se pudo cargar el mapa de provincias para filtrar.</Alert>}

          {error && (
            <Alert kind="error">
              {error}{" "}
              <button type="button" className="rarn-link" onClick={reload}>
                Reintentar
              </button>
            </Alert>
          )}

          {!loading && !error && !(errorProvincias && provinciaId) && lista.length === 0 && (
            <div className="rarn-empty">
              <p>No encontramos habitaciones con esos criterios.</p>
              <Link to="/" className="rarn-link">
                Volver a buscar
              </Link>
            </div>
          )}

          <div className="rarn-results__grid">
            {visibles.map((h) => (
              <HabitacionCard
                key={h.habitacionId}
                habitacion={h}
                busqueda={busquedaQuery}
                noches={noches}
                distanciaKm={hayPunto ? dist(h) : undefined}
              />
            ))}
          </div>

          <Paginacion pagina={paginaActual} totalPaginas={totalPaginas} onCambiar={irAPagina} />
        </section>
      </div>
    </main>
  )
}

export default Resultados
