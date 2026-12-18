// What the web app sends to and expects from the API's /books endpoints.
// Keep in step with api/src/books/dtos.

/** Body for both creating and updating a book. */
export type BookRequestDto = {
  title: string
  author: string
  pages: number
  /** YYYY-MM-DD */
  publishedDate: string
}

export type BookResponseDto = {
  id: number
  title: string
  author: string
  pages: number
  /** YYYY-MM-DD */
  publishedDate: string
}
