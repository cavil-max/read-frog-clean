import { IconLoader2, IconPlayerPlayFilled } from "@tabler/icons-react"
import { useAtom } from "jotai"
import { Button } from "@/components/ui/base-ui/button"
import { useTextToSpeech } from "@/hooks/use-text-to-speech"
import { configFieldsAtomMap } from "@/utils/atoms/config"
import { i18n } from "@/utils/i18n"
import { ConfigItem } from "../../../components/config-item"
import { ConfigSection } from "../../../components/config-section"
import { LanguageVoiceItem } from "./language-voice-item"
import { TTSVoiceCombobox } from "./voice-combobox"

/**
 * Which voice speaks: the one a language is read in, and the one it falls back to without a pick.
 */
export function VoiceSection() {
  return (
    <ConfigSection id="voice" title={i18n.t("options.tts.voice.title")}>
      <LanguageVoiceItem />
      <DefaultVoiceItem />
    </ConfigSection>
  )
}

function DefaultVoiceItem() {
  const [ttsConfig, setTtsConfig] = useAtom(configFieldsAtomMap.tts)
  const { play, isFetching, isPlaying } = useTextToSpeech()
  const isFetchingOrPlaying = isFetching || isPlaying

  const previewVoice =
    ttsConfig.voiceURI !== undefined
      ? { voiceURI: ttsConfig.voiceURI, voiceLang: ttsConfig.voiceLang ?? "" }
      : undefined

  return (
    <ConfigItem
      id="tts-voice"
      title={i18n.t("options.tts.voice.fallback.title")}
      description={i18n.t("options.tts.voice.fallback.description")}
    >
      <div className="flex items-center gap-2 sm:gap-3">
        <TTSVoiceCombobox
          className="w-fit max-w-full"
          aria-label={i18n.t("options.tts.voice.fallback.title")}
          value={ttsConfig.voiceURI ?? null}
          onValueChange={(voice) => {
            if (voice) {
              void setTtsConfig({ voiceURI: voice.voiceURI, voiceLang: voice.lang })
            } else {
              void setTtsConfig({ voiceURI: undefined, voiceLang: undefined })
            }
          }}
        />
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label={i18n.t("action.speak")}
          title={i18n.t("action.speak")}
          onClick={() => {
            void play(i18n.t("options.tts.voice.language.previewSample"), ttsConfig, previewVoice)
          }}
          disabled={isFetchingOrPlaying}
        >
          {isFetchingOrPlaying ? (
            <IconLoader2 className="animate-spin" />
          ) : (
            <IconPlayerPlayFilled />
          )}
        </Button>
      </div>
    </ConfigItem>
  )
}
