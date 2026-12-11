// Scanning a QR code without seeing it. While the camera searches, the phone gives a soft tick
// every second so the user knows it is still looking; when it finds a Solana address it
// buzzes once, says what it found, and goes back to where the scan was started.

import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { StyleSheet, Vibration, View } from 'react-native'
import { BigButton, Body, Said, Screen } from '@/components/ui'
import { parsePaymentRequest, spokenAddressEnd } from '@/lib/address'
import { plainSol } from '@/lib/presign'
import { say } from '@/lib/speech'

const INSTRUCTIONS =
  'Camera on. Hold the phone about a hand’s length from the code and move it slowly. A soft tick means it is still looking.'

export default function ScanScreen() {
  const router = useRouter()
  const params = useLocalSearchParams<{ for?: string }>()
  const [permission, requestPermission] = useCameraPermissions()
  const [said, setSaid] = useState('')
  const done = useRef(false)
  const wrongCodes = useRef(0)
  const tokenCodes = useRef('')

  const speak = (text: string) => {
    setSaid(text)
    void say(text)
  }

  useEffect(() => {
    if (!permission?.granted) return
    void say(INSTRUCTIONS)
    const ticker = setInterval(() => {
      if (!done.current) Vibration.vibrate(15)
    }, 1000)
    return () => clearInterval(ticker)
  }, [permission?.granted])

  function onScanned(result: BarcodeScanningResult) {
    if (done.current) return
    const request = parsePaymentRequest(result.data)
    if (!request) {
      wrongCodes.current += 1
      if (wrongCodes.current === 1) speak('That code is not a Solana address. Keep looking.')
      return
    }
    if (request.splToken && params.for !== 'contact') {
      // Earshot sends SOL only. Filling in a token request as SOL would send the wrong asset.
      if (tokenCodes.current !== result.data) {
        tokenCodes.current = result.data
        speak('That code asks for a token payment, not SOL. Earshot sends SOL only for now. Keep looking, or cancel.')
      }
      return
    }
    done.current = true
    Vibration.vibrate(250)
    const amount =
      request.amount !== undefined && !request.splToken ? ` It asks for ${plainSol(request.amount)} SOL.` : ''
    const label = request.label ? ` It calls itself ${request.label}.` : ''
    speak(`Found an address ${spokenAddressEnd(request.recipient)}.${amount}${label}`)
    if (params.for === 'contact') {
      router.dismissTo({ pathname: '/contacts', params: { address: request.recipient } })
      return
    }
    router.dismissTo({
      pathname: '/send',
      params: {
        address: request.recipient,
        sol: request.amount !== undefined ? plainSol(request.amount) : '',
        label: request.label ?? '',
      },
    })
  }

  if (!permission) {
    return (
      <Screen title="Scan QR code">
        <Body>Checking camera permission…</Body>
      </Screen>
    )
  }

  if (!permission.granted) {
    return (
      <Screen title="Scan QR code">
        <Body>Earshot needs the camera to read wallet QR codes. Nothing is recorded or sent anywhere.</Body>
        <BigButton label="Allow camera" variant="primary" onPress={() => void requestPermission()} />
      </Screen>
    )
  }

  return (
    <Screen title="Scan QR code">
      <View style={styles.camera} accessible accessibilityLabel="Camera view, looking for a QR code">
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={onScanned}
        />
      </View>
      <Said text={said || INSTRUCTIONS} />
      <BigButton label="Cancel" onPress={() => router.back()} />
    </Screen>
  )
}

const styles = StyleSheet.create({
  camera: { height: 380, borderRadius: 16, overflow: 'hidden' },
})
