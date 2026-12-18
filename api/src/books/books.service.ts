import { Injectable, NotFoundException } from '@nestjs/common';
import { BookEntity } from '@/books/book.entity.js';
import { BooksRepository } from '@/books/books.repository.js';
import type { BookRequestDto } from '@/books/dtos/book-request.dto.js';
import type { BookResponseDto } from '@/books/dtos/book-response.dto.js';

@Injectable()
export class BooksService {
  constructor(private readonly books: BooksRepository) {}

  async findAll(): Promise<BookResponseDto[]> {
    const entities = await this.books.findAll();
    return entities.map(toBook);
  }

  async create(input: BookRequestDto): Promise<BookResponseDto> {
    return toBook(await this.books.create(toEntity(input)));
  }

  async update(id: number, input: BookRequestDto): Promise<BookResponseDto> {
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
const toEntity = (input: BookRequestDto): BookEntity => {
  const entity = new BookEntity();
  entity.title = input.title;
  entity.author = input.author;
  entity.pages = input.pages;
  entity.publishedDate = input.publishedDate;
  return entity;
};

const toBook = (entity: BookEntity): BookResponseDto => {
  return {
    id: entity.id,
    title: entity.title,
    author: entity.author,
    pages: entity.pages,
    publishedDate: entity.publishedDate,
  };
};
