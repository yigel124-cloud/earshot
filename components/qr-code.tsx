// A QR code drawn from plain boxes (lib/qr.ts makes the pattern). Always black on white with
// a quiet margin, whatever the app's colours, because that is what cameras read best.

import { useMemo } from 'react'
import { StyleSheet, View } from 'react-native'
import { encodeQr, qrRuns } from '@/lib/qr'

/** Light modules around the code that the standard asks for. */
const QUIET = 4

export function QrCode({ value, label }: { value: string; label: string }) {
  const rows = useMemo(() => qrRuns(encodeQr(value)), [value])
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={styles.card}>
      <View style={styles.quiet} />
      {rows.map((runs, y) => (
        <View key={y} style={styles.row}>
          <View style={styles.quiet} />
          {runs.map((run, i) => (
            <View key={i} style={[{ flex: run.length }, run.dark ? styles.dark : styles.light]} />
          ))}
          <View style={styles.quiet} />
        </View>
      ))}
      <View style={styles.quiet} />
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 340,
    aspectRatio: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
  },
  row: { flex: 1, flexDirection: 'row' },
  // Dark runs reach one pixel into the row below, which then draws over it, so rounding can
  // never leave a light seam between two dark modules.
  dark: { backgroundColor: '#000000', marginBottom: -1 },
  light: { backgroundColor: '#FFFFFF' },
  quiet: { flex: QUIET },
})
