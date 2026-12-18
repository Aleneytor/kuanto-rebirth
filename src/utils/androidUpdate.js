export const DISMISS_MS = 72 * 60 * 60 * 1000;
export const DISMISS_KEY = '@kuanto_android_update_dismissed';

// Google Play ordena por versionCode, incluso si dos builds tienen el mismo nombre.
export function availableUpdate(row, installed, dismissed, now = Date.now()) {
  if (!Number.isSafeInteger(installed) || installed < 1 || row?.enabled !== true) return null;
  const { version_code: code, version_name: version, mandatory, notes } = row;
  if (!Number.isSafeInteger(code) || code <= installed || typeof mandatory !== 'boolean') return null;
  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+$/.test(version) || version.length > 24) return null;
  if (!Array.isArray(notes) || !notes.length || notes.length > 8 ||
      notes.some((text) => typeof text !== 'string' || !text.trim() || text.length > 240)) return null;
  if (!mandatory && dismissed?.code === code && Number.isFinite(dismissed.at)) {
    const elapsed = now - dismissed.at;
    if (elapsed >= 0 && elapsed < DISMISS_MS) return null;
  }
  return { code, version, mandatory, notes: notes.map((text) => text.trim()) };
}
