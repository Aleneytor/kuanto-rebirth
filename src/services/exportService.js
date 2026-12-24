/**
 * Exportación del historial a Excel (.xlsx).
 * Portado de services/exportService de la web. En la web se descargaba con
 * un <a download>; en nativo se escribe en caché y se abre la hoja de
 * compartir del sistema (guardar en Archivos, Drive, WhatsApp, etc.).
 */
import * as XLSX from 'xlsx';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { fetchHistoricalRates, fetchUsdtHistory } from './rateService';
import { toYMD } from '../utils/dates';
import { formatPercent } from '../utils/formatCurrency';

/**
 * Une BCV + USDT día por día entre dos fechas (inclusive).
 * - Sábados y domingos: BCV = null (no hay publicación oficial).
 * - Brecha = (USDT - BCV) / BCV.
 */
export const fetchAndPrepareExportData = async (startDate, endDate) => {
  const [bcv, usdt] = await Promise.all([fetchHistoricalRates('all'), fetchUsdtHistory('all')]);
  const bcvByDate = new Map(bcv.map((r) => [r.date.split('T')[0], r]));
  const usdtByDate = new Map(usdt.map((r) => [r.date, r]));
  const rows = [];

  const cursor = new Date(startDate);
  cursor.setHours(0, 0, 0, 0);
  const end = new Date(endDate);
  end.setHours(23, 59, 59, 999);

  while (cursor <= end) {
    const ymd = toYMD(cursor);
    const b = bcvByDate.get(ymd);
    const u = usdtByDate.get(ymd);
    const dow = cursor.getDay();
    const weekend = dow === 0 || dow === 6;
    const bcvUsd = b && !weekend ? parseFloat(b.usd) : null;
    const bcvEur = b && !weekend ? parseFloat(b.eur) : null;
    const usdtVal = u ? parseFloat(u.usdt) : null;
    let gap = null;
    if (bcvUsd && usdtVal) gap = (usdtVal - bcvUsd) / bcvUsd;
    if (b || u) rows.push({ date: ymd, bcvUsd, bcvEur, usdt: usdtVal, gap });
    cursor.setDate(cursor.getDate() + 1);
  }
  return rows.sort((a, b) => new Date(b.date) - new Date(a.date));
};

export const exportToExcel = async (rows) => {
  const sheetData = [
    ['Fecha', 'Tasa BCV (USD)', 'Tasa BCV (EUR)', 'Promedio USDT', 'Brecha (%)'],
    ...rows.map((r) => [
      r.date,
      r.bcvUsd || 'N/A',
      r.bcvEur || 'N/A',
      r.usdt || 'N/A',
      r.gap !== null ? formatPercent(100 * r.gap) : 'N/A',
    ]),
  ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  ws['!cols'] = [{ wch: 12 }, { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Histórico Tasas');
  const base64 = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });

  const fileName = `Historico_Tasas_${toYMD(new Date())}.xlsx`;
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  await file.write(base64, { encoding: 'base64' });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      UTI: 'org.openxmlformats.spreadsheetml.sheet',
      dialogTitle: 'Guardar historial de tasas',
    });
  }
  return true;
};
