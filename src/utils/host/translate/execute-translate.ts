import type { PromptResolver } from "./api/ai"
import type { Config } from "@/types/config/config"
import type { ProviderConfig } from "@/types/config/provider"
import type { TranslationTextFormat } from "@/types/config/translate"
import { LANG_CODE_TO_EN_NAME } from "@read-frog/definitions"
import { aiTranslate } from "./api/ai"
import { prepareTranslationText } from "./text-preparation"
import { normalizeTranslationOutput } from "./translation-output-normalization"

export async function executeTranslate<TContext>(
  text: string,
  langConfig: Config["language"],
  providerConfig: ProviderConfig,
  promptResolver: PromptResolver<TContext>,
  options?: {
    isBatch?: boolean
    context?: TContext
    textFormat?: TranslationTextFormat
    preserveLineBreaks?: boolean
    signal?: AbortSignal
  },
) {
  const preparedText = prepareTranslationText(text)
  if (preparedText === "") {
    return ""
  }

  const targetLangName = LANG_CODE_TO_EN_NAME[langConfig.targetCode]
  const translatedText = await aiTranslate(
    preparedText,
    targetLangName,
    providerConfig,
    promptResolver,
    options,
  )

  return normalizeTranslationOutput(providerConfig, translatedText).trim()
}
