import type { BookResponseDto } from '@/dtos/book.dto'

type Props = {
  books: BookResponseDto[]
  /** This book can't be deleted while it is being edited. */
  editingId?: number
  onEdit: (book: BookResponseDto) => void
  onDelete: (book: BookResponseDto) => void
}

export const BookTable = ({ books, editingId, onEdit, onDelete }: Props) => {
  if (books.length === 0) return <p>No books yet.</p>

  return (
    <table>
      <thead>
        <tr>
          <th>Title</th>
          <th>Author</th>
          <th>Pages</th>
          <th>Published</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        {books.map((book) => (
          <tr key={book.id}>
            <td>{book.title}</td>
            <td>{book.author}</td>
            <td>{book.pages}</td>
            <td>{book.publishedDate}</td>
            <td>
              <button onClick={() => onEdit(book)}>Edit</button>{' '}
              <button
                disabled={editingId === book.id}
                onClick={() => onDelete(book)}
              >
                Delete
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
