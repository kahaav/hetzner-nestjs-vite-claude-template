// The API contract for books, used by both the api and the web app.
import { z } from 'zod';

export const bookInputSchema = z.object({
  title: z.string().trim().min(1),
  author: z.string().trim().min(1),
  pages: z.int32().positive(),
  publishedDate: z.iso.date(), // YYYY-MM-DD
});

/** Body for both creating and updating a book. */
export type BookInput = z.infer<typeof bookInputSchema>;

export type Book = BookInput & { id: number };
