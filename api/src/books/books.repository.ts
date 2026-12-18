import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BookEntity } from '@/books/book.entity.js';

@Injectable()
export class BooksRepository {
  constructor(
    @InjectRepository(BookEntity)
    private readonly books: Repository<BookEntity>,
  ) {}

  findAll(): Promise<BookEntity[]> {
    return this.books.find({ order: { id: 'ASC' } });
  }

  create(book: BookEntity): Promise<BookEntity> {
    return this.books.save(book);
  }

  /** Returns undefined if the book doesn't exist. */
  async update(book: BookEntity): Promise<BookEntity | undefined> {
    const { id, ...values } = book;
    const { affected } = await this.books.update(id, values);
    return affected ? book : undefined;
  }

  /** Returns whether the book existed. */
  async delete(id: number): Promise<boolean> {
    const { affected } = await this.books.delete(id);
    return !!affected;
  }
}
