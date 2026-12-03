export function normalizePathname(raw: string): string {
  const withoutQuery = raw.split('?')[0].split('#')[0].trim();
  if (!withoutQuery || withoutQuery === '/') return '/';
  const withLeading = withoutQuery.startsWith('/') ? withoutQuery : `/${withoutQuery}`;
  const trimmed = withLeading.replace(/\/+$/, '');
  return (trimmed || '/').toLowerCase();
}

/**
 * Returns the clean route path from window.location.pathname,
 * while gracefully translating any legacy hash routes (e.g. #/apply -> /apply).
 */
export function getEffectivePathname(): string {
  try {
    const hash = window.location.hash || '';
    if (hash.startsWith('#/')) {
      return normalizePathname(hash.slice(1));
    }
    return normalizePathname(window.location.pathname);
  } catch {
    return '/';
  }
}

/**
 * Navigates to a clean root-relative path without `#` hashes
 * and notifies popstate listeners.
 */
export function navigateToPath(path: string, replace = false): void {
  const target = path.startsWith('/') ? path : `/${path}`;
  try {
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (current !== target) {
      if (replace) {
        window.history.replaceState({}, '', target);
      } else {
        window.history.pushState({}, '', target);
      }
    }
    window.dispatchEvent(new PopStateEvent('popstate'));
  } catch {
    window.location.assign(target);
  }
}
