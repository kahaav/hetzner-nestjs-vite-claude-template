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
import { BooksService } from '@/books/books.service.js';
import { BookParamsDto } from '@/books/dtos/book-params.dto.js';
import { BookRequestDto } from '@/books/dtos/book-request.dto.js';
import { BookResponseDto } from '@/books/dtos/book-response.dto.js';

@Controller('books')
export class BooksController {
  constructor(private readonly books: BooksService) {}

  @Get()
  findAll(): Promise<BookResponseDto[]> {
    return this.books.findAll();
  }

  @Post()
  create(@Body() book: BookRequestDto): Promise<BookResponseDto> {
    return this.books.create(book);
  }

  @Put(':id')
  update(
    @Param() { id }: BookParamsDto,
    @Body() book: BookRequestDto,
  ): Promise<BookResponseDto> {
    return this.books.update(id, book);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param() { id }: BookParamsDto): Promise<void> {
    return this.books.remove(id);
  }
}
