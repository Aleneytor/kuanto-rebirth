import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Switch, View } from 'react-native';
import Constants from 'expo-constants';
import { nativeApplicationVersion } from 'expo-application';
import * as Haptics from 'expo-haptics';
import {
  Bell,
  ChevronRight,
  Database,
  Feather,
  FileText,
  Mail,
  RefreshCcw,
  Share2,
  ShieldCheck,
  Star,
} from 'lucide-react-native';
import { Text } from './AppText';
import BottomSheet, { SheetScrollView } from './BottomSheet';
import SegmentedControl from './SegmentedControl';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { FONTS } from '../theme/fonts';
import { useRates } from '../context/RateContext';
import { useNotifications } from '../context/NotificationContext';
import { CONTACT_EMAIL } from '../constants/config';
import { supportsLocal } from '../services/notificationService';
import { LITE_MODE_AVAILABLE, LITE_MODE_RECOMMENDED } from '../theme/performance';
import { rateApp, shareApp } from '../services/appActions';
import SourcesModal from './SourcesModal';

const APP_VERSION = nativeApplicationVersion ?? Constants.expoConfig?.version;

const THEME_OPTIONS = [
  { id: 'system', label: 'Sistema' },
  { id: 'light', label: 'Claro' },
  { id: 'dark', label: 'Oscuro' },
];

export default function SettingsModal({ visible, onClose, onOpenLegal, onDismissed }) {
  const styles = useThemedStyles(createStyles);
  const { colors, themePreference, setTheme, liteMode, setLiteMode } = useTheme();
  const { refreshRates } = useRates();
  const notifications = useNotifications();
  const [sourcesVisible, setSourcesVisible] = useState(false);
  const toggle = (enabled) => {
    Haptics.selectionAsync();
    notifications.sync({ enabled });
  };

  const light = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

  const sections = [
    {
      title: 'Consulta',
      items: [
        {
          id: 'sources',
          Icon: Database,
          accent: 'usd',
          label: 'Fuentes de datos',
          subtitle: 'BCV, Binance, Bybit',
          onPress: () => {
            light();
            setSourcesVisible(true);
          },
        },
        {
          id: 'refresh',
          Icon: RefreshCcw,
          accent: 'usd',
          label: 'Actualizar tasas',
          subtitle: 'Vuelve a consultar el servidor',
          onPress: async () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            await refreshRates(true);
          },
        },
      ],
    },
    {
      items: [
        {
          id: 'notifications',
          Icon: Bell,
          accent: 'usd',
          label: 'Notificaciones',
          pending: notifications.pending,
          type: 'switch',
          disabled: !supportsLocal || notifications.busy,
          value: !!notifications.enabled,
          onValueChange: toggle,
        },
        // Solo Android: sombras y animaciones más ligeras (theme/performance.js).
        ...(LITE_MODE_AVAILABLE
          ? [
              {
                id: 'lite-mode',
                Icon: Feather,
                accent: 'usd',
                label: 'Modo ligero',
                detail: LITE_MODE_RECOMMENDED
                  ? 'Recomendado para este teléfono'
                  : 'Animaciones y sombras más simples',
                type: 'switch',
                value: liteMode,
                onValueChange: (enabled) => {
                  Haptics.selectionAsync();
                  setLiteMode(enabled);
                },
              },
            ]
          : []),
      ],
    },
    {
      title: 'Soporte',
      items: [
        {
          id: 'contact',
          Icon: Mail,
          accent: 'eur',
          label: 'Contactar',
          subtitle: CONTACT_EMAIL,
          onPress: () => {
            light();
            Linking.openURL(`mailto:${CONTACT_EMAIL}`);
          },
        },
        {
          id: 'legal',
          Icon: FileText,
          accent: 'eur',
          label: 'Aviso Legal',
          subtitle: 'Términos y condiciones',
          onPress: () => {
            light();
            onOpenLegal('/legal');
          },
        },
        {
          id: 'privacy',
          Icon: ShieldCheck,
          accent: 'eur',
          label: 'Política de privacidad',
          subtitle: 'Qué datos usa Kuanto',
          onPress: () => {
            light();
            onOpenLegal('/privacy');
          },
        },
      ],
    },
  ];

  return (
    <>
      <BottomSheet visible={visible} onClose={onClose} onDismissed={onDismissed} title="Ajustes" size="large">
        <SheetScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
        <View style={[styles.section, styles.appearanceSection]}>
          <SegmentedControl
            options={THEME_OPTIONS}
            value={themePreference}
            motion="gentle"
            fontWeight="500"
            onChange={(value) => {
              Haptics.selectionAsync();
              setTheme(value);
            }}
          />
        </View>
        <SettingsSection section={sections[1]} styles={styles} colors={colors} />
        {[sections[0], sections[2]].map((section) => (
          <SettingsSection key={section.title} section={section} styles={styles} colors={colors} />
        ))}
        <View style={styles.shareRow}>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              shareApp();
            }}
            style={({ pressed }) => [styles.shareAction, { backgroundColor: colors.card, borderColor: colors.tint(0.08) }, pressed && { opacity: 0.7 }]}
          >
            <View style={[styles.shareIcon, { backgroundColor: colors.parallelOrange }]}> 
              <Share2 size={18} color={colors.scheme === 'dark' ? colors.onAccent : '#FFFFFF'} strokeWidth={2.5} />
            </View>
            <Text style={[styles.shareActionText, { color: colors.textPrimary }]}>Compartir</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              light();
              rateApp();
            }}
            style={({ pressed }) => [styles.shareAction, { backgroundColor: colors.card, borderColor: colors.tint(0.08) }, pressed && { opacity: 0.7 }]}
          >
            <View style={[styles.shareIcon, { backgroundColor: colors.parallelOrange }]}> 
              <Star size={18} color={colors.scheme === 'dark' ? colors.onAccent : '#FFFFFF'} strokeWidth={2.5} />
            </View>
            <Text style={[styles.shareActionText, { color: colors.textPrimary }]}>Calificar</Text>
          </Pressable>
        </View>
        <View style={styles.footer}>
          <Text style={[styles.version, { color: colors.textSecondary }]}>Kuanto v{APP_VERSION}</Text>
          <Text style={styles.creator}>© 2026 - Aora Estudio</Text>
        </View>
        </SheetScrollView>
      </BottomSheet>
      <SourcesModal visible={sourcesVisible} onClose={() => setSourcesVisible(false)} />
    </>
  );
}

