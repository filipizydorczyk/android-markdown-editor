# Component conventions

Components in this directory are reusable UI building blocks. They render data
provided through props and report user interactions through callback props.
Screens connect these components to application state and store actions.

## Props and state

- Never reference stores directly: no store imports, hooks, subscriptions,
  `getState()`, or `setState()`, including through helper hooks.
- Receive all application data, settings, loading flags, errors, and action
  callbacks through typed props. Pass them onward to child components as needed.
- Import shared data types from `src/model/`, not from stores or screens.
- Report interactions through callbacks such as `onPress`, `onChange`,
  `onSubmit`, and `onDismiss`. The screen decides which store action to call.
- Local state is appropriate only for UI interaction, such as focus, animation,
  or a temporary input draft. Do not maintain a second copy of shared state.
- UI context hooks such as Paper's `useTheme` are allowed; application data must
  still come through props.
- Do not hide business workflows or store access inside component helpers.
  Keep components independent of where their data is stored.

## UI and structure

- Keep components small, focused, and reusable. Prefer composing existing
  components over duplicating UI.
- Use React Native Paper controls, theme colors, and typography. Respect mobile
  touch targets, accessibility, keyboard behavior, and supported platforms.
- Follow the project `component-structure` and `mobile-ui` skills.
- Third-party rendering and feature libraries belong in atomic wrapper
  components. Wrappers accept plain application data through props and keep
  library-specific configuration inside; they must not access stores.
