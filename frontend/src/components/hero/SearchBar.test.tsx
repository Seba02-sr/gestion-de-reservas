import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import SearchBar from "./SearchBar"
import { renderConApp } from "../../test/render"

const dia = (n: number) => screen.getByRole("button", { name: new RegExp(`\\b${n} de diciembre de 2099`) })

describe("SearchBar", () => {
  // "Hoy" fijo (5/12/2099): el calendario abre en diciembre de 2099
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date(2099, 11, 5, 12))
  })
  afterEach(() => vi.useRealTimers())

  it("navega a /buscar con ciudad (lat/lng/radio), fechas y huéspedes", async () => {
    const user = userEvent.setup()
    renderConApp(<SearchBar />)

    await user.selectOptions(screen.getByLabelText("Destino"), "santa-fe")
    await user.click(screen.getByLabelText("Check-in"))
    await user.click(dia(10))
    await user.click(dia(15))
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(screen.getByLabelText("Check-in")).toHaveTextContent(/10 dic/)
    expect(screen.getByLabelText("Check-out")).toHaveTextContent(/15 dic/)
    await user.selectOptions(screen.getByLabelText("Huéspedes"), "2")
    await user.click(screen.getByRole("button", { name: /^buscar$/i }))

    const url = new URL("http://x" + screen.getByTestId("location").textContent)
    expect(url.pathname).toBe("/buscar")
    expect(url.searchParams.get("lat")).toBe("-31.6333")
    expect(url.searchParams.get("lng")).toBe("-60.7")
    expect(url.searchParams.get("radioKm")).toBe("30")
    expect(url.searchParams.get("checkIn")).toBe("2099-12-10")
    expect(url.searchParams.get("checkOut")).toBe("2099-12-15")
    expect(url.searchParams.get("cantidadHuespedes")).toBe("2")
  })

  it("sin destino ni fechas: no envía ubicación ni fechas", async () => {
    const user = userEvent.setup()
    renderConApp(<SearchBar />)
    await user.click(screen.getByRole("button", { name: /^buscar$/i }))
    const url = new URL("http://x" + screen.getByTestId("location").textContent)
    expect(url.pathname).toBe("/buscar")
    expect(url.searchParams.has("lat")).toBe(false)
    expect(url.searchParams.has("checkIn")).toBe(false)
  })

  it("no deja buscar con una sola fecha", async () => {
    const user = userEvent.setup()
    renderConApp(<SearchBar />)
    await user.click(screen.getByLabelText("Check-in"))
    await user.click(dia(10))
    expect(screen.queryByText(/indicá también el check-out/i)).not.toBeInTheDocument() // todavía eligiendo
    await user.keyboard("{Escape}")
    expect(screen.getByText(/indicá también el check-out/i)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /^buscar$/i })).toBeDisabled()
  })

  it("el calendario no deja elegir días pasados y un día anterior a la llegada la reemplaza", async () => {
    const user = userEvent.setup()
    renderConApp(<SearchBar />)
    await user.click(screen.getByLabelText("Check-out")) // sin llegada, empieza por el check-in
    expect(screen.getByRole("dialog", { name: /check-in/i })).toBeInTheDocument()
    await user.click(dia(12))
    expect(screen.getByRole("dialog", { name: /check-out/i })).toBeInTheDocument()
    await user.click(dia(8)) // anterior a la llegada: pasa a ser la nueva llegada
    await user.click(dia(11))
    expect(screen.getByLabelText("Check-in")).toHaveTextContent(/8 dic/)
    expect(screen.getByLabelText("Check-out")).toHaveTextContent(/11 dic/)

    await user.click(screen.getByLabelText("Check-in"))
    expect(screen.getByRole("button", { name: "Mes anterior" })).toHaveAttribute("aria-disabled", "true")
    expect(dia(3)).toBeDisabled() // antes de hoy (5/12)
    expect(dia(5)).toBeEnabled()
    await user.keyboard("{Escape}")
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("si se niega la ubicación muestra un mensaje y permite elegir ciudad", async () => {
    const user = userEvent.setup()
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: { getCurrentPosition: (_ok: unknown, fail: () => void) => fail() },
    })
    renderConApp(<SearchBar />)
    await user.selectOptions(screen.getByLabelText("Destino"), "ubicacion")
    expect(await screen.findByText(/no pudimos obtener tu ubicación/i)).toBeInTheDocument()
  })

  it("con 'Cerca de mi ubicación' usa las coordenadas del navegador", async () => {
    const user = userEvent.setup()
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: (ok: (p: { coords: { latitude: number; longitude: number } }) => void) =>
          ok({ coords: { latitude: -31.5, longitude: -60.6 } }),
      },
    })
    renderConApp(<SearchBar />)
    await user.selectOptions(screen.getByLabelText("Destino"), "ubicacion")
    await user.click(screen.getByRole("button", { name: /^buscar$/i }))
    const url = new URL("http://x" + screen.getByTestId("location").textContent)
    expect(url.searchParams.get("lat")).toBe("-31.5")
    expect(url.searchParams.get("lng")).toBe("-60.6")
  })
})
