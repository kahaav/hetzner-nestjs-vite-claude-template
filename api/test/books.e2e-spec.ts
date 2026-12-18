import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '@/app.module.js';
import type { Book, BookInput } from '@/shared/book.schema.js';

// Needs the development database, with migrations applied.
describe('Books (e2e)', () => {
  let app: INestApplication<App>;
  const input: BookInput = {
    title: 'Dune',
    author: 'Frank Herbert',
    pages: 412,
    publishedDate: '1965-08-01',
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterAll(() => app.close());

  it('creates, updates, lists and deletes a book', async () => {
    const http = request(app.getHttpServer());

    const created = await http.post('/books').send(input).expect(201);
    const { id } = created.body as Book;
    expect(created.body).toEqual({ id, ...input });

    const updated = { id, ...input, pages: 500 };
    await http.put(`/books/${id}`).send(updated).expect(200, updated);

    const list = await http.get('/books').expect(200);
    expect(list.body).toContainEqual(updated);

    await http.delete(`/books/${id}`).expect(204);
    await http.delete(`/books/${id}`).expect(404);
    await http.put(`/books/${id}`).send(input).expect(404);
  });

  it('rejects invalid input', async () => {
    const http = request(app.getHttpServer());
    await http
      .post('/books')
      .send({ ...input, pages: 0 })
      .expect(400);
    await http.put('/books/abc').send(input).expect(400);
  });
});
