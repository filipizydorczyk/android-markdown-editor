---
name: component-structure
description: Organize React and React Native components when creating or modifying component or screen code.
---

# Component structure

When creating or modifying a component or screen, prefer this order inside the
component:

1. **Constants:** values that do not depend on state or hooks, including values
   derived directly from props. Put constants shared between renders and
   instances outside the component when appropriate.
2. **State and subscriptions:** state hooks such as `useState` and
   `useReducer`, refs, context, store selectors, and other hooks needed to
   obtain state or component dependencies.
3. **Functions:** event handlers and other component-local functions.
4. **Other hooks and derived values:** `useMemo`, `useCallback`, `useEffect`,
   and similar hooks, plus values derived from state or those hooks.
5. **UI:** return the rendered UI. Follow the
   [mobile UI skill](../mobile-ui/SKILL.md) for controls, styling, navigation,
   accessibility, and layout.

This is a preferred organization, not a reason to break React or JavaScript
rules. Declare values and functions before they are needed during rendering,
including in hook dependency arrays. Move a hook or derived value earlier when
another declaration depends on it; keep related dependent declarations together.
Call hooks unconditionally at the top level and before any early return, and
keep their dependency arrays correct. `useMemo` and `useCallback` are not state:
use them only when warranted, not merely to satisfy the ordering.

Apply this structure to new code and relevant changes without broadly
reordering unrelated existing code or changing behavior.
