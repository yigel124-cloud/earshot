// Voice input through Android's speech recognizer. Earshot listens for one question at a
// time: a rising tone and a tap mark the start, the recognizer stops by itself at the end of
// the sentence, and the words go to the question grammar in lib/intents.ts.

import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition'
import { useCallback, useRef, useState } from 'react'
import { Vibration } from 'react-native'
import { CONTEXT_STRINGS } from '@/lib/intents'

export type ListenState = 'idle' | 'listening' | 'unavailable'

const ERRORS: Record<string, string> = {
  'not-allowed': 'Earshot needs microphone permission to hear questions. You can type instead.',
  'no-speech': 'I did not hear anything. Try again, or type your question.',
  'speech-timeout': 'I did not hear anything. Try again, or type your question.',
  network: 'Voice recognition needs a connection. You can type instead.',
  'service-not-allowed': 'Voice recognition is not available on this phone. You can type instead.',
  'language-not-supported': 'English voice recognition is not installed on this phone. You can type instead.',
  busy: 'The microphone is busy. Try again in a moment.',
}

export function recognitionAvailable(): boolean {
  try {
    return ExpoSpeechRecognitionModule.isRecognitionAvailable()
  } catch {
    return false
  }
}

/**
 * `listen()` starts one recognition; `onHeard` gets the final transcript and `onProblem` a
 * sentence to tell the user when nothing usable came back.
 */
export function useListener(onHeard: (text: string) => void, onProblem: (message: string) => void) {
  const [state, setState] = useState<ListenState>(() => (recognitionAvailable() ? 'idle' : 'unavailable'))
  const heard = useRef(false)

  useSpeechRecognitionEvent('start', () => {
    heard.current = false
    setState('listening')
  })
  useSpeechRecognitionEvent('end', () => {
    setState((current) => (current === 'unavailable' ? current : 'idle'))
  })
  useSpeechRecognitionEvent('result', (event) => {
    if (!event.isFinal) return
    const transcript = event.results[0]?.transcript?.trim()
    if (transcript) {
      heard.current = true
      onHeard(transcript)
    }
  })
  useSpeechRecognitionEvent('error', (event) => {
    if (event.error === 'aborted') return
    onProblem(ERRORS[event.error] ?? 'I could not understand that. Try again, or type your question.')
  })

  const listen = useCallback(async () => {
    if (!recognitionAvailable()) {
      setState('unavailable')
      onProblem(ERRORS['service-not-allowed'])
      return
    }
    const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync()
    if (!permission.granted) {
      onProblem(ERRORS['not-allowed'])
      return
    }
    Vibration.vibrate(30)
    ExpoSpeechRecognitionModule.start({
      lang: 'en-US',
      interimResults: false,
      maxAlternatives: 1,
      continuous: false,
      contextualStrings: CONTEXT_STRINGS,
      androidIntentOptions: { EXTRA_LANGUAGE_MODEL: 'web_search' },
    })
  }, [onProblem])

  const stop = useCallback(() => {
    ExpoSpeechRecognitionModule.stop()
  }, [])

  return { state, listen, stop }
}
