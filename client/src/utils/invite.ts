/**
 * Extracts a bare invite code from either a raw code or a full invite URL
 * (e.g. "http://localhost:5173/join/E93DCD0B/?ref=1" -> "E93DCD0B").
 */
export function extractInviteCode(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const withoutHash = trimmed.split('#')[0] ?? '';
  const withoutQuery = withoutHash.split('?')[0] ?? '';
  const withoutTrailingSlash = withoutQuery.replace(/\/+$/, '');
  if (!withoutTrailingSlash) return '';
  const segments = withoutTrailingSlash.split('/').filter(Boolean);
  return (segments[segments.length - 1] ?? '').trim();
}
