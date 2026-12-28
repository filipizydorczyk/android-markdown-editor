---
name: markdown-editor
description: Use when changing Markdown loading, preview, editing, saving, images, or note-file behavior in this app.
---

# Markdown editor behavior

Treat a note's Markdown file as the canonical content. Preserve source text and surface failures; do not silently discard unsupported content or report a save as successful when the file write failed.

## Editing and saving

- The note screen separates the loaded content from the user's edits. Keep edits in memory until the user saves; preserve the dirty-state and unsaved-navigation confirmation behavior.
- Raw mode is the lossless editing path. The rich editor may remove Markdown it does not support, including images; keep the warning and the option to edit raw when changing editor behavior.
- Preserve the existing save/error flow: write through `useNotesStore.saveNote`, and keep the user informed if a read or write fails.
- When changing editor mode transitions, cursor placement, or selection actions, account for the fact that rendered Markdown offsets do not always match source Markdown offsets.

## Images

- Insert images through the existing image service and Markdown helpers rather than constructing paths independently.
- Respect the configured photos path: `~/...` is rooted at the notes directory; other relative paths are based on the note's folder. Do not permit a configured path to escape the notes root.
- Do not overwrite an existing image. A selected image is copied immediately, even if the user later discards the note edit.
- Keep links relative to the note when using a notes-root destination. If that destination cannot be resolved or written, preserve the existing absolute app-private fallback and show its warning.
- Moving a note does not rewrite its image links. Do not add link rewriting unless the task explicitly defines that behavior.

## Preview and external links

- Render notes through the `MarkdownPreview` component; keep library-specific Markdown rendering APIs inside `src/components/`.
- Preserve relative image resolution against both the configured notes root and the current note location.
- Pretty link cards are an opt-in setting. Do not cause preview rendering to fetch remote metadata when the setting is off.
- Keep external link failures visible to the user and retain the original link as the destination.

## Files, trash, and indexing

- Use the existing note store and filesystem services for note writes, moves, renames, deletes, and restores. Android Storage Access Framework (`content://`) URIs have provider-specific behavior; do not treat them as ordinary file paths.
- Deletion saves Markdown notes to trash before removing files. Preserve the original folder information and do not remove a trash copy when a restore fails.
- Keep the SQLite search index synchronized through its existing store/service flow when note content or location changes; do not add a competing index update path.
- Check `README.md` for current user-facing behavior and existing tests before changing these guarantees. Add focused regression coverage for behavior introduced or fixed.
