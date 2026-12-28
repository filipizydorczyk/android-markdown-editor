# Utility conventions

- Use a single-word filename describing the general scope of the data being
  processed, such as `markdown.ts` or `theme.ts`.
- Match a function to an existing utility file before creating a new one.
  Create a file only when no existing scope fits.
- Keep utilities pure and concise. Filesystem, storage, and other side effects
  belong in services; shared models and their pure helpers belong in `src/model/`.
- Avoid helpers that only wrap an obvious one- or two-line expression, even
  when that expression is used in a few places.
