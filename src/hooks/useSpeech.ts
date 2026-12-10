import { useCallback, useEffect, useRef, useState } from 'react'

// Minimal typing for the Web Speech API (Chrome ships it as webkitSpeechRecognition).
interface Recognition extends EventTarget {
  lang: string
  interimResults: boolean
  continuous: boolean
  maxAlternatives: number
  processLocally?: boolean
  start(): void
  stop(): void
  abort(): void
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
}
type RecognitionCtor = new () => Recognition

function recognitionCtor(): RecognitionCtor | undefined {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

export const speechSupported = () => typeof window !== 'undefined' && !!recognitionCtor()

const ERRORS: Record<string, string> = {
  'not-allowed': 'Microphone access is blocked. Allow it in your browser’s site settings.',
  'service-not-allowed': 'Speech recognition is turned off in this browser.',
  'no-speech': 'Didn’t hear anything. Tap the mic and try again.',
  network: 'Speech recognition needs a connection. Type the set instead.',
  'audio-capture': 'No microphone found.',
}

/** One-shot speech-to-text. Calls onFinal with the final transcript. */
export function useSpeech(onFinal: (text: string) => void) {
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const [error, setError] = useState<string | null>(null)
  const rec = useRef<Recognition | null>(null)
  const finalCb = useRef(onFinal)
  useEffect(() => {
    finalCb.current = onFinal
  }, [onFinal])

  const start = useCallback(() => {
    const Ctor = recognitionCtor()
    if (!Ctor) return setError('Voice input isn’t available in this browser. Type the set instead.')
    // Browsers only give the microphone to HTTPS pages (and localhost), e.g. not to http://<computer-ip>:5173.
    if (!window.isSecureContext) return setError('The microphone needs the app opened over HTTPS. Type the set instead.')
    rec.current?.abort()
    const r = new Ctor()
    r.lang = navigator.language || 'en-US'
    r.interimResults = true
    r.continuous = false
    r.maxAlternatives = 1
    // Newer Chrome can recognise on the device instead of sending audio to a server.
    if ('processLocally' in r) r.processLocally = true
    let final = ''
    r.onresult = (e) => {
      let text = ''
      for (let i = 0; i < e.results.length; i++) {
        text += e.results[i][0].transcript
        if (e.results[i].isFinal) final = text
      }
      setInterim(text)
    }
    r.onerror = (e) => {
      if (e.error !== 'aborted') setError(ERRORS[e.error] ?? 'Voice input stopped. Try again.')
    }
    r.onend = () => {
      setListening(false)
      if (final.trim()) finalCb.current(final.trim())
    }
    setError(null)
    setInterim('')
    setListening(true)
    rec.current = r
    try {
      r.start()
    } catch {
      setListening(false)
      setError('Couldn’t start the microphone.')
    }
  }, [])

  const stop = useCallback(() => rec.current?.stop(), [])
  /** Stop without using what was heard (e.g. you typed instead). */
  const cancel = useCallback(() => {
    rec.current?.abort()
    rec.current = null
    setListening(false)
    setInterim('')
  }, [])

  useEffect(() => () => rec.current?.abort(), [])

  return { listening, interim, error, start, stop, cancel, supported: speechSupported() }
}
