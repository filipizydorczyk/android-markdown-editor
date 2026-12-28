---
name: mobile-ui
description: Build or change UI and navigation in this Expo React Native app using React Native Paper. Read when adding screens, controls, themes, dialogs, or navigation.
---

# Mobile UI and navigation

Read [AGENTS.md](../../../AGENTS.md) and [package.json](../../../package.json)
before making changes. Check the installed Expo SDK's versioned docs and the
relevant library docs rather than assuming APIs from memory.

## React Native Paper is the UI standard

- Import UI components from `react-native-paper`, including `Text`, `Button`,
  `TextInput`, `Card`, `Appbar`, and `Dialog`. Reuse an appropriate Paper
  component before building a custom control or adding another UI library.
- Use `@react-native-vector-icons/material-design-icons` exclusively for icons.
  The root Paper provider configures this renderer for all Paper icon names and
  built-in controls. Custom icons should use its named `MaterialDesignIcons`
  export from the default dynamic entry point, not `/static`, for Expo Go support.
- Keep one root `PaperProvider`, inside `SafeAreaProvider`. The starter in
  [App.tsx](../../../App.tsx) uses `MD3LightTheme`.
- Use Paper theme colors and typography; use `useTheme` within the provider
  for theme-aware components. Keep system bars consistent with the active theme.
- Use React Native primitives for layout and efficient lists. Respect safe
  areas, keyboard behavior, accessibility labels, and mobile touch targets.
- Use Paper's `Portal` for overlays such as dialogs when appropriate.

## Project structure and navigation

- Follow the `src/` layout in AGENTS.md: screens in `src/screens/`, navigators
  and route types in `src/navigation/`, reusable UI in `src/components/`, and
  shared app models and pure domain helpers in `src/model/`. Storage and
  filesystem effects belong in `src/services/`; pure helpers belong in `src/utils/`.
- Navigation is React Navigation native stack. Add screens to the param list in
  [types.ts](../../../src/navigation/types.ts) and register them in
  [RootNavigator.tsx](../../../src/navigation/RootNavigator.tsx). Do not add a
  second `NavigationContainer`.
- Do not import third-party UI or rendering libraries (such as `react-native-enriched-markdown`) directly in screens or navigators. Use the wrapper components in `src/components/` (for example `MarkdownPreview` for markdown); see [AGENTS.md](../../../AGENTS.md).
- Do not add navigators, screens, or dependencies speculatively. Install only
  what the requested feature needs, using `npx expo install`.

## Validation and references

Run `npx expo lint` and `npx tsc --noEmit` after changes. For UI changes, check
the relevant target platforms when a device or simulator is available.

- [Paper setup](https://oss.callstack.com/react-native-paper/docs/guides/getting-started)
- [Paper theming](https://oss.callstack.com/react-native-paper/docs/guides/theming)
- [React Navigation setup](https://reactnavigation.org/docs/getting-started/)
- [React Navigation native stack](https://reactnavigation.org/docs/native-stack-navigator/)
- [Expo documentation index](https://docs.expo.dev/llms.txt)
