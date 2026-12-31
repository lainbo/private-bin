export function parseCookies(request: Request): Map<string, string> {
  const header = request.headers.get('Cookie') ?? '';
  const cookies = new Map<string, string>();
  for (const chunk of header.split(';')) {
    const [rawName, ...rawValue] = chunk.trim().split('=');
    if (!rawName) continue;
    cookies.set(rawName, decodeCookieValue(rawValue.join('=')));
  }
  return cookies;
}

// 父域名下其他站点写入的 cookie 也会随请求发来，值不一定是合法的百分号编码。
function decodeCookieValue(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function sessionCookie(token: string, maxAgeSeconds: number, secure: boolean): string {
  const parts = [
    `pb_session=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function clearSessionCookie(secure: boolean): string {
  const parts = ['pb_session=', 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}
