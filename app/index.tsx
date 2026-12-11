import { Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { AppConfig } from '@/constants/app-config'
import { appStyles } from '@/constants/app-styles'

export default function HomeScreen() {
  // Anywhere below `AppProviders`, `useSeekerWallet()` from '@/components/seeker-wallet-provider' gives you
  // the connected account, the RPC client and the sign and send methods.
  return (
    <SafeAreaView style={appStyles.screen}>
      <View style={appStyles.stack}>
        <Text style={appStyles.title}>{AppConfig.identity.name}</Text>
        <Text>Edit app/index.tsx to start building.</Text>
      </View>
    </SafeAreaView>
  )
}
