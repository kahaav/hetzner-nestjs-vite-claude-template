import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

/** Path parameters of the routes for one book. */
export class BookParamsDto {
  @Type(() => Number) // path parameters are strings
  @IsInt()
  @Min(1)
  @Max(2147483647) // the largest value of a Postgres integer
  id: number;
}
