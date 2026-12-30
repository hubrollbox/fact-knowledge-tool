export function getCampoRedirectSearch(search: string): string | null {
  const params = new URLSearchParams(search);
  if (params.get('campo') === '1') return null;

  params.set('campo', '1');
  return `?${params.toString()}`;
}
