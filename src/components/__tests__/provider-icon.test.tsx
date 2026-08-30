// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import ProviderIcon from "../provider-icon"

describe("provider icon", () => {
  it("renders the logo as a plain img with alt text", () => {
    render(<ProviderIcon logo="https://cdn.example.com/logo.webp" name="OpenAI" size="md" />)

    const image = screen.getByRole("img", { name: "OpenAI" })
    expect(image).toHaveAttribute("src", "https://cdn.example.com/logo.webp")
  })

  it("normalizes local extension asset paths before rendering", () => {
    render(
      <ProviderIcon
        logo="/assets/providers/unknown-provider.svg"
        name="Unknown Provider"
        size="md"
      />,
    )

    const image = screen.getByRole("img", { name: "Unknown Provider" })
    expect(image.getAttribute("src")).not.toBe("/assets/providers/unknown-provider.svg")
    expect(image.getAttribute("src")).toMatch(/assets\/providers\/unknown-provider\.svg$/)
  })

  it("hides the logo when the image fails to load", () => {
    render(<ProviderIcon logo="https://cdn.example.com/logo.webp" name="OpenAI" />)

    const image = screen.getByRole("img", { name: "OpenAI" })
    fireEvent.error(image)

    expect(screen.queryByRole("img", { name: "OpenAI" })).not.toBeInTheDocument()
  })
})
