import { useEffect, useState } from 'react'
import { createBook, deleteBook, getBooks, updateBook } from '@/api'
import { BookForm } from '@/components/BookForm'
import { BookTable } from '@/components/BookTable'
import type { BookResponseDto, BookRequestDto } from '@/dtos/book.dto'
import './App.css'

const App = () => {
  const [books, setBooks] = useState<BookResponseDto[]>()
  const [editing, setEditing] = useState<BookResponseDto>()
  const [error, setError] = useState('')

  useEffect(() => {
    getBooks().then(setBooks, (e: Error) => setError(e.message))
  }, [])

  /** Runs a change, then reloads the list. Returns whether it succeeded. */
  const save = async (change: Promise<unknown>) => {
    try {
      await change
      setBooks(await getBooks())
      setError('')
      return true
    } catch (e) {
      setError((e as Error).message)
      return false
    }
  }

  const handleSave = async (input: BookRequestDto) => {
    const saved = await save(
      editing ? updateBook(editing.id, input) : createBook(input),
    )
    if (saved) setEditing(undefined)
    return saved
  }

  return (
    <main>
      <h1>Books</h1>
      {/* The key resets the fields when another book is edited. */}
      <BookForm
        key={editing?.id}
        book={editing}
        onSave={handleSave}
        onCancel={() => setEditing(undefined)}
      />
      {error && <p role="alert">{error}</p>}
      {!books && !error && <p>Loading…</p>}
      {books && (
        <BookTable
          books={books}
          editingId={editing?.id}
          onEdit={setEditing}
          onDelete={(book) => save(deleteBook(book.id))}
        />
      )}
    </main>
  )
}

export default App
