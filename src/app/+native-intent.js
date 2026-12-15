/**
 * Deep links: la app Android abría enlaces https://kuanto.online/app/...
 * Las rutas de la web estaban bajo /app (ej. /app/settings), aquí no.
 */
export function redirectSystemPath({ path }) {
  try {
    const url = new URL(path, 'https://kuanto.online');
    if (url.hostname === 'kuanto.online') {
      const route = url.pathname.replace(/^\/app/, '') || '/';
      const allowed = ['/', '/settings', '/sources', '/legal', '/welcome'];
      return allowed.includes(route) ? route : '/';
    }
    return path;
  } catch {
    return '/';
  }
}
