import { describe, expect, it } from "vitest"
import type { HabitacionResponse } from "../api/types"
import { cargarProvincias, provinciaDe, provinciasDesdeGeoJson, resumirPorProvincia } from "./provincias"

const hab = (id: number, hotelId: number, lat: number, lng: number, precio: number | null): HabitacionResponse => ({
  habitacionId: id, numero: id, piso: 1, disponible: true, capacidad: 2, precioNoche: precio, amenities: [],
  idTipoHabitacion: 1, tipoHabitacion: "DOBLE",
  hotel: { id: hotelId, nombre: `Hotel ${hotelId}`, categoria: 3, domicilio: "x", latitud: lat, longitud: lng },
})

describe("provincias (GeoJSON real del mapa)", () => {
  it("ubica los hoteles de demo en su provincia", async () => {
    const provincias = await cargarProvincias()
    expect(provincias).toHaveLength(24)
    const de = (lat: number, lng: number) => provinciaDe(lat, lng, provincias)?.nombre

    expect(de(-31.6333, -60.7)).toBe("Santa Fe")
    expect(de(-32.9468, -60.6393)).toBe("Santa Fe") // Rosario
    expect(de(-31.4201, -64.1888)).toBe("Córdoba") // el GeoJSON dice "Cordoba"
    expect(de(-34.6037, -58.3816)).toBe("Ciudad de Buenos Aires")
    expect(de(-32.8895, -68.8458)).toBe("Mendoza")
    expect(de(-41.1335, -71.3103)).toBe("Río Negro") // Bariloche
    expect(de(-38.0055, -57.5426)).toBe("Buenos Aires") // Mar del Plata, sobre la costa
  })

  it("fuera de Argentina no hay provincia", async () => {
    const provincias = await cargarProvincias()
    expect(provinciaDe(-34.9011, -56.1645, provincias)).toBeUndefined() // Montevideo
    expect(provinciaDe(0, 0, provincias)).toBeUndefined()
  })
})

describe("provinciaDe con polígonos de prueba", () => {
  // Cuadrado 0..10 con un agujero 4..6, y otro cuadrado 20..30.
  const provincias = provinciasDesdeGeoJson({
    features: [
      {
        properties: { id: "AR-A", name: "Con agujero" },
        geometry: {
          type: "Polygon",
          coordinates: [
            [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]],
            [[4, 4], [6, 4], [6, 6], [4, 6], [4, 4]],
          ],
        },
      },
      {
        properties: { id: "AR-X", name: "Cordoba" },
        geometry: { type: "MultiPolygon", coordinates: [[[[20, 20], [30, 20], [30, 30], [20, 30], [20, 20]]]] },
      },
    ],
  })

  it("respeta agujeros y multipolígonos, y corrige el nombre de Córdoba", () => {
    expect(provinciaDe(2, 2, provincias)?.id).toBe("AR-A")
    expect(provinciaDe(5, 5, provincias)).toBeUndefined() // dentro del agujero, a más de 15 km del borde exterior
    expect(provinciaDe(25, 25, provincias)?.nombre).toBe("Córdoba")
  })
})

describe("resumirPorProvincia", () => {
  it("cuenta hoteles distintos, habitaciones y precio mínimo; ordena por hoteles", async () => {
    const provincias = await cargarProvincias()
    const resumen = resumirPorProvincia(
      [
        hab(1, 1, -31.6333, -60.7, 90000), // Santa Fe
        hab(2, 1, -31.6333, -60.7, 70000),
        hab(3, 2, -32.9468, -60.6393, null), // Rosario (Santa Fe), sin tarifa
        hab(4, 3, -32.8895, -68.8458, 50000), // Mendoza
        hab(5, 9, 0, 0, 1000), // fuera del mapa: se ignora
      ],
      provincias
    )
    expect(resumen).toEqual([
      { id: "AR-S", nombre: "Santa Fe", hoteles: 2, habitaciones: 3, precioDesde: 70000 },
      { id: "AR-M", nombre: "Mendoza", hoteles: 1, habitaciones: 1, precioDesde: 50000 },
    ])
  })
})
