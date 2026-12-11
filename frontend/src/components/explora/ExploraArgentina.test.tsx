import { beforeEach, describe, expect, it, vi } from "vitest"
import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import ExploraArgentina from "./ExploraArgentina"
import { renderConApp } from "../../test/render"
import { ApiError } from "../../api/client"
import type { HabitacionResponse } from "../../api/types"

// amCharts necesita canvas (no hay en jsdom): el mapa se prueba por la lista y la navegación.
vi.mock("./MapaArgentina", () => ({ default: () => <div data-testid="mapa" /> }))
vi.mock("../../api/habitaciones", () => ({ buscarHabitaciones: vi.fn() }))
import { buscarHabitaciones } from "../../api/habitaciones"

const hab = (id: number, hotelId: number, lat: number, lng: number, precio: number | null): HabitacionResponse => ({
  habitacionId: id, numero: id, piso: 1, disponible: true, capacidad: 2, precioNoche: precio, amenities: [],
  idTipoHabitacion: 1, tipoHabitacion: "DOBLE",
  hotel: { id: hotelId, nombre: `Hotel ${hotelId}`, categoria: 3, domicilio: "x", latitud: lat, longitud: lng },
})

describe("Explora destinos en Argentina (datos reales)", () => {
  beforeEach(() => {
    vi.mocked(buscarHabitaciones).mockReset()
  })

  it("lista las provincias con hoteles y navega a /buscar?provincia=", async () => {
    vi.mocked(buscarHabitaciones).mockResolvedValue([
      hab(1, 1, -31.6333, -60.7, 85000), // Santa Fe
      hab(2, 2, -32.9468, -60.6393, 60000), // Rosario
      hab(3, 3, -31.4201, -64.1888, 70000), // Córdoba
    ])
    const user = userEvent.setup()
    renderConApp(<ExploraArgentina />)

    const santaFe = await screen.findByRole("button", { name: /Santa Fe.*2 hoteles disponibles.*60\.000/ })
    expect(screen.getByRole("button", { name: /Córdoba.*1 hotel disponible/ })).toBeInTheDocument()
    expect(screen.queryByText("Salta")).not.toBeInTheDocument()

    await user.click(santaFe)
    expect(screen.getByTestId("location")).toHaveTextContent("/buscar?provincia=AR-S")
  })

  it("'Ver todas las habitaciones' va a /buscar", async () => {
    vi.mocked(buscarHabitaciones).mockResolvedValue([])
    const user = userEvent.setup()
    renderConApp(<ExploraArgentina />)
    expect(await screen.findByText(/todavía no hay habitaciones disponibles/i)).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: /ver todas las habitaciones/i }))
    expect(screen.getByTestId("location")).toHaveTextContent(/^\/buscar$/)
  })

  it("si reservas-svc no responde, muestra el error con reintentar", async () => {
    vi.mocked(buscarHabitaciones).mockRejectedValue(new ApiError(503, "x"))
    renderConApp(<ExploraArgentina />)
    expect(await screen.findByText(/el servicio no está disponible/i)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /reintentar/i })).toBeInTheDocument()
  })
})
