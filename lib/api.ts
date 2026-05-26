export type ApiFetchResult<T = unknown> = {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
};

export async function apiFetch<T = unknown>(url: string, options?: RequestInit): Promise<ApiFetchResult<T>> {
  try {
    const response = await fetch(url, options);
    const text = await response.text();
    let data: unknown = null;

    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }

    if (response.ok) {
      return {
        ok: true,
        status: response.status,
        data: data as T,
      };
    }

    const errorMsg =
      typeof data === 'object' && data !== null && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : 'Error en la petición';

    return {
      ok: false,
      status: response.status,
      data: data as T,
      error: errorMsg,
    };
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Error de red';
    return {
      ok: false,
      status: 0,
      error: msg,
    };
  }
}
