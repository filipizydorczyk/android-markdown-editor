---
name: expo-overview
description: Use for Expo SDK, Expo package, app configuration, native build, or SDK upgrade work in this repository.
---

# Expo development in this repository

This is a project-specific guide informed by the [official Expo skills](https://github.com/expo/skills) and [Expo documentation](https://docs.expo.dev/). Use the official docs as the source of truth for APIs; this file records this repository's constraints.

## Before making Expo changes

1. Read `package.json` and `app.json` to identify the installed Expo SDK and current configuration.
2. Read the matching versioned Expo docs at `https://docs.expo.dev/versions/v<major>.0.0/`. Do not assume APIs from `latest` or from a different SDK.
3. For file-system, document-picker, or native-module work, check the installed package's matching SDK docs and existing service helpers before changing code.

## Project architecture

- This app uses React Navigation, not Expo Router. Keep route types in `src/navigation/types.ts` and follow the existing navigator.
- React Native Paper is the UI standard. Follow `.github/skills/mobile-ui/SKILL.md` for UI and navigation changes.
- Keep third-party library integrations behind the existing `src/components/` wrappers; do not spread library-specific APIs into screens or navigation.
- Follow `AGENTS.md` for app structure, native project handling, and Expo command conventions. Do not introduce a second navigation root or restructure the existing app to match a starter template.

## Packages and native builds

- Install Expo-compatible packages with `npx expo install <package>`; use the package manager and commands documented by this repository.
- Before adding a native dependency, check whether Expo Go includes it. Native-module changes require a rebuilt development app; a JavaScript refresh is not sufficient.
- Configure generated native behavior through app config and config plugins. Follow `AGENTS.md` before touching native project files.

## SDK upgrades

Only upgrade the SDK when the task asks for it. Check the target SDK release notes and versioned docs, update compatible dependencies with the repository's Expo install workflow, then run the documented diagnostics and relevant app checks. Do not apply generic upgrade checklists that recommend unrelated package migrations or configuration changes.

## Upstream references

- [Expo skills](https://github.com/expo/skills)
- [Expo skills documentation](https://docs.expo.dev/skills/)
- [Expo SDK versioned documentation](https://docs.expo.dev/versions/)
- [Expo SDK upgrade guide](https://docs.expo.dev/workflow/upgrading-expo-sdk-walkthrough/)
