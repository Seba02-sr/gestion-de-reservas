import { beforeEach, describe, expect, it, vi } from "vitest"
import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { Route, Routes } from "react-router-dom"
import Resultados from "./Resultados"
import { renderConApp } from "../test/render"
import type { HabitacionResponse } from "../api/types"

vi.mock("../api/habitaciones", () => ({ buscarHabitaciones: vi.fn(), obtenerHabitacion: vi.fn() }))
import { buscarHabitaciones } from "../api/habitaciones"

const hab = (id: number, precio: number, estrellas: number, hotelId = 1, lat = -31.6, lng = -60.7): HabitacionResponse => ({
  habitacionId: id, numero: id, piso: 1, disponible: true, capacidad: 2, precioNoche: precio,
  amenities: ["WIFI"], idTipoHabitacion: 1, tipoHabitacion: "DOBLE",
  hotel: { id: hotelId, nombre: `Hotel ${hotelId}`, categoria: estrellas, domicilio: "Calle 1", latitud: lat, longitud: lng },
})

const app = () => (
  <Routes>
    <Route path="/buscar" element={<Resultados />} />
  </Routes>
)

describe("Resultados de búsqueda", () => {
  beforeEach(() => {
    vi.mocked(buscarHabitaciones).mockReset()
  })

  it("llama al backend con los parámetros de la URL (fechas, huéspedes, ubicación, hotel)", async () => {
    vi.mocked(buscarHabitaciones).mockResolvedValue([hab(1, 100, 3)])
    renderConApp(app(), "/buscar?checkIn=2099-12-10&checkOut=2099-12-15&cantidadHuespedes=2&lat=-31.6&lng=-60.7&radioKm=30&hotelId=4")
    await screen.findByText("1 habitación")
    const filtros = vi.mocked(buscarHabitaciones).mock.calls[0][0]!
    expect(filtros).toMatchObject({
      checkIn: "2099-12-10", checkOut: "2099-12-15", cantidadHuespedes: 2, lat: -31.6, lng: -60.7, radioKm: 30, hotelId: 4,
    })
  })

  it("muestra total estimado por las noches buscadas", async () => {
    vi.mocked(buscarHabitaciones).mockResolvedValue([hab(1, 10000, 3)])
    renderConApp(app(), "/buscar?checkIn=2099-12-10&checkOut=2099-12-15")
    expect(await screen.findByText(/Total 5 noches/)).toHaveTextContent("50.000")
  })

  it("aplica filtros (precio, estrellas, amenities) enviándolos al backend", async () => {
    vi.mocked(buscarHabitaciones).mockResolvedValue([])
    const user = userEvent.setup()
    renderConApp(app(), "/buscar")
    await screen.findByText("0 habitaciones")

    await user.type(screen.getByLabelText(/precio mínimo/i), "5000")
    await user.type(screen.getByLabelText(/precio máximo/i), "20000")
    await user.selectOptions(screen.getByLabelText(/estrellas/i), "4")
    await user.click(screen.getByLabelText("Wi-Fi"))
    await user.click(screen.getByLabelText("Spa"))
    await user.click(screen.getByRole("button", { name: /aplicar filtros/i }))

    await waitFor(() => {
      const ultimo = vi.mocked(buscarHabitaciones).mock.calls[vi.mocked(buscarHabitaciones).mock.calls.length - 1][0]!
      expect(ultimo).toMatchObject({ precioMin: 5000, precioMax: 20000, estrellas: 4, amenities: ["WIFI", "SPA"] })
    })
  })

  it("ordena por precio en el cliente", async () => {
    vi.mocked(buscarHabitaciones).mockResolvedValue([hab(1, 300, 3), hab(2, 100, 3, 2), hab(3, 200, 3, 3)])
    const user = userEvent.setup()
    renderConApp(app(), "/buscar")
    await screen.findByText("3 habitaciones")
    await user.selectOptions(screen.getByLabelText("Ordenar por"), "precio-asc")
    const titulos = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent).filter((t) => t !== "Filtros")
    expect(titulos).toEqual(["Hotel 2", "Hotel 3", "Hotel 1"])
  })

  it("con hotelId muestra el encabezado del hotel y permite quitar el filtro", async () => {
    vi.mocked(buscarHabitaciones).mockResolvedValue([hab(1, 100, 3, 4)])
    const user = userEvent.setup()
    renderConApp(app(), "/buscar?hotelId=4")
    expect(await screen.findByRole("heading", { name: "Habitaciones de Hotel 4" })).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: /quitar filtro de hotel/i }))
    expect(screen.getByTestId("location")).toHaveTextContent(/^\/buscar$/)
  })

  it("con ?provincia= filtra por la ubicación del hotel y permite quitar el filtro", async () => {
    vi.mocked(buscarHabitaciones).mockResolvedValue([
      hab(1, 100, 3, 1, -31.6333, -60.7), // Santa Fe
      hab(2, 100, 3, 2, -32.9468, -60.6393), // Rosario (Santa Fe)
      hab(3, 100, 3, 3, -31.4201, -64.1888), // Córdoba
    ])
    const user = userEvent.setup()
    renderConApp(app(), "/buscar?provincia=AR-S&checkIn=2099-12-10&checkOut=2099-12-15")

    expect(await screen.findByRole("heading", { name: "Habitaciones en Santa Fe" })).toBeInTheDocument()
    expect(await screen.findByText("2 habitaciones")).toBeInTheDocument()
    expect(screen.queryByText("Hotel 3")).not.toBeInTheDocument()
    expect(vi.mocked(buscarHabitaciones).mock.calls[0][0]).toMatchObject({ checkIn: "2099-12-10", checkOut: "2099-12-15" })

    await user.click(screen.getByRole("button", { name: /quitar filtro de provincia/i }))
    expect(screen.getByTestId("location")).toHaveTextContent("/buscar?checkIn=2099-12-10&checkOut=2099-12-15")
    expect(await screen.findByText("3 habitaciones")).toBeInTheDocument()
  })

  it("filtra por ciudad desde el panel (sale del domicilio) y la guarda en la URL", async () => {
    const conDomicilio = (id: number, domicilio: string, lat: number, lng: number) => ({
      ...hab(id, 100, 3, id, lat, lng),
      hotel: { ...hab(id, 100, 3, id, lat, lng).hotel, domicilio },
    })
    vi.mocked(buscarHabitaciones).mockResolvedValue([
      conDomicilio(1, "Bv. Gálvez 1500, Santa Fe", -31.6333, -60.7),
      conDomicilio(2, "Av. Belgrano 700, Rosario", -32.9468, -60.6393),
      conDomicilio(3, "Av. Colón 400, Córdoba", -31.4201, -64.1888),
    ])
    const user = userEvent.setup()
    renderConApp(app(), "/buscar")
    await screen.findByText("3 habitaciones")

    await user.selectOptions(screen.getByLabelText("Provincia"), "AR-S")
    expect([...(screen.getByLabelText("Ciudad") as HTMLSelectElement).options].map((o) => o.text)).toEqual([
      "Todas",
      "Rosario",
      "Santa Fe",
    ])
    await user.selectOptions(screen.getByLabelText("Ciudad"), "Rosario")
    await user.click(screen.getByRole("button", { name: /aplicar filtros/i }))

    expect(await screen.findByRole("heading", { name: "Habitaciones en Rosario" })).toBeInTheDocument()
    expect(screen.getByText("1 habitación")).toBeInTheDocument()
    expect(screen.getByTestId("location")).toHaveTextContent("/buscar?provincia=AR-S&ciudad=Rosario")
  })

  it("pagina de a 12 y la página va en la URL", async () => {
    vi.mocked(buscarHabitaciones).mockResolvedValue(Array.from({ length: 30 }, (_, i) => hab(i + 1, 100 + i, 3, i + 1)))
    const user = userEvent.setup()
    renderConApp(app(), "/buscar")
    expect(await screen.findByText("30 habitaciones")).toBeInTheDocument()
    expect(screen.getByText(/mostrando 1–12/)).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Hotel 1" })).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Página 3" }))
    expect(screen.getByTestId("location")).toHaveTextContent("/buscar?pagina=3")
    expect(screen.getByText(/mostrando 25–30/)).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Hotel 25" })).toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: "Hotel 1" })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: /siguiente/i })).toBeDisabled()

    // Cambiar un filtro vuelve a la página 1
    await user.click(screen.getByRole("button", { name: /aplicar filtros/i }))
    expect(screen.getByTestId("location")).toHaveTextContent(/^\/buscar$/)
  })

  it("con una provincia inexistente avisa y no muestra resultados", async () => {
    vi.mocked(buscarHabitaciones).mockResolvedValue([hab(1, 100, 3)])
    renderConApp(app(), "/buscar?provincia=AR-ZZ")
    expect(await screen.findByText("No existe la provincia AR-ZZ.")).toBeInTheDocument()
    expect(screen.getByText("0 habitaciones")).toBeInTheDocument()
  })

  it("sin resultados y con error 503", async () => {
    vi.mocked(buscarHabitaciones).mockResolvedValueOnce([])
    const { unmount } = renderConApp(app(), "/buscar")
    expect(await screen.findByText(/no encontramos habitaciones/i)).toBeInTheDocument()
    unmount()

    const { ApiError } = await import("../api/client")
    vi.mocked(buscarHabitaciones).mockRejectedValueOnce(new ApiError(503, "reservas caído"))
    renderConApp(app(), "/buscar")
    expect(await screen.findByRole("alert")).toHaveTextContent(/no está disponible/i)
  })
})
