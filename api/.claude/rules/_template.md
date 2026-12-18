---
paths:
  - ".claude/rules/**/*.md"
---

## Rule Title Here

**Impact:** Medium

**Why:** Optional description of impact (e.g., "20-50% improvement").

**Tags:** tag1, tag2

**In this project:** When you copy this template, replace `paths` with the files the new rule is about, relative to `api/`. It is the only header field Claude Code reads; without it the rule always loads.

Brief explanation of the rule and why it matters. This should be clear and concise, explaining the performance implications.

**Incorrect (description of what's wrong):**

```typescript
// Bad code example here
const bad = example()
```

**Correct (description of what's right):**

```typescript
// Good code example here
const good = example()
```

Reference: [Link to documentation or resource](https://example.com)
