import { Alert, Linking, Platform, Pressable, StyleSheet } from 'react-native';
import { MessageCircle } from 'lucide-react-native';
import { useTheme } from '../theme/ThemeContext';
import { Text } from './AppText';

export default function WhatsAppButton({ message }) {
  const { colors } = useTheme();
  if (Platform.OS === 'web') return null;

  const openWhatsApp = async () => {
    try {
      // El usuario elige el chat y confirma el envío en WhatsApp.
      await Linking.openURL(`whatsapp://send?text=${encodeURIComponent(message)}`);
    } catch {
      Alert.alert('No se pudo abrir WhatsApp', 'Puedes copiar el mensaje y pegarlo en el chat.');
    }
  };

  return (
    <Pressable accessibilityRole="button" onPress={openWhatsApp} style={styles.button}>
      <MessageCircle size={18} color={colors.textPrimary} />
      <Text style={[styles.label, { color: colors.textPrimary }]}>Abrir en WhatsApp</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { flexDirection: 'row', gap: 8, justifyContent: 'center', alignItems: 'center', minHeight: 44, marginTop: 6 },
  label: { fontSize: 15, fontWeight: '700' },
});
