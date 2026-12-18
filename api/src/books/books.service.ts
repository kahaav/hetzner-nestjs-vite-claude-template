import { Injectable, NotFoundException } from '@nestjs/common';
import { BookEntity } from '@/books/book.entity.js';
import { BooksRepository } from '@/books/books.repository.js';
import type { Book, BookInput } from '@/shared/book.schema.js';

@Injectable()
export class BooksService {
  constructor(private readonly books: BooksRepository) {}

  async findAll(): Promise<Book[]> {
    const entities = await this.books.findAll();
    return entities.map(toBook);
  }

  async create(input: BookInput): Promise<Book> {
    return toBook(await this.books.create(toEntity(input)));
  }

  async update(id: number, input: BookInput): Promise<Book> {
    const entity = toEntity(input);
    entity.id = id;
    const updated = await this.books.update(entity);
    if (!updated) throw new NotFoundException('Book not found');
    return toBook(updated);
  }

  async remove(id: number): Promise<void> {
    const deleted = await this.books.delete(id);
    if (!deleted) throw new NotFoundException('Book not found');
  }
}

/** The id is left unset: the database generates it for new books. */
function toEntity(input: BookInput): BookEntity {
  const entity = new BookEntity();
  entity.title = input.title;
  entity.author = input.author;
  entity.pages = input.pages;
  entity.publishedDate = input.publishedDate;
  return entity;
}

function toBook(entity: BookEntity): Book {
  return {
    id: entity.id,
    title: entity.title,
    author: entity.author,
    pages: entity.pages,
    publishedDate: entity.publishedDate,
  };
}
