import type { SubmitEvent } from 'react'
import type { BookResponseDto, BookRequestDto } from '@/dtos/book.dto'

type Props = {
  /** The book to edit. Without it, the form adds a new one. */
  book?: BookResponseDto
  /** Returns whether the book was saved; the form is then cleared. */
  onSave: (input: BookRequestDto) => Promise<boolean>
  onCancel: () => void
}

export const BookForm = ({ book, onSave, onCancel }: Props) => {
  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const saved = await onSave({
      title: String(data.get('title')),
      author: String(data.get('author')),
      pages: Number(data.get('pages')),
      publishedDate: String(data.get('publishedDate')),
    })
    if (saved) form.reset()
  }

  return (
    <form onSubmit={handleSubmit}>
      <input
        name="title"
        aria-label="Title"
        placeholder="Title"
        defaultValue={book?.title}
        required
      />
      <input
        name="author"
        aria-label="Author"
        placeholder="Author"
        defaultValue={book?.author}
        required
      />
      <input
        name="pages"
        aria-label="Pages"
        placeholder="Pages"
        type="number"
        min="1"
        defaultValue={book?.pages}
        required
      />
      <input
        name="publishedDate"
        aria-label="Published"
        type="date"
        defaultValue={book?.publishedDate}
        required
      />
      <button>{book ? 'Save' : 'Add'}</button>
      {book && (
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      )}
    </form>
  )
}
