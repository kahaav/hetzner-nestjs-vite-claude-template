import type { Book, BookInput } from '@/shared/book.schema'

async function request<T>(method: string, path: string, body?: BookInput) {
  const response = await fetch(import.meta.env.VITE_API_URL + path, {
    method,
    headers: body && { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  })
  if (!response.ok) {
    const error = await response.json().catch(() => null)
    throw new Error(String(error?.message ?? response.statusText))
  }
  return (response.status === 204 ? undefined : await response.json()) as T
}

export const getBooks = () => request<Book[]>('GET', '/books')
export const createBook = (book: BookInput) =>
  request<Book>('POST', '/books', book)
export const updateBook = (id: number, book: BookInput) =>
  request<Book>('PUT', `/books/${id}`, book)
export const deleteBook = (id: number) =>
  request<void>('DELETE', `/books/${id}`)
