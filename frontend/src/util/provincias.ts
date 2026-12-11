import type { HabitacionResponse } from "../api/types"
import { distanciaKm } from "./geo"

/**
 * Provincias de Argentina a partir del mismo GeoJSON que dibuja el mapa (amCharts, `argentinaHigh`).
 * El backend no guarda la provincia del hotel: se deduce de sus coordenadas (punto dentro del polígono),
 * así que no puede quedar desalineada con la ubicación real.
 */

/** Anillo = lista de [lng, lat]; polígono = anillo exterior + agujeros. */
type Anillo = number[][]
type Poligono = Anillo[]

export interface Provincia {
  /** Código ISO 3166-2 (p. ej. `AR-X`): es el valor del parámetro `?provincia=` de /buscar. */
  id: string
  nombre: string
  poligonos: Poligono[]
  /** [lngMin, latMin, lngMax, latMax] */
  bbox: [number, number, number, number]
}

interface Feature {
  id?: string
  properties: { id?: string; name?: string }
  geometry: { type: "Polygon"; coordinates: Poligono } | { type: "MultiPolygon"; coordinates: Poligono[] }
}

/** El GeoJSON de amCharts trae "Cordoba" sin tilde. */
const NOMBRES: Record<string, string> = { "AR-X": "Córdoba" }

/** Tolerancia para puntos que caen apenas fuera de los polígonos simplificados (costa, ribera). */
const TOLERANCIA_KM = 15

export function provinciasDesdeGeoJson(geo: { features: unknown[] }): Provincia[] {
  return (geo.features as Feature[]).map((f) => {
    const id = f.properties.id ?? f.id ?? ""
    const poligonos = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates
    const bbox: Provincia["bbox"] = [Infinity, Infinity, -Infinity, -Infinity]
    for (const [lng, lat] of poligonos.flatMap((p) => p[0])) {
      bbox[0] = Math.min(bbox[0], lng)
      bbox[1] = Math.min(bbox[1], lat)
      bbox[2] = Math.max(bbox[2], lng)
      bbox[3] = Math.max(bbox[3], lat)
    }
    return { id, nombre: NOMBRES[id] ?? f.properties.name ?? id, poligonos, bbox }
  })
}

let cache: Promise<Provincia[]> | null = null

/** Carga (una vez, con import dinámico) los polígonos de las provincias. */
export function cargarProvincias(): Promise<Provincia[]> {
  cache ??= import("@amcharts/amcharts5-geodata/argentinaHigh")
    .then((m) => provinciasDesdeGeoJson(m.default))
    .catch((e) => {
      cache = null
      throw e
    })
  return cache
}

/** Ray casting: ¿el punto (x=lng, y=lat) está dentro del anillo? */
function dentroDeAnillo(lng: number, lat: number, anillo: Anillo): boolean {
  let dentro = false
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    const [xi, yi] = anillo[i]
    const [xj, yj] = anillo[j]
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) dentro = !dentro
  }
  return dentro
}

function contiene(p: Provincia, lat: number, lng: number): boolean {
  const [lngMin, latMin, lngMax, latMax] = p.bbox
  if (lng < lngMin || lng > lngMax || lat < latMin || lat > latMax) return false
  return p.poligonos.some(([exterior, ...agujeros]) => dentroDeAnillo(lng, lat, exterior) && !agujeros.some((a) => dentroDeAnillo(lng, lat, a)))
}

/**
 * Provincia que contiene el punto. Si no cae dentro de ninguna (el contorno está simplificado y un
 * hotel sobre la costa o la ribera puede quedar afuera), la más cercana a menos de {@link TOLERANCIA_KM}.
 */
export function provinciaDe(lat: number, lng: number, provincias: Provincia[]): Provincia | undefined {
  const exacta = provincias.find((p) => contiene(p, lat, lng))
  if (exacta) return exacta

  let mejor: Provincia | undefined
  let mejorKm = TOLERANCIA_KM
  for (const p of provincias) {
    for (const [plng, plat] of p.poligonos.flatMap((pol) => pol[0])) {
      const km = distanciaKm(lat, lng, plat, plng)
      if (km < mejorKm) {
        mejorKm = km
        mejor = p
      }
    }
  }
  return mejor
}

export interface ResumenProvincia {
  id: string
  nombre: string
  /** Hoteles distintos con al menos una habitación disponible. */
  hoteles: number
  habitaciones: number
  /** Menor precio por noche (undefined si ninguna habitación tiene tarifa). */
  precioDesde?: number
}

/**
 * Agrupa las habitaciones disponibles por provincia. Solo devuelve provincias con hoteles, ordenadas
 * por cantidad de hoteles (desc), precio (asc) y nombre.
 */
export function resumirPorProvincia(habitaciones: HabitacionResponse[], provincias: Provincia[]): ResumenProvincia[] {
  const provinciaDeHotel = new Map<number, Provincia | undefined>()
  const acumulado = new Map<string, { resumen: ResumenProvincia; hoteles: Set<number> }>()

  for (const h of habitaciones) {
    if (!provinciaDeHotel.has(h.hotel.id)) {
      provinciaDeHotel.set(h.hotel.id, provinciaDe(h.hotel.latitud, h.hotel.longitud, provincias))
    }
    const p = provinciaDeHotel.get(h.hotel.id)
    if (!p) continue

    let a = acumulado.get(p.id)
    if (!a) {
      a = { resumen: { id: p.id, nombre: p.nombre, hoteles: 0, habitaciones: 0 }, hoteles: new Set() }
      acumulado.set(p.id, a)
    }
    a.hoteles.add(h.hotel.id)
    a.resumen.habitaciones++
    if (h.precioNoche != null && (a.resumen.precioDesde === undefined || h.precioNoche < a.resumen.precioDesde)) {
      a.resumen.precioDesde = h.precioNoche
    }
  }

  return [...acumulado.values()]
    .map(({ resumen, hoteles }) => ({ ...resumen, hoteles: hoteles.size }))
    .sort(
      (a, b) =>
        b.hoteles - a.hoteles ||
        (a.precioDesde ?? Infinity) - (b.precioDesde ?? Infinity) ||
        a.nombre.localeCompare(b.nombre, "es")
    )
}
