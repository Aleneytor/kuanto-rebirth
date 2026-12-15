/**
 * Hoja inferior con la "Brecha" entre tasas (BCV, EUR, USDT).
 * Se abre de forma opcional desde la barra inferior de la portada.
 */
import BottomSheet from './BottomSheet';
import GapCard from './GapCard';

export default function GapModal({ visible, onClose, rates, isHistorical, selectedDate, onReset }) {
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={isHistorical ? 'Brecha del día' : 'Brecha de hoy'}
      scrollable
      contentStyle={{ paddingHorizontal: 20 }}
    >
      <GapCard rates={rates} isHistorical={isHistorical} selectedDate={selectedDate} onReset={onReset} />
    </BottomSheet>
  );
}
