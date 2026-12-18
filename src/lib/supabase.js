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
// Android no pone tiempo límite a fetch: una consulta colgada en una red móvil
// inestable dejaría la app esperando para siempre.
const REQUEST_TIMEOUT_MS = 15000;
// PostgREST devuelve como mucho 1000 filas por petición (max-rows), aunque se
// pida más: las consultas largas se piden por páginas.
const PAGE_SIZE = 1000;

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

const authHeaders = () => ({
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
});

/** Total de filas de "Content-Range: 0-999/1066" (null si no viene). */
function totalFromContentRange(header) {
  const total = header?.split('/')[1];
  return total && total !== '*' ? parseInt(total, 10) : null;
}

/**
 * Sin `limit`, o con uno mayor que PAGE_SIZE, se piden todas las filas por
 * páginas para que PostgREST no las corte en silencio.
 */
export async function query(table, { select = '*', filters = [], order, limit } = {}) {
  const params = [`select=${encodeURIComponent(select.replace(/\s+/g, ''))}`];
  for (const [column, op, value] of filters) {
    params.push(`${encodeURIComponent(column)}=${op}.${encodeURIComponent(value)}`);
  }
  if (order) params.push(`order=${order}`);

  const url = `${SUPABASE_URL}/rest/v1/${table}?${params.join('&')}`;
  const paginate = !limit || limit > PAGE_SIZE;

  try {
    const rows = [];
    let total = null;
    do {
      const pageSize = paginate ? Math.min(PAGE_SIZE, (limit ?? Infinity) - rows.length) : limit;
      const res = await fetchWithTimeout(`${url}&limit=${pageSize}&offset=${rows.length}`, {
        headers: {
          ...authHeaders(),
          Accept: 'application/json',
          ...(paginate && rows.length === 0 ? { Prefer: 'count=exact' } : {}),
        },
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        return { data: null, error: { status: res.status, message: text || res.statusText } };
      }
      const page = await res.json();
      rows.push(...page);
      if (!paginate) break;
      if (rows.length === page.length) total = totalFromContentRange(res.headers.get('content-range'));
      // Sin total conocido, una página incompleta o vacía indica el final.
      if (page.length === 0 || (total == null && page.length < pageSize)) break;
    } while (rows.length < Math.min(total ?? Infinity, limit ?? Infinity));
    return { data: rows, error: null };
  } catch (error) {
    return { data: null, error };
  }
}

export async function updateBcvSubscription(token, platform, enabled) {
  const rpc = enabled ? 'register_device_push_token' : 'disable_device_push_token';
  const body = enabled
    ? { p_token: token, p_platform: platform, p_enabled: true }
    : { p_token: token };
  const response = await fetchWithTimeout(`${SUPABASE_URL}/rest/v1/rpc/${rpc}`, {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error('No se pudo actualizar la suscripción al BCV');
}
