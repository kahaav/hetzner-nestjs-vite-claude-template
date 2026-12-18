import type { Book } from '@/shared/book.schema'

type Props = {
  books: Book[]
  /** This book can't be deleted while it is being edited. */
  editingId?: number
  onEdit: (book: Book) => void
  onDelete: (book: Book) => void
}

export function BookTable({ books, editingId, onEdit, onDelete }: Props) {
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
