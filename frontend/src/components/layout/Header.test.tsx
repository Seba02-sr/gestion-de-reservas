import { afterEach, describe, expect, it } from "vitest"
import { act, screen } from "@testing-library/react"
import Header from "./Header"
import { renderConApp } from "../../test/render"

const scrollearA = (y: number) =>
  act(() => {
    Object.defineProperty(window, "scrollY", { value: y, configurable: true })
    window.dispatchEvent(new Event("scroll"))
  })

describe("Header", () => {
  afterEach(() => {
    Object.defineProperty(window, "scrollY", { value: 0, configurable: true })
  })

  it("pasa a barra flotante al scrollear y vuelve arriba de todo", () => {
    renderConApp(<Header />)
    const header = screen.getByRole("banner")
    expect(header).not.toHaveClass("header--flotante")

    scrollearA(200)
    expect(header).toHaveClass("header--flotante")

    scrollearA(0)
    expect(header).not.toHaveClass("header--flotante")
  })
})
