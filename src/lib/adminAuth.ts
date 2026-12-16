let memoryAdminToken: string | null = null;

export function getAdminToken(): string | null {
  return memoryAdminToken;
}

export function setAdminToken(token: string): void {
  memoryAdminToken = token;
}

export function clearAdminToken(): void {
  memoryAdminToken = null;
}

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  if (!memoryAdminToken) {
    throw new Error('Admin sign-in is required.');
  }
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${memoryAdminToken}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(input, { ...init, headers });
  if (res.status === 401) {
    memoryAdminToken = null;
  }
  return res;
}
