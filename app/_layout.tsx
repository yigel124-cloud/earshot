import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import 'react-native-reanimated'
import { AppProviders } from '@/components/app-providers'
import { ArrivalWatcher } from '@/components/arrival-watcher'
import { palettes } from '@/constants/theme'
import { StoreProvider, useStore } from '@/lib/store'

function ThemedStack() {
  const { settings } = useStore()
  const theme = palettes[settings.theme] ?? palettes.dark
  return (
    <>
      <ArrivalWatcher />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.background } }} />
      <StatusBar style={theme.name === 'light' ? 'dark' : 'light'} />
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
