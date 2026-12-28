# Service conventions

Services own operations that interact with storage, files, native modules, or
the network. They return data or complete an operation; stores own reactive
state and loading flags, and components own rendering and user notifications.

## Existing responsibilities

- [cache.ts](cache.ts): note-tree cache validation, serialization, reads, and
  ordered writes and clears.
- [filesystem.ts](filesystem.ts): rename and move operations, storage URI
  identity, and compatibility with legacy parent-folder information.
- [images.ts](images.ts): image-path resolution, copying images, destination
  folders, unique filenames, and the app-private fallback.
- [html.ts](html.ts): fetching and parsing link metadata with cancellation,
  response validation, and bounded reads.
- [sqlite.ts](sqlite.ts): clearing the search database through the existing
  native indexing flow.

## Placement and structure

- Extend the service that already owns an operation before creating a new file.
  Name service files by their general responsibility, not a single action.
- Use small, focused exported functions. Keep implementation helpers, storage
  keys, native details, and write queues private to the service.
- Pure helpers used only by a service can stay private in that service.
  Shared domain types and pure domain helpers belong in `src/model/`; general
  reusable pure helpers belong in `src/utils/`.
- Do not import stores or components, maintain reactive UI state, render UI,
  or show dialogs and notifications from services.
- Use existing native-module adapters rather than creating a competing storage
  or search-index path.

## Reliability

- Validate external data, cache formats, paths, and native capabilities before
  using them. Do not treat Android `content://` URIs as ordinary file paths.
- Preserve write ordering and freshness guards. A failed queued operation must
  not prevent later operations from running.
- Reject failed required operations. Optional cache failures may be logged and
  treated as cache misses; explicit fallbacks must retain their warning.
- Do not overwrite existing images or allow configured image paths to escape
  the notes root. Clean up incomplete copies and report cleanup failures.
- Preserve cancellation, response-size limits, and stream cleanup for network
  operations. The caller controls whether optional fetching is enabled.
