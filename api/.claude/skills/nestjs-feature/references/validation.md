# Validation with DTO classes

Docs: https://docs.nestjs.com/application/validation.md (its Zod and Standard Schema parts don't apply here).

The global pipe is already registered in `src/app.module.ts`, as a provider so that the tests get it too:

```typescript
{ provide: APP_PIPE, useValue: new ValidationPipe({ whitelist: true, transform: true }) }
```

It checks every `@Body()`, `@Query()` and `@Param()` typed with a DTO class. Don't add another pipe or a schema library. With these options:

- **`whitelist`** drops properties the class doesn't have or that carry no decorator, without a word. That stops a body from setting `userId` or `role`, but a misspelt field is silently ignored too.
- **`transform`** turns the input into an instance of the class and applies `@Type()` and `@Transform()`.
- The controller must import the class with `import`, not `import type`, or nothing is validated.
- Files end in `.dto.ts`: the `@nestjs/swagger` plugin only documents those.

## Names and files

`src/<feature>/dtos/`, as in `src/books/dtos/`:

| File | Class | For |
| --- | --- | --- |
| `book-request.dto.ts` | `BookRequestDto` | The body for creating and replacing |
| `book-params.dto.ts` | `BookParamsDto` | Path parameters |
| `book-response.dto.ts` | `BookResponseDto` | What the route returns; no decorators needed |

Add `book-patch-request.dto.ts` or `book-list-query.dto.ts` when there is such a route. Entities never extend or implement a DTO. Every request and response DTO has a plain type in `web/src/dtos/` that must change with it.

## Path parameters and queries are strings

```typescript
// src/notes/dtos/note-list-query.dto.ts
import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export class NoteListQueryDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;

  /** The nextCursor of the previous page. */
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  after: number = 0;
}
```

- `@Type(() => Number)` converts. Write the property's type out (`limit: number = 20`), because the OpenAPI plugin and `transform` read it.
- `@Max(2147483647)` on ids: a larger number passes `@IsInt()` and then fails in PostgreSQL with a 500.
- Don't use `@Type(() => Boolean)`: any non-empty string, `"false"` included, becomes `true`. Use `@Transform(({ value }) => value === 'true' ? true : value === 'false' ? false : value)` with `@IsBoolean()`.

## Fields that may be left out

`@IsOptional()` skips every rule for `null` as well, so `{"title": null}` reaches the database. For "may be left out, but not null":

```typescript
// src/notes/dtos/note-patch-request.dto.ts
import { PartialType } from '@nestjs/swagger';
import { NoteRequestDto } from '@/notes/dtos/note-request.dto.js';

/** Any field may be left out, but not set to null. */
export class NotePatchRequestDto extends PartialType(NoteRequestDto, {
  skipNullProperties: false,
}) {}
```

Checked: `{}` passes, `{"title": null}` is a 400. Import `PartialType` from `@nestjs/swagger`, so the OpenAPI document follows. For a single field use `@ValidateIf((_, value) => value !== undefined)` in place of `@IsOptional()`.

Use `@IsOptional()` only where `null` is a valid value and the column is nullable.

## Nested objects and arrays

- `@ValidateNested()` and `@Type(() => AddressDto)` together; `@ValidateNested({ each: true })` with `@IsArray()` for arrays. Without `@Type()` any value passes.
- `@IsString({ each: true })` for an array of strings, and `@ArrayMaxSize()` on every array.
- A body that is itself an array: `@Body(new ParseArrayPipe({ items: BookRequestDto, whitelist: true }))`.

## Where a rule belongs

Types, lengths and formats go in the DTO. Anything that needs the database ("email taken", "over quota") goes in the service, with a constraint in the migration behind it. Trim text with `@Transform()` before `@IsNotEmpty()`, as `BookRequestDto` does.

Cover the rules through the route: a loop of invalid bodies that each expect a 400, as in `test/books.e2e-spec.ts`.
