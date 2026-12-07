(function (root) {
  'use strict';
  let token;
  let tokenRequest;

  class ApiError extends Error {
    constructor(status, code, message) {
      super(message);
      this.status = status;
      this.code = code;
    }
  }

  async function csrf() {
    if (token) return token;
    if (!tokenRequest) {
      tokenRequest = request('/auth/csrf').then((value) => {
        token = value;
        return value;
      }).finally(() => { tokenRequest = null; });
    }
    return tokenRequest;
  }

  async function request(path, options = {}, retried = false) {
    const method = options.method || 'GET';
    const headers = { Accept: 'application/json', ...options.headers };
    let body = options.body;
    if (!['GET', 'HEAD'].includes(method)) {
      const current = await csrf();
      headers[current.headerName] = current.token;
      if (body !== undefined && !(body instanceof URLSearchParams)) {
        headers['Content-Type'] = 'application/json';
        body = JSON.stringify(body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch('/api' + path, {
        method, headers, body, credentials: 'same-origin', cache: 'no-store',
        signal: controller.signal, keepalive: !!options.keepalive,
      });
      const data = response.status === 204 ? null : await response.json().catch(() => null);
      if (response.status === 403 && !retried && method !== 'GET') {
        token = null;
        return request(path, options, true);
      }
      if (!response.ok) {
        throw new ApiError(response.status, data?.code || 'REQUEST_FAILED',
          data?.message || 'Не удалось выполнить запрос. Попробуйте ещё раз.');
      }
      return data;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(0, 'NETWORK', 'Нет связи с сервером. Проверьте подключение и повторите попытку.');
    } finally { clearTimeout(timer); }
  }

  async function login(email, password) {
    await request('/auth/login', { method: 'POST', body: new URLSearchParams({ email, password }) });
    token = null;
    await csrf();
    return request('/auth/me');
  }

  async function logout() {
    await request('/auth/logout', { method: 'POST' });
    token = null;
  }

  const api = { request, login, logout, ApiError };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BoardAPI = api;
})(typeof window !== 'undefined' ? window : globalThis);
