# Model conventions

A model describes application data: its shape, valid values, defaults, and
domain rules. Models are shared by stores, services, screens, and components.
They do not own reactive state or perform external operations.

## What belongs here

- Shared data types and interfaces, such as notes, directories, trash entries,
  search results, settings, and link metadata.
- Related value types, such as theme choices, note modes, and content states.
- Domain defaults and labels, such as `DEFAULT_SETTINGS` and `themeLabels`.
- Only pure functions directly tied to a model:
  - Type guards and validation: `isTrashNote`, `isThemeMode`, `validateName`.
  - Filtering and searching: `unexpired`, `searchEntries`, `findEntry`.
  - Tree traversal and immutable transformations: `getAllNotes`,
    `addEntryToDirectory`, `removeEntryFromTree`, `updateNoteInTree`.
  - Model-specific sorting and formatting when they express a shared rule.

## Functions and organization

- Keep helpers small, focused, and independent of UI and store state.
- Model functions must be pure and directly tied to the model's data or rules.
  Take required data as arguments, return a result, and do not mutate inputs or
  perform side effects. Pass changing context explicitly, such as `now` for
  expiry checks; pass locale or timezone when deterministic formatting matters.
- Keep related types and helpers together in the existing model file. Create
  a new file only for a distinct data domain, not for each type or function.
- Do not add helpers that only wrap an obvious short expression.
- Use plain data and functions; do not introduce classes or model instances
  unless the requested behavior requires them.

## What stays elsewhere

- Filesystem, cache, database, network, and native-module operations belong in
  `src/services/`. Existing filesystem scanning in `notes.ts` is not a pattern
  for new model functions.
- Reactive state, loading flags, write queues, and state-changing actions belong
  in `src/stores/`.
- Rendering, navigation, component props, and component-only interaction state
  stay with screens, components, or navigation.
- General reusable pure helpers that are not tied to an application model
  belong in `src/utils/`.
- New model helpers must not depend on stores, components, or external effects.
