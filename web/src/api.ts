import type { BookResponseDto, BookRequestDto } from '@/dtos/book.dto'

const request = async <T>(
  method: string,
  path: string,
  body?: BookRequestDto,
) => {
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

export const getBooks = () => request<BookResponseDto[]>('GET', '/books')
export const createBook = (book: BookRequestDto) =>
  request<BookResponseDto>('POST', '/books', book)
export const updateBook = (id: number, book: BookRequestDto) =>
  request<BookResponseDto>('PUT', `/books/${id}`, book)
export const deleteBook = (id: number) =>
  request<void>('DELETE', `/books/${id}`)
