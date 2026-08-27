import { useEffect, useState } from "react"
import { Badge } from "@/components/ui/base-ui/badge"
import { Button } from "@/components/ui/base-ui/button"
import {
  Combobox,
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  ComboboxSeparator,
  ComboboxTrigger,
  ComboboxValue,
} from "@/components/ui/base-ui/combobox"
import { Item, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/base-ui/item"
import { i18n } from "@/utils/i18n"
import { cn } from "@/utils/styles/utils"
import { speechSynthesisAdapter } from "@/utils/tts-playback/speech-synthesis-adapter"

function useSpeechSynthesisVoices(): SpeechSynthesisVoice[] {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() =>
    speechSynthesisAdapter.listVoices(),
  )

  useEffect(() => {
    const refresh = () => setVoices(speechSynthesisAdapter.listVoices())
    refresh()
    window.speechSynthesis?.addEventListener("voiceschanged", refresh)
    return () => window.speechSynthesis?.removeEventListener("voiceschanged", refresh)
  }, [])

  return voices
}

function groupVoicesByLanguage(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice[][] {
  const groupsByLanguage = new Map<string, SpeechSynthesisVoice[]>()
  for (const voice of voices) {
    const language = voice.lang || "unknown"
    const languageVoices = groupsByLanguage.get(language)
    if (languageVoices) {
      languageVoices.push(voice)
    } else {
      groupsByLanguage.set(language, [voice])
    }
  }
  return [...groupsByLanguage].map(([, items]) => items)
}

function getVoiceSearchValue(voice: SpeechSynthesisVoice): string {
  return `${voice.name} ${voice.lang} ${voice.voiceURI}`
}

function filterVoice(voice: SpeechSynthesisVoice, query: string): boolean {
  return getVoiceSearchValue(voice).toLowerCase().includes(query.toLowerCase())
}

function TTSVoiceComboboxItem({ voice }: { voice: SpeechSynthesisVoice }) {
  return (
    <ComboboxItem key={voice.voiceURI} value={voice} className="overflow-hidden py-1.5">
      {/* Capped by the row it sits in, not by the anchor: the list can now be wider than the
          trigger, and a name should use every pixel of it before it truncates. */}
      <Item size="sm" className="w-full max-w-full min-w-0 flex-nowrap gap-2 overflow-hidden p-0">
        <ItemContent className="min-w-0 gap-1 overflow-hidden">
          <ItemTitle className="w-full max-w-full min-w-0 overflow-hidden text-xs">
            <span className="block min-w-0 truncate">{voice.name}</span>
          </ItemTitle>
          {!voice.localService && (
            <ItemDescription className="m-0 flex max-w-full min-w-0 flex-wrap items-center gap-1.5 overflow-hidden">
              <Badge variant="secondary" size="sm">
                {voice.lang}
              </Badge>
            </ItemDescription>
          )}
        </ItemContent>
      </Item>
    </ComboboxItem>
  )
}

function TTSVoiceComboboxGroup({ voices }: { voices: SpeechSynthesisVoice[] }) {
  const language = voices[0]?.lang || "unknown"
  return (
    <ComboboxGroup items={voices} className="[&:last-child_[data-slot=combobox-separator]]:hidden">
      <ComboboxLabel className="max-w-full truncate">{language}</ComboboxLabel>
      <ComboboxCollection>
        {(voice: SpeechSynthesisVoice) => (
          <TTSVoiceComboboxItem key={voice.voiceURI} voice={voice} />
        )}
      </ComboboxCollection>
      <ComboboxSeparator />
    </ComboboxGroup>
  )
}

interface TTSVoiceComboboxProps {
  /** The selected voice URI, or null when none is chosen. */
  value: string | null
  onValueChange: (voice: SpeechSynthesisVoice | null) => void
  /** The trigger fills its column by default; callers size it from the row it sits in. */
  className?: string
  "aria-label"?: string
}

/** Every platform voice, grouped by the language it speaks. Shared by both rows that pick one. */
export function TTSVoiceCombobox({
  value,
  onValueChange,
  className,
  "aria-label": ariaLabel,
}: TTSVoiceComboboxProps) {
  const voices = useSpeechSynthesisVoices()
  const selectedVoice = voices.find((voice) => voice.voiceURI === value) ?? null
  const groups = groupVoicesByLanguage(voices)
  const placeholder = i18n.t("options.tts.voice.selectPlaceholder")

  return (
    <Combobox
      value={selectedVoice}
      onValueChange={(voice: SpeechSynthesisVoice | null) => {
        onValueChange(voice)
      }}
      items={groups}
      filter={filterVoice}
      itemToStringLabel={(voice) => voice.voiceURI}
      itemToStringValue={(voice) => voice.voiceURI}
      isItemEqualToValue={(item, selectedValue) => item.voiceURI === selectedValue?.voiceURI}
      autoHighlight
    >
      <ComboboxTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={ariaLabel}
            // A sm button shrinks its text; a select's sm only shortens the box. Follow the
            // select, so a trigger reads the same whichever control it opens.
            className={cn("w-full min-w-0 justify-between text-sm font-normal", className)}
          />
        }
      >
        <ComboboxValue placeholder={placeholder}>
          {(voice: SpeechSynthesisVoice | null) => (
            <span className="block max-w-full min-w-0 truncate">
              {voice?.name ?? value ?? placeholder}
            </span>
          )}
        </ComboboxValue>
      </ComboboxTrigger>
      {/* Follows the trigger, but never below 18rem — a short name would otherwise anchor
          the list too narrow to read the longer platform names under it. */}
      <ComboboxContent className="max-h-80 !min-w-[max(var(--anchor-width),18rem)]" align="end">
        <ComboboxInput showTrigger={false} placeholder={placeholder} />
        <ComboboxList>
          {(voicesInGroup: SpeechSynthesisVoice[]) => (
            <TTSVoiceComboboxGroup
              key={voicesInGroup[0]?.lang ?? "unknown"}
              voices={voicesInGroup}
            />
          )}
        </ComboboxList>
        <ComboboxEmpty>{i18n.t("options.tts.voice.noVoicesFound")}</ComboboxEmpty>
      </ComboboxContent>
    </Combobox>
  )
}
