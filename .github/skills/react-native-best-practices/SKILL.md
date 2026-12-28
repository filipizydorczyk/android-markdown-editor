---
name: react-native-best-practices
description: Apply version-aware React Native and Expo practices when changing components, lists, gestures, rich text, or native integrations in this repository.
---

# React Native best practices for this app

Use this skill for React Native and Expo implementation or debugging. It is inspired by [Software Mansion's React Native skills](https://github.com/software-mansion-labs/skills/tree/main/skills/react-native-best-practices); consult their detailed guidance and the relevant official library docs when a task touches a specialized API.

## Check versions and project conventions first

- Read `package.json` before relying on an API. React Native, Expo, Gesture Handler, and rendering-library APIs change across versions.
- Check the matching Expo SDK documentation as required by `.github/skills/expo-overview/SKILL.md`.
- Follow `.github/skills/mobile-ui/SKILL.md` for Paper components, themes, accessibility, and mobile interaction. Reuse existing project patterns; do not introduce a competing UI kit or replace a library without a task-specific reason.
- Keep third-party rendering and interaction details in reusable components under `src/components/`. Screens should pass app-level data and callbacks rather than depend directly on library-specific APIs.

## Lists, state, and rendering

- Prefer the simplest existing list and state patterns that meet the requirement. Avoid adding virtualization libraries, memoization, or abstractions without a measured need.
- Keep expensive work out of frequently rendered list items and avoid subscribing a whole screen to unrelated store state.
- Preserve accessible labels, usable touch targets, safe-area behavior, and keyboard interaction when changing mobile UI.

## Gestures

- Check the installed `react-native-gesture-handler` major version before using its APIs. Version 2 builder patterns and version 3 hook patterns are not interchangeable.
- Preserve existing gesture and scroll behavior. Do not replace React Native controls or scroll containers wholesale based on generic Gesture Handler advice.
- If adding a Gesture Handler recognizer, verify its root setup, composition with scrolling, and UI-thread/JavaScript-thread callbacks against the installed version's documentation. Test on a target device when possible.
- Upstream reference: [Software Mansion Gesture Handler skill](https://github.com/software-mansion-labs/skills/tree/main/skills/react-native-best-practices/references/gestures).

## Rich text and Markdown

- The app stores Markdown. Preserve the source text; do not convert it to another format or assume a rich-text editor round-trips every Markdown feature.
- Follow `.github/skills/markdown-editor/SKILL.md` for this app's raw/rich editing boundary, image handling, and save behavior.
- Keep library-specific rendering behind components in `src/components/`. Use `MarkdownPreview` for previews and follow the existing editor component boundary.
- Check the installed renderer's documentation for the exact version before changing its props or callbacks.
- Upstream reference: [Software Mansion rich-text skill](https://github.com/software-mansion-labs/skills/tree/main/skills/react-native-best-practices/references/rich-text).
