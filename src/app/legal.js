import { Linking, Platform, Pressable } from 'react-native';
import { ExternalLink } from 'lucide-react-native';
import { Text } from '../components/AppText';
import LegalPage, { B, P } from '../components/LegalPage';
import { useTheme } from '../theme/ThemeContext';
import { BCV_URL } from '../constants/config';

export default function LegalScreen() {
  const { colors } = useTheme();
  return (
    <LegalPage title="Aviso Legal">
      <P>
        La información mostrada en esta aplicación tiene un carácter <B>exclusivamente informativo</B>. Kuanto no
        representa ni está afiliado a ninguna entidad gubernamental y no establece ninguna de las tasas aquí
        publicadas. La única tasa oficial en Venezuela es la publicada por el <B>Banco Central de Venezuela (BCV)</B>,
        disponible en su sitio web oficial.
      </P>
      <Pressable onPress={() => Linking.openURL(BCV_URL)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Text style={{ color: colors.bcvGreen, fontWeight: '700' }}>Visitar bcv.org.ve</Text>
        <ExternalLink size={14} color={colors.bcvGreen} />
      </Pressable>
      <P>
        En la aplicación, la tasa oficial del BCV se actualiza tras su publicación oficial en los días hábiles. Esta
        tasa solo se refleja en la calculadora cuando entra en vigencia según lo indicado oficialmente por el BCV.
      </P>
      <P>
        Se muestra asimismo una referencia del valor del <B>USDT (Tether)</B> frente al bolívar, calculada a partir de un
        promedio estadístico de anuncios en mercados P2P. El USDT es una stablecoin, pero no es dinero fiduciario ni
        debe interpretarse como una tasa oficial del dólar estadounidense. (1 USDT ≈ 1 USD, pero puede variar).
      </P>
      <P>
        La Tasa USDT mostrada se debe entender únicamente como una <B>referencia estadística</B>. En los mercados
        digitales P2P no existe un precio único, sino rangos de valores dinámicos. Por lo tanto, la cifra mostrada no
        equivale a un precio garantizado ni constituye una recomendación financiera.
      </P>
      <P>
        Esta aplicación no intermedia operaciones, no fija precios y no mantiene afiliación ni respaldo con ninguna
        plataforma de intercambio. El uso de esta información queda bajo la responsabilidad exclusiva del usuario.
      </P>
      {Platform.OS === 'android' && (
        <P>
          Para detectar y corregir fallos, Kuanto utiliza Firebase Crashlytics. Los informes de diagnóstico
          incluyen información técnica del dispositivo, la versión de la app, un identificador de instalación
          y detalles del error.
        </P>
      )}
    </LegalPage>
  );
}
