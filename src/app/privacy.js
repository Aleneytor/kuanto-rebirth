/**
 * Política de privacidad dentro de la app (Google Play la exige aquí y en la ficha).
 * Debe coincidir con la publicada en la web y con Seguridad de los datos de Play Console.
 */
import { Linking, Platform, Pressable } from 'react-native';
import { Text } from '../components/AppText';
import LegalPage, { B, P } from '../components/LegalPage';
import { useTheme } from '../theme/ThemeContext';
import { CONTACT_EMAIL } from '../constants/config';

export default function PrivacyScreen() {
  const { colors } = useTheme();
  return (
    <LegalPage title="Política de privacidad">
      <P>Última actualización: 23 de diciembre de 2026. Responsable: Aora Estudio.</P>
      <P>
        Kuanto no requiere cuenta ni registro. Esta política explica qué datos se usan para que la app funcione.
      </P>
      <P>
        <B>Datos de pago.</B> Los datos de Pago Móvil y de cuentas bancarias que guardas se quedan en tu teléfono. Kuanto
        no los envía a sus servidores. Solo salen de la app cuando tú los copias o los compartes. Puedes borrarlos en
        «Tus Datos» o desinstalando la app.
      </P>
      <P>
        <B>Notificaciones.</B> Si las activas, guardamos en nuestra base de datos (Supabase) un identificador de
        notificaciones de tu dispositivo y su sistema operativo, para avisarte de la nueva tasa del BCV. El envío usa el
        servicio de Expo y el de Google o Apple. Si las desactivas en Ajustes, ese identificador se da de baja.
      </P>
      <P>
        <B>Anuncios.</B> Kuanto muestra anuncios de Google AdMob, que puede recopilar el identificador de publicidad, la
        ubicación aproximada, las interacciones con la app y datos de diagnóstico del dispositivo para mostrar y medir
        anuncios. Puedes restablecer o eliminar el identificador de publicidad en los ajustes de tu teléfono.
      </P>
      {Platform.OS === 'android' && (
        <P>
          <B>Informes de fallos.</B> Usamos Firebase Crashlytics para detectar y corregir errores. Recibe información
          técnica del dispositivo, la versión de la app, un identificador de instalación y detalles del error.
        </P>
      )}
      <P>
        <B>Conexión.</B> Las consultas de tasas viajan cifradas (HTTPS). Como en cualquier servicio de internet, los
        proveedores reciben datos técnicos de la conexión, como la dirección IP.
      </P>
      <P>
        <B>Tus opciones.</B> Escríbenos para hacer preguntas sobre tu privacidad o pedir que eliminemos los datos
        asociados a tu dispositivo.
      </P>
      <Pressable accessibilityRole="link" onPress={() => Linking.openURL(`mailto:${CONTACT_EMAIL}`)}>
        <Text style={{ color: colors.textPrimary, fontWeight: '700', textDecorationLine: 'underline' }}>{CONTACT_EMAIL}</Text>
      </Pressable>
    </LegalPage>
  );
}
