# Markdown Editor

A mobile app for browsing, previewing, and editing Markdown notes in a
user-selected folder. It includes full-text search, trash and restore, image
insertion in Raw mode, and optional link previews.

## Requirements
- Node.js >= 22.13
- Android Studio with SDK, platform-tools and an emulator (AVD `Pixel_35`)
- Env vars: `ANDROID_HOME` (`%LOCALAPPDATA%\Android\Sdk`), `JAVA_HOME` (Android Studio `jbr`), and `platform-tools` + `emulator` on `PATH`

## Run
```
npm ci
emulator -avd Pixel_35      # wait until it has booted
npm run android
```

Use a development build for Android storage support. Expo Go does not include
the app's custom native modules for background directory scanning and Storage
Access Framework rename/move operations. Rebuild the app after native changes.
For JavaScript-only changes after installing the development build, start Metro
with `npm start`.

## Build an Android APK

After changing native configuration, run:

```powershell
npx expo prebuild --platform android --no-install
```

Then run `.\gradlew.bat assembleRelease` from the `android` directory. The
standalone APK is written to
`android\app\build\outputs\apk\release\app-release.apk`.

The generated release configuration uses the debug signing key. This APK is
for local installation, not production distribution; use a private release key
for publishing.

## UI and navigation

- **React Native Paper** is the UI component library for this project. The app
  root provides color-only Material Design 3 themes and safe-area context.
  In **Settings > App theme**, choose **System** (the default, following device
  appearance), **Light** (warm off-white, charcoal, muted teal), or **Dark**
  (deep charcoal, soft light text, muted teal). The choice is saved across
  restarts. Typography, spacing, and controls do not change between themes.
  Navigation, markdown, native dialogs, and status-bar icons follow the active
  colors. Resetting settings restores System mode.
- Navigation uses the React Navigation native stack. The app includes Home,
  Note, Search Results, Settings, and Trash screens.

## Screenshots

Captured on the Android emulator with the Dark app theme selected.

<table>
  <tr>
    <td align="center"><strong>Home</strong><br><img src="screenshots/home.png" width="220" alt="Home screen in dark theme"></td>
    <td align="center"><strong>Command palette</strong><br><img src="screenshots/command-palette.png" width="220" alt="Command palette in dark theme"></td>
  </tr>
  <tr>
    <td align="center"><strong>Note preview</strong><br><img src="screenshots/note-preview.png" width="220" alt="Note preview in dark theme"></td>
    <td align="center"><strong>Note editor</strong><br><img src="screenshots/note-edit.png" width="220" alt="Rich note editor in dark theme"></td>
  </tr>
  <tr>
    <td align="center"><strong>Raw editor</strong><br><img src="screenshots/note-raw.png" width="220" alt="Raw Markdown editor in dark theme"></td>
    <td align="center"><strong>Search results</strong><br><img src="screenshots/search-results.png" width="220" alt="Search results in dark theme"></td>
  </tr>
  <tr>
    <td align="center"><strong>Settings</strong><br><img src="screenshots/settings.png" width="220" alt="Settings screen with Dark theme selected"></td>
    <td align="center"><strong>Trash</strong><br><img src="screenshots/trash.png" width="220" alt="Trash screen in dark theme"></td>
  </tr>
</table>

## Command palette

Pull down on the notes list to open the command palette. It lists Create new
directory, Create new note, Open settings, Open trash, and Refresh; type to filter commands.
Creating an entry uses the current folder. Pull farther down to refresh directly.
Commands emit a single command key through pull-to-search to the home screen.
Typing also searches directory and note names throughout the notes tree,
case-insensitively. Matching directories appear before notes below the command
divider. An empty query shows no search results. The home screen passes the
search store's query, setter, and live results through pull-to-search to the
palette; results stay in sync when the notes tree changes.
Selecting a result closes the palette and opens the note or directory using its
entry ID. Directories open at their full path, even when searching from another
folder.

When choosing a move destination, use **New folder** to create a folder in the
current location. It appears in the destination list without closing the dialog.

With text entered, **Full search** opens a results screen immediately and searches
note titles and contents using SQLite FTS5. All entered words must match; this is
word-based search, not substring search. Results are ordered by relevance.
Each result shows a content excerpt of up to 24 tokens around matching words,
including surrounding context. Title-only matches show a content preview.

The browser stores a metadata-only tree cache in AsyncStorage. On reopening the
same directory, it shows the cached tree while refreshing the filesystem in the
background on Android. The root appears first, followed by folders level by level;
cached entries remain available while they refresh. Name search and recent notes
may be incomplete during scanning. Refresh progress appears in the home bar and
its status is in the Settings footer. A failed refresh displays a notification
with a retry action. Opening a note reads its current contents from the file.
Only a complete refresh replaces the saved tree cache or reconciles missing
search-index entries.

