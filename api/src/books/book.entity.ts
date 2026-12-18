import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Maps the books table, which is created in db/migrations. */
@Entity('books')
export class BookEntity {
  @PrimaryGeneratedColumn('identity')
  id: number;

  @Column('text')
  title: string;

  @Column('text')
  author: string;

  @Column('integer')
  pages: number;

  @Column('date', { name: 'published_date' })
  publishedDate: string;
}
