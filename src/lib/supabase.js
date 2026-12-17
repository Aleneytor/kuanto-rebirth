import { SUPABASE_KEY, SUPABASE_URL } from '../constants/config';

/**
 * Cliente REST mínimo para Supabase (PostgREST).
 * Replica exactamente las consultas que hacía la web con supabase-js,
 * sin necesidad de polyfills.
 *
 * Uso:
 *   const { data, error } = await query('daily_rates', {
 *     select: 'rate_date, bcv_usd',
 *     filters: [['rate_date', 'gte', '2025-01-01'], ['bcv_usd', 'not.is', 'null']],
 *     order: 'rate_date.desc',
 *     limit: 45,
 *   });
 */
export async function query(table, { select = '*', filters = [], order, limit } = {}) {
  const params = [`select=${encodeURIComponent(select.replace(/\s+/g, ''))}`];
  for (const [column, op, value] of filters) {
    params.push(`${encodeURIComponent(column)}=${op}.${encodeURIComponent(value)}`);
  }
  if (order) params.push(`order=${order}`);
  if (limit) params.push(`limit=${limit}`);

  const url = `${SUPABASE_URL}/rest/v1/${table}?${params.join('&')}`;

  try {
    const res = await fetch(url, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        Accept: 'application/json',
      },
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      return { data: null, error: { status: res.status, message: text || res.statusText } };
    }
    const data = await res.json();
    return { data, error: null };
  } catch (error) {
    return { data: null, error };
  }
}

export async function updateBcvSubscription(token, platform, enabled) {
  const rpc = enabled ? 'register_device_push_token' : 'disable_device_push_token';
  const body = enabled
    ? { p_token: token, p_platform: platform, p_enabled: true }
    : { p_token: token };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${rpc}`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error('No se pudo actualizar la suscripción al BCV');
  } finally {
    clearTimeout(timeout);
  }
}
