import { View } from 'react-native';
import { router } from 'expo-router';
import SettingsModal from '../components/SettingsModal';

export default function SettingsScreen() {
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <View style={{ flex: 1, backgroundColor: 'transparent' }}>
      <SettingsModal visible onClose={close} onOpenLegal={(path) => router.replace(path)} />
    </View>
  );
}
