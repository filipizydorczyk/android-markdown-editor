# Store conventions

Stores own shared application state and the actions that update it. Components
subscribe to Zustand state through selectors so changes trigger UI updates.

## Reactive state

- Put every value that affects the UI in the returned store state. Update it
  with `set`; changing a private variable does not notify subscribers.
- Update objects and arrays immutably. Do not mutate values obtained from `get`.
- Async actions often need an `isLoading` flag so the UI can show progress and
  prevent duplicate actions. Reuse an existing loading flag or status when it
  already represents the operation instead of adding redundant state.
- Set loading state before starting work and clear it on success and failure.
  Preserve request guards so an older operation cannot overwrite newer state.
- Keep errors visible through store error state or rejection to the caller.
  Do not silently swallow failures.

## Functions and structure

- Keep actions as small, focused, and easy to read as possible. Each
  functionality should have one action containing its workflow.
- Do not define helper functions inside actions or other functions. Necessary
  private functions belong directly inside the store's `create` callback,
  alongside private queues and request tracking.
- Do not define functions outside the `create` callback. Return only reactive
  state and public actions; private implementation details are not state.
- Use as few utility helpers as possible. Inline obvious short expressions
  rather than creating wrappers or chains of helpers.
- Reuse model helpers for meaningful pure domain logic and services for
  filesystem, cache, and other effects. Do not duplicate complex shared logic
  merely to avoid an import.

Use this structure:

```ts
create<State>()((set, get) => {
  // Private functions, queues, and request tracking.

  return {
    // Reactive state and public actions.
  };
});
```
