import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '@/app.module.js';
import type { BookRequestDto } from '@/books/dtos/book-request.dto.js';
import type { BookResponseDto } from '@/books/dtos/book-response.dto.js';

// Runs against the database in docker-compose.test.yml.
describe('Books (e2e)', () => {
  let app: INestApplication<App>;
  const input: BookRequestDto = {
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
    const { id } = created.body as BookResponseDto;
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
    const invalid = [
      { title: '  ' },
      { author: null },
      { pages: 0 },
      { pages: 1.5 },
      { pages: '412' },
      { pages: 2147483648 },
      { publishedDate: '2023-02-30' },
      { publishedDate: '1965-08-01T00:00:00Z' },
    ];
    for (const values of invalid) {
      await http
        .post('/books')
        .send({ ...input, ...values })
        .expect(400);
    }
    for (const id of ['abc', '0', '1.5', '2147483648']) {
      await http.put(`/books/${id}`).send(input).expect(400);
      await http.delete(`/books/${id}`).expect(400);
    }
  });

  it('trims text and drops unknown properties', async () => {
    const http = request(app.getHttpServer());
    const created = await http
      .post('/books')
      .send({ ...input, title: '  Dune ', extra: true })
      .expect(201);
    const { id } = created.body as BookResponseDto;
    expect(created.body).toEqual({ id, ...input });
    await http.delete(`/books/${id}`).expect(204);
  });
});
