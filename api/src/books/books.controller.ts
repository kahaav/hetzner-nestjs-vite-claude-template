import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { z } from 'zod';
import { bookInputSchema, type BookInput } from '@/shared/book.schema.js';
import { BooksService } from '@/books/books.service.js';

const idSchema = z.coerce.number().pipe(z.int32().positive());

@Controller('books')
export class BooksController {
  constructor(private readonly books: BooksService) {}

  @Get()
  findAll() {
    return this.books.findAll();
  }

  @Post()
  create(@Body({ schema: bookInputSchema }) book: BookInput) {
    return this.books.create(book);
  }

  @Put(':id')
  update(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: bookInputSchema }) book: BookInput,
  ) {
    return this.books.update(id, book);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', { schema: idSchema }) id: number) {
    return this.books.remove(id);
  }
}
