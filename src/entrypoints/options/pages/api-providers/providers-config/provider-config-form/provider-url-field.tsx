import type { APIProviderConfig } from "@/types/config/provider"
import { useSelector } from "@tanstack/react-store"
import { PROVIDER_URL_PLACEHOLDERS } from "@/utils/constants/providers"
import { i18n } from "@/utils/i18n"
import { ConnectionTestButton } from "./components/connection-button"
import { withForm } from "./form"

export const ProviderURLField = withForm({
  ...{ defaultValues: {} as APIProviderConfig },
  render: function Render({ form }) {
    const providerConfig = useSelector(form.store, (state) => state.values)
    const providerType = providerConfig.provider

    return (
      <form.AppField name="baseURL">
        {(field) => (
          <field.InputFieldAutoSave
            formForSubmit={form}
            label={i18n.t("options.apiProviders.form.fields.baseURL")}
            placeholder={PROVIDER_URL_PLACEHOLDERS[providerType]}
            labelExtra={<ConnectionTestButton providerConfig={providerConfig} />}
          />
        )}
      </form.AppField>
    )
  },
})
