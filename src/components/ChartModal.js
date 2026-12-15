/**
 * Hoja inferior con el gráfico de "Actividad Histórica".
 * Se abre desde la barra inferior de la portada.
 */
import BottomSheet from './BottomSheet';
import HistoryChart from './HistoryChart';

export default function ChartModal({ visible, onClose, historyData, usdtData, baseDate, onReset }) {
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Actividad histórica"
      scrollable
      contentStyle={{ paddingHorizontal: 20 }}
    >
      <HistoryChart historyData={historyData} usdtData={usdtData} baseDate={baseDate} onReset={onReset} />
    </BottomSheet>
  );
}
