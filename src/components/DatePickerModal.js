/** Selector de fecha reutilizable basado en react-native-calendars. */
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Calendar, LocaleConfig } from 'react-native-calendars';
import Animated, { FadeInDown, FadeOutDown, ReduceMotion } from 'react-native-reanimated';
import { RotateCcw } from 'lucide-react-native';
import { Text } from './AppText';
import BottomSheet from './BottomSheet';
import PeriodNavigator from './PeriodNavigator';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { FONTS } from '../theme/fonts';
import { MONTHS, getVenezuelaToday, parseLocalDate, toYMD } from '../utils/dates';

LocaleConfig.locales.es = {
  monthNames: ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'],
  monthNamesShort: ['Ene.', 'Feb.', 'Mar.', 'Abr.', 'May.', 'Jun.', 'Jul.', 'Ago.', 'Sep.', 'Oct.', 'Nov.', 'Dic.'],
  dayNames: ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'],
  dayNamesShort: ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'],
  today: 'Hoy',
};
LocaleConfig.defaultLocale = 'es';

export default function DatePickerModal({ visible, onClose, onSelectDate, selectedDate, maxDate }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const selectedYmd = toYMD(selectedDate);
  const maximumDate = maxDate ? (typeof maxDate === 'string' ? maxDate : toYMD(maxDate)) : getVenezuelaToday();
  const todayYmd = getVenezuelaToday();
  const [visibleMonthOverride, setVisibleMonthOverride] = useState(null);
  const visibleMonth = visibleMonthOverride ?? selectedDate;
  const maximumMonth = parseLocalDate(maximumDate);
  // Siempre con año: al retroceder a meses de otro año, el mes solo era ambiguo.
  const monthLabel = `${MONTHS[visibleMonth.getMonth()]} ${visibleMonth.getFullYear()}`;

  // Cambiar la tarjeta o el mes durante el cierre altera la altura de la
  // hoja. Esperar a onDismissed y conservar el destino elegido en Exportar.
  const pendingSelection = useRef(null);
  const selectDate = ({ dateString }) => {
    pendingSelection.current = () => onSelectDate(parseLocalDate(dateString));
    onClose();
  };
  const finishClose = () => {
    const apply = pendingSelection.current;
    pendingSelection.current = null;
    setVisibleMonthOverride(null);
    apply?.();
  };

  const changeVisibleMonth = (date) => setVisibleMonthOverride(date);
  const moveMonth = (offset) => changeVisibleMonth(new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + offset, 1));
  const canMoveForward = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 1) <= maximumMonth;
  const showTodayButton = selectedYmd !== todayYmd || toYMD(visibleMonth).slice(0, 7) !== todayYmd.slice(0, 7);

  return (
    <BottomSheet visible={visible} onClose={onClose} onDismissed={finishClose} title="Elige fecha" contentStyle={styles.sheetContent}>
      <View style={styles.calendarFrame}>
        <Calendar
          key={toYMD(visibleMonth).slice(0, 7)}
          current={toYMD(visibleMonth)}
          maxDate={maximumDate}
          firstDay={1}
          enableSwipeMonths
          onMonthChange={({ dateString }) => changeVisibleMonth(parseLocalDate(dateString))}
          onDayPress={selectDate}
          markedDates={{ [selectedYmd]: { selected: true, selectedColor: colors.bcvGreen } }}
          hideArrows
          renderHeader={() => (
            <PeriodNavigator
              label={monthLabel}
              canGoForward={canMoveForward}
              onBack={() => moveMonth(-1)}
              onForward={() => moveMonth(1)}
            />
          )}
          theme={{
            calendarBackground: 'transparent',
            monthTextColor: colors.textPrimary,
            textMonthFontFamily: FONTS.medium,
            textMonthFontWeight: '500',
            textMonthFontSize: 18,
            textDayFontFamily: FONTS.medium,
            textDayFontWeight: '500',
            textDayFontSize: 15,
            textDayStyle: { marginTop: 0, textAlign: 'center', includeFontPadding: false },
            textDayHeaderFontFamily: FONTS.medium,
            textDayHeaderFontWeight: '500',
            textDayHeaderFontSize: 12,
            dayTextColor: colors.textPrimary,
            textDisabledColor: colors.tint(0.18),
            textSectionTitleColor: colors.textSecondary,
            todayTextColor: colors.bcvGreen,
            selectedDayTextColor: colors.onAccent,
            arrowColor: colors.textPrimary,
            'stylesheet.calendar.header': {
              header: styles.calendarHeader,
              headerContainer: styles.calendarHeaderContainer,
              week: styles.weekHeader,
            },
            'stylesheet.day.basic': {
              base: styles.dayBase,
            },
          }}
        />
      </View>
      {showTodayButton && (
        <Animated.View
          entering={FadeInDown.duration(220).reduceMotion(ReduceMotion.System)}
          exiting={FadeOutDown.duration(160).reduceMotion(ReduceMotion.System)}
          style={[styles.footer, { borderTopColor: colors.divider }]}
        >
          <Pressable
            onPress={() => selectDate({ dateString: todayYmd })}
            style={({ pressed }) => [styles.todayBtn, { backgroundColor: colors.tint(0.08), borderColor: colors.glassBorder }, pressed && { opacity: 0.7 }]}
          >
            <RotateCcw size={16} color={colors.textPrimary} />
            <Text style={[styles.todayText, { color: colors.textPrimary }]}>Volver a hoy</Text>
          </Pressable>
        </Animated.View>
      )}
    </BottomSheet>
  );
}

const createStyles = () =>
  StyleSheet.create({
    sheetContent: { paddingHorizontal: 8 },
    calendarFrame: { paddingHorizontal: 4, paddingTop: 2 },
    calendarHeader: { paddingLeft: 10, paddingRight: 10, paddingTop: 6, paddingBottom: 14 },
    calendarHeaderContainer: { flex: 1 },
    weekHeader: { marginTop: 2, marginBottom: 8, flexDirection: 'row', justifyContent: 'space-around' },
    dayBase: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
    footer: { alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 14, paddingBottom: 2 },
    todayBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 18,
      paddingVertical: 11,
      borderRadius: 999,
      borderWidth: 1,
    },
    todayText: { fontSize: 14, fontWeight: '700' },
  });
