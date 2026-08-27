import type { APIProviderConfig, ProvidersConfig } from "@/types/config/provider"
import { useAtom, useAtomValue, useSetAtom } from "jotai"
import { useEffect } from "react"
import { toastManager } from "@/components/ui/base-ui/toast"
import { isLLMProvider, isTranslateProvider } from "@/types/config/provider"
import { configAtom, configFieldsAtomMap, writeConfigAtom } from "@/utils/atoms/config"
import { providerConfigAtom } from "@/utils/atoms/provider"
import {
  computeLanguageDetectionFallbackAfterDeletion,
  computeProviderFallbacksAfterDeletion,
  computeSelectionToolbarCustomActionFallbacksAfterDeletion,
  findFeatureMissingProvider,
} from "@/utils/config/helpers"
import {
  buildFeatureProviderPatch,
  FEATURE_KEYS,
  FEATURE_PROVIDER_DEFS,
  getFeatureLabelI18nKey,
} from "@/utils/constants/feature-providers"
import { getSelectionToolbarActions } from "@/utils/custom-actions"
import { i18n } from "@/utils/i18n"
import { EntityEditor } from "../../../../components/entity-editor"
import { selectedProviderIdAtom } from "../atoms"
import { CustomProviderEditor, ProviderEditor, useProviderForm } from "../provider-editor"
import { duplicateProvider } from "../utils"

export function ProviderConfigForm() {
  const selectedProviderId = useAtomValue(selectedProviderIdAtom)
  const providerConfig = useAtomValue(providerConfigAtom(selectedProviderId ?? ""))

  if (!providerConfig) {
    return null
  }

  return <EditableProviderConfig key={providerConfig.id} providerConfig={providerConfig} />
}

function EditableProviderConfig({ providerConfig }: { providerConfig: APIProviderConfig }) {
  const setSelectedProviderId = useSetAtom(selectedProviderIdAtom)
  const [currentProviderConfig, setProviderConfig] = useAtom(providerConfigAtom(providerConfig.id))
  const [allProvidersConfig, setAllProvidersConfig] = useAtom(configFieldsAtomMap.providersConfig)
  const setConfig = useSetAtom(writeConfigAtom)
  const config = useAtomValue(configAtom)
  const form = useProviderForm(providerConfig, async (nextProviderConfig) => {
    await setProviderConfig(nextProviderConfig)
  })

  useEffect(() => {
    if (currentProviderConfig) {
      form.reset(currentProviderConfig)
    }
  }, [currentProviderConfig, form])

  const chooseNextProviderConfig = (providersConfig: ProvidersConfig) => {
    return providersConfig[0]
  }

  const handleDuplicate = async () => {
    await duplicateProvider(
      providerConfig,
      allProvidersConfig,
      setAllProvidersConfig,
      setSelectedProviderId,
    )
  }

  const handleDelete = async () => {
    const updatedAllProviders = allProvidersConfig.filter(
      (provider) => provider.id !== providerConfig.id,
    )

    const unsatisfied = findFeatureMissingProvider(updatedAllProviders, config)
    if (unsatisfied) {
      // Name the feature. The block is worth nothing if the user cannot tell
      // which slot it is protecting — and it fires for switched-off features
      // too, whose stored providerId would otherwise be left dangling.
      toastManager.add({
        type: "error",
        title: i18n.t("options.apiProviders.form.featureWouldLoseProvider", [
          unsatisfied === "languageDetection"
            ? i18n.t("options.apiProviders.languageDetection.title")
            : i18n.t(getFeatureLabelI18nKey(unsatisfied)),
        ]),
      })
      return
    }

    const updatedSelectionToolbar = computeSelectionToolbarCustomActionFallbacksAfterDeletion(
      providerConfig.id,
      config,
      updatedAllProviders,
    )
    const hasAffectedCustomActions = getSelectionToolbarActions(config.selectionToolbar).some(
      (action) => action.providerId === providerConfig.id,
    )

    if (hasAffectedCustomActions && !updatedSelectionToolbar) {
      toastManager.add({
        type: "error",
        title: i18n.t("options.apiProviders.form.atLeastOneLLMProvider"),
      })
      return
    }

    const fallbacks = computeProviderFallbacksAfterDeletion(
      providerConfig.id,
      config,
      updatedAllProviders,
    )
    let patch = buildFeatureProviderPatch(fallbacks)
    if (updatedSelectionToolbar) {
      patch = {
        ...patch,
        selectionToolbar: updatedSelectionToolbar,
      }
    }

    const languageDetectionFallback = computeLanguageDetectionFallbackAfterDeletion(
      providerConfig.id,
      config,
      updatedAllProviders,
    )
    if (languageDetectionFallback !== null) {
      patch = {
        ...patch,
        languageDetection: {
          ...config.languageDetection,
          providerId: languageDetectionFallback,
        },
      }
    }

    if (Object.keys(patch).length > 0) {
      await setConfig(patch)
    }

    await setAllProvidersConfig(updatedAllProviders)
    const nextProvider = chooseNextProviderConfig(updatedAllProviders)
    if (nextProvider) {
      setSelectedProviderId(nextProvider.id)
    }
  }

  const providerType = providerConfig.provider
  const hasTranslationModelFields = isTranslateProvider(providerType) && isLLMProvider(providerType)
  const hasAdvancedFields = isLLMProvider(providerType)
  const hasAssignments =
    hasAdvancedFields ||
    FEATURE_KEYS.some((featureKey) => FEATURE_PROVIDER_DEFS[featureKey].isProvider(providerType))

  return (
    <CustomProviderEditor.Provider
      providerConfig={providerConfig}
      form={form}
      duplicate={handleDuplicate}
      delete={handleDelete}
    >
      <ProviderEditor.Form>
        <EntityEditor.Root>
          <EntityEditor.Body>
            <ProviderEditor.ConfigHeader />
            <ProviderEditor.NameField />
            <ProviderEditor.DescriptionField />
            <ProviderEditor.ConnectionFields />
            {hasTranslationModelFields && <ProviderEditor.TranslationModelFields />}
            {hasAssignments && (
              <ProviderEditor.Assignments>
                <ProviderEditor.CompatibleFeatureAssignments />
                <ProviderEditor.LanguageDetectionAssignment />
                <ProviderEditor.CustomActionAssignments />
              </ProviderEditor.Assignments>
            )}
            {hasAdvancedFields && <ProviderEditor.AdvancedFields />}
          </EntityEditor.Body>
          <EntityEditor.Footer>
            <ProviderEditor.DuplicateButton />
            <ProviderEditor.DeleteButton />
          </EntityEditor.Footer>
        </EntityEditor.Root>
      </ProviderEditor.Form>
    </CustomProviderEditor.Provider>
  )
}
