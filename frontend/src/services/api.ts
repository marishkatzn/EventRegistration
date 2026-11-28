import axios from 'axios'

export const api = axios.create({ baseURL: '/api', timeout: 15000 })

export async function post<T>(url: string, body?: unknown): Promise<T> {
  return write('post', url, body)
}

export async function write<T>(method: 'post' | 'put', url: string, body?: unknown): Promise<T> {
  const { data: csrf } = await api.get<{ headerName: string; token: string }>('/auth/csrf')
  const { data } = await api.request<T>({ method, url, data: body, headers: { [csrf.headerName]: csrf.token } })
  return data
}

export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.') {
  if (!axios.isAxiosError(error)) return fallback
  return error.response?.data?.message || (error.response ? fallback : 'Could not reach the server. Try again.')
}

export function fieldErrors(error: unknown): Record<string, string> {
  return axios.isAxiosError(error) ? error.response?.data?.fields ?? {} : {}
}