function SettingsSection({ section, styles, colors }) {
  return (
    <View style={styles.section}>
      {section.title && <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>{section.title}</Text>}
      <View style={[styles.sectionCard, { backgroundColor: colors.card }]}> 
        {section.items.map((item, i) => (
          <View key={item.id}>
            <Pressable style={styles.item} disabled={item.disabled} onPress={item.type === 'switch' ? () => item.onValueChange(!item.value) : item.onPress}>
              <View style={styles.itemLeft}>
                <SettingIcon accent={item.accent} Icon={item.Icon} colors={colors} styles={styles} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.itemLabel, { color: colors.textPrimary }]}>{item.label}</Text>
                  {(item.pending || item.detail) && (
                    <Text style={[styles.itemDetail, { color: colors.textSecondary }]}>
                      {item.pending ? 'Cambio pendiente' : item.detail}
                    </Text>
                  )}
                </View>
              </View>
              {item.type === 'switch' ? (
                <Switch
                  disabled={item.disabled}
                  accessibilityLabel={item.label}
                  value={item.value}
                  onValueChange={item.onValueChange}
                  trackColor={{ false: colors.switchTrackOff, true: colors.bcvGreen }}
                  thumbColor="#FFFFFF"
                />
              ) : (
                <ChevronRight size={18} color={colors.textSecondary} />
              )}
            </Pressable>
            {i < section.items.length - 1 && <View style={[styles.divider, { backgroundColor: colors.divider }]} />}
          </View>
        ))}
      </View>
    </View>
  );
}

function SettingIcon({ accent, Icon, colors, styles }) {
  const backgroundColor = accent === 'eur' ? colors.euroBlue : accent === 'parallel' ? colors.parallelOrange : colors.bcvGreen;
  const iconColor = colors.scheme === 'dark' ? colors.onAccent : '#FFFFFF';
  return (
    <View style={[styles.iconBox, { backgroundColor }]}>
      <Icon size={18} color={iconColor} strokeWidth={2.5} />
    </View>
  );
}

const createStyles = (colors) => StyleSheet.create({
  scroll: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 16 },
  section: { marginBottom: 16 },
  appearanceSection: { marginBottom: 18 },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '500',
    fontFamily: FONTS.medium,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 7,
    marginLeft: 4,
  },
  sectionCard: { borderRadius: 22, overflow: 'hidden', borderWidth: 1, borderColor: colors.tint(0.08) },
  item: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingVertical: 8 },
  itemLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  iconBox: { width: 34, height: 34, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  itemDetail: { fontSize: 12, lineHeight: 16, marginTop: 2, marginRight: 6 },
  itemLabel: { fontSize: 15, fontWeight: '500', fontFamily: FONTS.medium },
  divider: { height: 1, marginLeft: 52 },
  shareRow: { flexDirection: 'row', gap: 10, marginBottom: 24 },
  shareAction: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 10, minHeight: 52, paddingHorizontal: 8, borderRadius: 22, borderWidth: 1 },
  shareActionText: { fontSize: 15, fontWeight: '500', fontFamily: FONTS.medium },
  shareIcon: { width: 34, height: 34, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  footer: { alignItems: 'center', marginTop: 12, gap: 4 },
  version: { fontSize: 13, fontWeight: '600' },
  creator: { fontSize: 12, color: colors.tint(0.3) },
});
