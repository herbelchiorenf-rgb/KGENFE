import { auth } from './firebase.ts';

let memoryToken: string | null = null;

export function setInMemoryToken(token: string | null) {
  memoryToken = token;
}

async function getFreshToken(): Promise<string | null> {
  const currentUser = auth.currentUser;
  if (currentUser) {
    const token = await currentUser.getIdToken();
    memoryToken = token;
    return token;
  }
  return memoryToken;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function apiRequest<T = any>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;
    authRequired?: boolean;
    retries?: number;
  } = {}
): Promise<T> {
  const { method = 'GET', body, authRequired = true } = options;
  const maxRetries = options.retries ?? (method === 'GET' ? 3 : 0);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (authRequired) {
    const token = await getFreshToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(path, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });

      if ((res.status === 502 || res.status === 503 || res.status === 504) && attempt < maxRetries) {
        await sleep(400 * Math.pow(2, attempt));
        continue;
      }

      const contentType = res.headers.get('content-type') || '';
      const isJson = contentType.includes('application/json');

      if (!isJson) {
        if (attempt < maxRetries) {
          await sleep(400 * Math.pow(2, attempt));
          continue;
        }
        throw new Error(
          res.ok
            ? 'Servidor reiniciando. Atualize ou tente novamente em instantes.'
            : `Erro na requisição (${res.status})`
        );
      }

      let data: any;
      try {
        data = await res.json();
      } catch {
        if (attempt < maxRetries) {
          await sleep(400 * Math.pow(2, attempt));
          continue;
        }
        throw new Error('Resposta inválida do servidor. Tente novamente.');
      }

      if (!res.ok) {
        throw new Error(data?.error || `Erro na requisição (${res.status})`);
      }
      return data as T;
    } catch (err) {
      lastError = err;
      const isNetworkError = err instanceof TypeError;
      if (isNetworkError && attempt < maxRetries) {
        await sleep(400 * Math.pow(2, attempt));
        continue;
      }
      throw err;
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Falha de conexão com o servidor.');
}
