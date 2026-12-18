import test from 'node:test';
import assert from 'node:assert/strict';
import { transformFileSync } from '@babel/core';
import { fileURLToPath } from 'node:url';

// Carga src/lib/supabase.js con un fetch simulado de PostgREST.
function load(fetch) {
  const file = fileURLToPath(new URL('../src/lib/supabase.js', import.meta.url));
  const { code } = transformFileSync(file, {
    babelrc: false,
    configFile: false,
    plugins: ['@babel/plugin-transform-modules-commonjs'],
  });
  const exports = {};
  const require = (name) => {
    assert.equal(name, '../constants/config');
    return { SUPABASE_URL: 'https://example.invalid', SUPABASE_KEY: 'test' };
  };
  new Function('exports', 'require', 'fetch', code)(exports, require, fetch);
  return exports;
}

// Servidor con `total` filas que corta cada respuesta en `maxRows`.
function server(total, maxRows = 1000) {
  const rows = Array.from({ length: total }, (_, i) => ({ id: i }));
  const calls = [];
  const fetch = async (url, options) => {
    const params = new URL(url).searchParams;
    const limit = parseInt(params.get('limit'), 10);
    const offset = parseInt(params.get('offset'), 10);
    calls.push({ limit, offset, prefer: options.headers.Prefer });
    const page = rows.slice(offset, offset + Math.min(limit, maxRows));
    const end = page.length ? offset + page.length - 1 : offset;
    const count = options.headers.Prefer === 'count=exact' ? total : '*';
    return {
      ok: true,
      json: async () => page,
      headers: { get: (h) => (h === 'content-range' ? `${offset}-${end}/${count}` : null) },
    };
  };
  return { fetch, calls };
}

test('sin limit pide todas las filas por páginas de 1000', async () => {
  const s = server(2345);
  const { query } = load(s.fetch);
  const { data, error } = await query('daily_rates', { order: 'rate_date.desc' });
  assert.equal(error, null);
  assert.equal(data.length, 2345);
  assert.deepEqual(data.map((r) => r.id), [...Array(2345).keys()]);
  assert.deepEqual(s.calls.map((c) => c.offset), [0, 1000, 2000]);
});

test('un limit mayor que 1000 se respeta sin quedar cortado', async () => {
  const s = server(2345);
  const { query } = load(s.fetch);
  const { data } = await query('daily_rates', { limit: 1500 });
  assert.equal(data.length, 1500);
  assert.deepEqual(s.calls.map((c) => [c.offset, c.limit]), [[0, 1000], [1000, 500]]);
});

test('sigue pidiendo si el servidor corta en menos de 1000', async () => {
  const s = server(1200, 500);
  const { query } = load(s.fetch);
  const { data } = await query('daily_rates');
  assert.equal(data.length, 1200);
  assert.equal(s.calls.length, 3);
});

test('un limit pequeño hace una sola petición, sin contar filas', async () => {
  const s = server(2345);
  const { query } = load(s.fetch);
  const { data } = await query('daily_rates', { limit: 45 });
  assert.equal(data.length, 45);
  assert.deepEqual(s.calls, [{ limit: 45, offset: 0, prefer: undefined }]);
});

test('una petición fallida devuelve el error en vez de lanzar', async () => {
  const { query } = load(async () => ({ ok: false, status: 503, statusText: 'x', text: async () => 'caído' }));
  const { data, error } = await query('daily_rates');
  assert.equal(data, null);
  assert.deepEqual(error, { status: 503, message: 'caído' });
});

test('cada petición lleva una señal para cortarla por tiempo', async () => {
  let signal;
  const { query } = load(async (url, options) => {
    signal = options.signal;
    return { ok: true, json: async () => [], headers: { get: () => null } };
  });
  await query('daily_rates', { limit: 1 });
  assert.ok(signal instanceof AbortSignal);
  assert.equal(signal.aborted, false);
});
