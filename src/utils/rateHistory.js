// Las dos series llegan ordenadas de más reciente a más antigua.
// Los datos de la consulta corta actualizan las fechas que ya estaban guardadas.
export function mergeHistory(recent = [], full = []) {
  if (!full.length) return recent;
  if (!recent.length) return full;
  const byDate = new Map(full.map((row) => [row.date, row]));
  for (const row of recent) byDate.set(row.date, row);
  return [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date));
}

// Una serie vacía no debe sustituir el último historial completo que se pudo leer.
export async function loadHistory(storage, key, maxAge, fetchRows) {
  let cached;
  try {
    cached = JSON.parse(await storage.getItem(key));
  } catch {
    // Una caché ilegible no impide consultar el servidor.
  }
  const saved = Array.isArray(cached?.data) && cached.data.length ? cached.data : null;
  if (saved && Date.now() - cached.timestamp < maxAge) return saved;

  let data;
  try {
    data = await fetchRows();
    if (!data.length) throw new Error('Historial vacío');
  } catch (error) {
    if (saved) return saved;
    throw error;
  }
  try {
    await storage.setItem(key, JSON.stringify({ data, timestamp: Date.now() }));
  } catch (error) {
    console.warn('No se pudo guardar el historial', error);
  }
  return data;
}
