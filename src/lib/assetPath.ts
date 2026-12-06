const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

/**
 * Prefixes root-relative static asset URLs with NEXT_PUBLIC_BASE_PATH when hosted under
 * a GitHub Pages repository subpath (e.g. `/markdown-academy`).
 */
export function assetPath(p: string): string {
  if (!p.startsWith('/')) return p;
  if (BASE_PATH && p.startsWith(`${BASE_PATH}/`)) return p;
  return `${BASE_PATH}${p}`;
}
