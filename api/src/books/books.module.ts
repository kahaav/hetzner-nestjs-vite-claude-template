import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookEntity } from '@/books/book.entity.js';
import { BooksController } from '@/books/books.controller.js';
import { BooksRepository } from '@/books/books.repository.js';
import { BooksService } from '@/books/books.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([BookEntity])],
  controllers: [BooksController],
  providers: [BooksService, BooksRepository],
})
export class BooksModule {}
