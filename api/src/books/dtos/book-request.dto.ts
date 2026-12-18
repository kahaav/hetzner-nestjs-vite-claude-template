import { Transform } from 'class-transformer';
import {
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Body for both creating and updating a book. */
export class BookRequestDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  title: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  author: string;

  @IsInt()
  @Min(1)
  @Max(2147483647) // the largest value of a Postgres integer
  pages: number;

  // IsISO8601 rejects days that don't exist, Matches rejects times.
  @IsISO8601({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'publishedDate must have the format YYYY-MM-DD',
  })
  publishedDate: string;
}
