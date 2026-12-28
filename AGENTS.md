This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## UI: React Native Paper

- **React Native Paper is the project's UI standard.** Use `react-native-paper` for text, buttons, inputs, cards, dialogs, app bars, and other controls instead of hand-rolled equivalents or another UI kit.
- Use **`@react-native-vector-icons/material-design-icons` for all icons**. `App.tsx` configures Paper's global icon renderer, so Paper icon names (including built-in controls) use this library. For custom icons, use its named `MaterialDesignIcons` export. Keep the default dynamic entry point (not `/static`) so fonts load in Expo Go without native configuration.
- Keep `PaperProvider` at the app root, inside `SafeAreaProvider`. The starter uses `MD3LightTheme`; keep screen backgrounds and system bars consistent with the active theme.
- Use Paper's theme colors and typography. React Native primitives remain appropriate for layout, lists, and platform-specific behavior.
- Read the project [mobile UI skill](.github/skills/mobile-ui/SKILL.md) before implementing UI or navigation. This project-specific guidance takes precedence over generic UI recommendations from installed skills.
- Read the project [component structure skill](.github/skills/component-structure/SKILL.md) when creating or modifying components or screens.
- Docs: https://oss.callstack.com/react-native-paper/docs/guides/getting-started

## Third-party libraries are wrapped, never imported directly

- Libraries that render or implement a feature (for example `react-native-enriched-markdown`) must **never be imported directly** in screens, navigators, or other app code. Only the wrapper component in `src/components/` may import them.
- Wrappers are atomic and library-agnostic: the consumer passes plain app data (e.g. `markdown: string`), and all library-specific props, styles, and callbacks are set inside the wrapper. This keeps a future library swap a change to one file.
- Current wrapper: `MarkdownPreview` (`src/components/MarkdownPreview.tsx`) — use it to render markdown. Do not import `react-native-enriched-markdown` anywhere else.
- To add a new capability from a library, create a wrapper in `src/components/` first, then use the wrapper.

## Project structure

```
App.tsx                # root: SafeAreaProvider > PaperProvider > RootNavigator
src/
  screens/             # one file per screen, e.g. HomeScreen.tsx, NoteScreen.tsx
  navigation/          # navigators (RootNavigator.tsx) and route types (types.ts)
  components/          # reusable UI, e.g. NoteCard.tsx, NoteCarousel.tsx
  model/               # shared app models and pure domain helpers
  services/            # storage and filesystem effects
  utils/               # pure helpers grouped by data scope; see utils/AGENTS.md
  stores/              # Zustand stores (settingsStore.ts)
```

Add new code to these folders; do not create `src/app/` or other top-level `src/` folders without a reason.

## Navigation

- Navigation uses **React Navigation** native stack (`@react-navigation/native`, `@react-navigation/native-stack`), with `NavigationContainer` inside `src/navigation/RootNavigator.tsx`. Expo Router is not used.
- Define the param list for every screen in `src/navigation/types.ts` (`RootStackParamList`) and type screen props with `NativeStackScreenProps<RootStackParamList, 'Name'>`.
- Screens are named exports in `src/screens/`. Register each one in `RootNavigator` and keep `headerShown: false`; render app bars with Paper's `Appbar.Header` in each screen.
- Do not add a second `NavigationContainer` or navigation root.
- Docs: https://reactnavigation.org/docs/getting-started/
- Native stack: https://reactnavigation.org/docs/native-stack-navigator/

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Mock markdown notes (Android)

- Sample notes are in `mock-notes/` (`*.md`). Push them to the emulator/device with `adb push mock-notes /sdcard/Documents/` (re-run after edits); they land in `/sdcard/Documents/mock-notes`.
- Android scoped storage: the app can't read that path directly. Use the Storage Access Framework directory picker (check the `expo-file-system` docs for the installed SDK version first) and read `.md` files from the returned URI.
- Emulator: `emulator -avd Pixel_35`, then `npm run android`. Requires Node >= 22.13, `ANDROID_HOME` and `JAVA_HOME` set.