On Android, a WorkManager job scans and indexes note contents independently of
the file browser. Its queue and completed entries survive app restarts, so
interrupted indexing can continue without starting over. Android controls when
background work runs; force-stopping the app stops it until the app is opened
again. Search results may be incomplete until indexing and the browser tree
refresh finish; indexed content also supplies note previews. Settings shows the
database size, indexed file count, and indexing status. Resetting settings clears
the search index without deleting note files; selecting a new home directory
builds a new index. Full-text search is available on Android. Web FTS is not
configured.

## Note and filesystem helpers

Stores use block-bodied Zustand initializers: private helpers and write queues
stay inside the `create` callback, and the returned object contains state and
public actions. Function definitions do not live outside the initializer.
Shared data types and their pure domain helpers belong in `src/model/`, rather
than stores or services. This includes notes, trash, search results, settings
defaults and theme choices, and link metadata. Note modes and content-loading
state types are also defined in the notes model.

[src/model/notes.ts](src/model/notes.ts) contains note models, tree operations,
sorting, formatting, name validation, and breadth-first tree scanning.
[src/services/cache.ts](src/services/cache.ts) owns note-tree cache validation,
serialization, storage, and ordered writes.
[src/services/filesystem.ts](src/services/filesystem.ts) contains filesystem
rename/move operations and storage URI helpers.
[src/services/images.ts](src/services/images.ts) owns image storage and its
image-path helpers.
[src/utils/markdown.ts](src/utils/markdown.ts) contains Markdown image detection
and insertion. Utility conventions are in
[src/utils/AGENTS.md](src/utils/AGENTS.md).

## Checks

```sh
npx expo lint
npx tsc --noEmit
node --test tests\cache.test.mjs
node --experimental-strip-types --test tests\theme.test.mjs
node --experimental-strip-types --test tests\html.test.mjs
```

## Contributing

Project-specific development guidance is in [AGENTS.md](AGENTS.md), the
[mobile UI skill](.github/skills/mobile-ui/SKILL.md), and [CLAUDE.md](CLAUDE.md).

## Deleting notes

Deleting notes requires confirmation. A copy of each saved note is stored locally
for seven days, including notes in deleted folders.
Other files in deleted folders are permanently deleted. Expired copies are removed
when trash loads or changes. If a filesystem deletion fails after the copy is saved,
the original remains and the copy stays in trash.

Open **Trash** using the icon next to Settings on Home. Tap a note to preview its
Markdown and restore it to its original folder. The restore button stays below
the scrollable preview. Missing or inaccessible folders and filename conflicts
are reported without removing the trash copy; restore does not overwrite files
or recreate folders. New trash entries include the original parent folder URI
for Android storage providers with opaque document IDs.

## Native appearance support

System appearance uses `userInterfaceStyle: "automatic"` and `expo-system-ui`.
Native configuration changes are not applied by Fast Refresh. After changing
native configuration, regenerate and rebuild the Android development app:

```sh
npx expo prebuild --platform android --no-install
npm run android
```

For iOS, create a new development build after changing the app configuration.

## Link previews

**Settings > Support pretty links** is off by default and is saved across
restarts. When enabled, standalone HTTPS links in note previews load page
metadata and appear as tappable cards. Links in running text, lists, and tables
remain ordinary links. Opening a note contacts linked websites automatically
when this setting is enabled, and preview images may be loaded from another
host. If a preview cannot be loaded, the card still opens the original link.
Web previews depend on the target site's CORS policy. Resetting settings turns
pretty links off.

## Editing notes with images

The rich editor does not support images and may remove them when editing. A
dismissible warning appears in Edit mode when the note contains possible
Markdown image syntax or an HTML image tag. This check is conservative and may
also warn about image-like text in code. Use Raw mode to edit without the rich
editor removing images.

In Raw mode, use the image button in the bottom toolbar to insert an image at
the cursor (or replace the current selection). The picker copies the image;
existing files are not overwritten. By default, the link is an absolute URI to
a copy in the app's documents directory. These app-private copies are removed
if the app is uninstalled and are not portable with the note.

On Android, relative image paths are resolved in the background, without making
navigation wait for the filesystem lookup.

Set **Settings > Photos relative path** and save it to store copies under the
notes root instead. `~/images` starts at the configured notes root, while
`../images` starts at the note's folder. Missing folders are created, and links
are relative to the note. Paths cannot escape the notes root. If the destination
cannot be resolved or written, the app inserts an absolute app-private link
and displays a warning. Copying an image happens immediately, even if edits
are later discarded. Moving a note does not update its image links.

Edit and Raw modes show a live word count. It counts whitespace-separated
Markdown tokens containing letters or numbers.

On Android and iOS, select text in a note preview and choose **Edit selection
in raw** to open Raw mode near the middle of the selection. The cursor position
is approximate because rendered text offsets do not exactly match Markdown.

