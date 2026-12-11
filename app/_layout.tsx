import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import 'react-native-reanimated'
import { AppProviders } from '@/components/app-providers'
import { ArrivalWatcher } from '@/components/arrival-watcher'
import { palettes } from '@/constants/theme'
import { StoreProvider, useStore } from '@/lib/store'

function ThemedStack() {
  const { settings } = useStore()
  const theme = settings.highContrast ? palettes.dark : palettes.light
  return (
    <>
      <ArrivalWatcher />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.background } }} />
      <StatusBar style={settings.highContrast ? 'light' : 'dark'} />
    </>
  )
}

export default function RootLayout() {
  return (
    <AppProviders>
      <StoreProvider>
        <ThemedStack />
      </StoreProvider>
    </AppProviders>
  )
}
