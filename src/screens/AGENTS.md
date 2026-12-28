# Screen conventions

Each navigable app view on Android is represented by a screen component in this
directory. Screens are route-level components that connect application state,
navigation, and reusable UI. Keep them compatible with the other supported
platforms as well.

## State and components

- Subscribe to stores directly in screens using selectors for the state and
  actions the screen needs.
- Pass state, loading flags, errors, and action callbacks to child components
  through props. Presentational components should not need to know which store
  owns their data.
- Read reactive state through subscriptions, not `getState()` during rendering.
  Do not duplicate store state in local state just to pass it to a component.
- Keep local state for screen-only interaction, such as selection, open dialogs,
  and unsaved drafts. Keep shared application state in stores.
- Call store actions for shared-state changes. Keep domain operations and
  storage workflows out of screen event handlers.
- Compose reusable components instead of putting all UI into the screen.
  Handle loading, empty, and error states, and keep action failures visible.

## Navigation and mobile UI

- Use one named-export screen per file, with a `Screen` suffix.
- Define route parameters in `src/navigation/types.ts` and register screens in
  `src/navigation/RootNavigator.tsx`. Type props with `NativeStackScreenProps`.
- Keep native headers hidden and use React Native Paper app bars and controls.
  Respect safe areas, keyboard behavior, accessibility, and theme colors.
- Follow the project `mobile-ui` and `component-structure` skills when changing
  screen code. Use existing wrappers for third-party rendering libraries.
