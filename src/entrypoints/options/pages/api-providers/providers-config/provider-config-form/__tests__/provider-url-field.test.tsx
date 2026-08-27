// @vitest-environment jsdom

import type { APIProviderConfig } from "@/types/config/provider"
import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { DEFAULT_PROVIDER_CONFIG } from "@/utils/constants/providers"
import { formOpts, useAppForm } from "../form"
import { ProviderURLField } from "../provider-url-field"

vi.mock("../components/connection-button", () => ({
  ConnectionTestButton: () => <button type="button">test-connection</button>,
}))

function ProviderURLFieldHarness({ providerConfig }: { providerConfig: APIProviderConfig }) {
  const form = useAppForm({
    ...formOpts,
    defaultValues: providerConfig,
    onSubmit: async () => {},
  })

  return <ProviderURLField form={form} />
}

describe("ProviderURLField", () => {
  it("renders a required Base URL for OpenAI-compatible providers", () => {
    render(
      <ProviderURLFieldHarness providerConfig={DEFAULT_PROVIDER_CONFIG["openai-compatible"]} />,
    )

    expect(screen.getByText("options.apiProviders.form.fields.baseURL")).toBeInTheDocument()
    expect(
      screen.queryByText(
        "options.apiProviders.form.fields.baseURL (options.apiProviders.form.fields.optional)",
      ),
    ).not.toBeInTheDocument()
    expect(screen.getByRole("textbox")).toHaveAttribute("id", "baseURL")
  })
})
