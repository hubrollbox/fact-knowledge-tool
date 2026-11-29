const DEFAULT_POST_SIGNUP_PATH = '/configuracao-inicial';

/** Keeps authentication redirects inside the application and avoids returning to the login page. */
export function getSafeAuthNextPath(candidate?: string | null): string {
  if (!candidate) return DEFAULT_POST_SIGNUP_PATH;

  try {
    const target = new URL(candidate, 'https://fkt.invalid');
    if (target.origin !== 'https://fkt.invalid') return DEFAULT_POST_SIGNUP_PATH;
    if (!target.pathname.startsWith('/') || target.pathname.startsWith('/login') || target.pathname.startsWith('//')) {
      return DEFAULT_POST_SIGNUP_PATH;
    }
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return DEFAULT_POST_SIGNUP_PATH;
  }
}

/** Supabase returns the verified session to Login, which then resumes the intended route. */
export function getEmailConfirmationRedirect(origin: string, nextPath?: string | null): string {
  const redirect = new URL('/login', origin);
  redirect.searchParams.set('next', getSafeAuthNextPath(nextPath));
  return redirect.toString();
}
