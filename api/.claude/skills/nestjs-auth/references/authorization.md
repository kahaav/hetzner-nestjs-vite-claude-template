# @nestjs/authorization recipes

Tutorial and reference: https://docs.nestjs.com/security/authorization.md. `@Policy()`, `@Can()`, `@Can.Anyone()` and `authorize()` ran in a copy of this project on Nest 12.7 with `@nestjs/authorization` 1.0.0; the snippets are shortened. What's marked "checked" was run by Nest's own skill on 0.1.4.

Contents: register, policies, `before()`, policies with services, route checks, record checks in services, 401 or 403, errors and events, testing, production.

## Register

```typescript
@Module({
  imports: [
    AuthenticationModule.forRootAsync({ ... }), // first: its guard sets the user that authorization reads
    AuthorizationModule.forRoot(),          // global module + global guard
    NotesModule,
  ],
})
export class AppModule {}
```

- Global guards run in the order modules are scanned. With `AuthenticationModule` second, the app refuses to start.
- **Deny by default** (checked): a handler with no `@Can()`, `@Can.Anyone()` or `@Public()` answers 403 to a signed-in user (401 to a guest), and the startup log lists every such handler: `AuthorizationGuard denies every call to AuthController.me, ...: they declare no check`. Read that line after adding the module: it's the list of routes you just closed.

## Policies

```typescript
import { Policy, type PolicyBefore } from '@nestjs/authorization';

@Policy()
export class NotePolicy implements PolicyBefore<UserEntity> {
  constructor(private readonly quotas: QuotaService) {} // a policy is a provider: it can inject services

  // Runs ahead of every ability of this policy, on routes and in services alike.
  before(user: UserEntity | null) {
    if (user?.role === 'admin') return true; // true allows, false denies, nothing lets the ability decide
  }

  // Route abilities: the guard has no record, and may have a guest (null).
  create(user: UserEntity | null) {
    return !!user;
  }

  // Record abilities: called from the service with the record.
  edit(user: UserEntity, note: NoteEntity) {
    return note.userId === user.id;
  }

  // Abilities may be async; guard, authorize() and can() await them.
  async createMore(user: UserEntity, current: number) {
    return current < (await this.quotas.maxNotesFor(user));
  }
}
```

- An ability's first parameter is the user; it returns `boolean` or `Promise<boolean>`, and only a literal `true` allows.
- Register the policy in its feature module's `providers` with the services it injects; `@Policy()` makes it injectable and the module finds it anywhere.
- Policies must be singletons: a request-scoped policy, or one depending on a request-scoped provider, throws at startup. Pass per-request facts as arguments.
- `before()` skips every ability of its policy, including rules that should bind admins too ("nobody refunds a shipped order"). For those, check the ability name `before()` receives, or keep them in a policy without a bypass.
- Checked: with `before()` above, an admin creates past the quota (`createMore` never runs) and edits other users' notes; a user over the quota gets 403.

## Route checks

```typescript
@Controller('notes')
export class NotesController {
  @Post()
  @Can(NotePolicy, 'create') // the guard calls create(user) before the handler
  create(@Body() note: NoteRequestDto) { ... }

  @Get()
  @Can.Anyone() // anyone authentication lets through; the service decides what each caller sees
  list() { ... }

  // viewNotesOf(user: UserEntity | null, userId: string) in the policy: the third argument supplies userId
  @Get('users/:userId/notes')
  @Can(NotePolicy, 'viewNotesOf', (context) => [context.switchToHttp().getRequest().params.userId])
  listFor(@Param('userId') userId: string) { ... }
}
```

- `@Can()` is type-checked: a misspelt ability, or one that needs a record, doesn't compile on a route.
- The argument function runs in the guard, before pipes: params are raw strings. Pass ids, not records (loading the record in the guard loads it twice and answers 403 before the handler can answer 404).
- `@Can()` on the class applies to every method; `@Can.Anyone()` or `@Public()` on a method lifts it there.

## Record checks in services

```typescript
@Injectable()
export class NotesService {
  constructor(
    private readonly notes: NotesRepository,
    private readonly authorization: AuthorizationService,
    private readonly context: AuthenticationContext,
  ) {}

  async edit(id: number, changes: NotePatchRequestDto): Promise<NoteResponseDto> {
    const user = this.context.requireUser();
    const note = await this.notes.findById(id);
    if (!note) throw new NotFoundException('Note not found'); // 404 first
    await this.authorization.authorize(NotePolicy, 'edit', user, note); // 403 when denied
    return toNote(await this.notes.update(id, changes));
  }

  async list() {
    const user = this.context.requireUser();
    const notes = await this.notes.findVisibleTo(user.id); // filter in the query, not by checking every row
    return Promise.all(notes.map(async (note) => ({ ...toNote(note), canEdit: await this.authorization.can(NotePolicy, 'edit', user, note) })));
  }
}
```

- `authorize()` throws on a denial; `can()` resolves to `true` or `false` and never throws. Checked: `can()` flags come out per row (`one:true`, `admin0:false`).
- Each `can()` flag runs the ability once per row, async work included: cache slow lookups (limits, plans) per request.
- Re-check state when you write: two requests can both pass `authorize()` on a `paid` order. Make the write conditional (`UPDATE ... WHERE status = 'paid'`).
- Where existence is sensitive (sequential ids, other users' records), answer 404 instead of 403: scope the query by owner, so someone else's record is simply not found.

## 401 or 403

| Caller | Status | From |
| --- | --- | --- |
| No or bad credentials on a route that needs a user | 401 (`WWW-Authenticate`) | authentication, before any policy |
| Guest on an optional route, policy denies `null` | 401 | authorization: signing in might change the answer |
| Signed-in user, policy denies | 403 | authorization |

## Errors and events

- `authorize()` throws `AuthorizationError` (`reason: 'unauthenticated' | 'forbidden'`, `status`, `policy`, `ability`). Leaving a handler, it becomes `UnauthorizedException`/`ForbiddenException`, so a global exception filter shapes it. Thrown in your own guard or middleware, it isn't mapped and becomes a 500: use `can()` there.
- The 403 body doesn't name the ability. To know which check refused whom, subscribe to `AuthorizationEvents.events$` (checked: `forbidden:NotePolicy.createMore`, `forbidden:NotePolicy.administer`; guests stopped by authentication emit nothing here). `can()` returning `false` isn't a denial and emits nothing.

```typescript
@Injectable()
export class DenialLog implements OnModuleInit {
  private readonly logger = new Logger(DenialLog.name);
  constructor(private readonly events: AuthorizationEvents) {}
  onModuleInit() {
    this.events.events$.subscribe((e) => this.logger.warn('Denied', { policy: e.policy, ability: e.ability, reason: e.reason, userId: (e.user as UserEntity | null)?.id }));
  }
}
```

## Testing

Integration tests only: don't construct a policy or a service in a test. For each rule send one allowed and one refused request, as two signed-in users, and assert 204 or 200 and 403. `createUser()` in `nestjs-testing`'s `references/testing.md` gives you the users; set a role with an SQL `UPDATE`. Never override a policy: the test would then prove nothing about access.

## Production

- Review every `@Can.Anyone()`: it opens the route to everyone authentication lets through, so its service must authorize.
- Don't cache responses by URL on routes that check records: `CacheInterceptor` answers before the handler, so it would serve one user's record to another without asking the policy.
- Put record checks in services, not controllers, so HTTP handlers and scheduled jobs share them.
