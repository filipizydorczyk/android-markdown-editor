import { Directory, File, Paths } from 'expo-file-system';

import { resolveFile } from '../../modules/vault-tree';
import { findParentPath, getDirectoryTrail, type Directory as NotesDirectory } from '../model/notes';

type PickedImage = { uri: string; name: string; mimeType?: string };

function resolveImageDirectory(path: string, noteFolders: string[]): string[] {
  const rooted = path === '~' || path.startsWith('~/');
  if (!path || path.startsWith('/') || path.startsWith('\\') || /^[a-z]+:/i.test(path) || path.includes('\\') || (path.startsWith('~') && !rooted)) {
    throw new Error('Enter a relative path such as ~/images or ../images.');
  }
  const folders = rooted ? [] : [...noteFolders];
  for (const part of (rooted ? path.slice(1) : path).split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') {
      if (!folders.length) throw new Error('The photos path is outside the notes root.');
      folders.pop();
    } else {
      folders.push(part);
    }
  }
  return folders;
}

function relativeImageLink(noteFolders: string[], imageFolders: string[], name: string): string {
  let common = 0;
  while (common < noteFolders.length && common < imageFolders.length && noteFolders[common] === imageFolders[common]) {
    common += 1;
  }
  const link = [
    ...noteFolders.slice(common).map(() => '..'),
    ...imageFolders.slice(common).map(encodeURIComponent),
    encodeURIComponent(name),
  ].join('/');
  return link.startsWith('../') ? link : `./${link}`;
}

export function getNoteFolders(root: NotesDirectory, noteId: string): string[] {
  const parentIds = findParentPath(root.children, noteId);
  if (!parentIds) throw new Error('The note folder is unavailable.');
  const trail = getDirectoryTrail(root.children, parentIds);
  if (trail.length !== parentIds.length) throw new Error('The note folder is unavailable.');
  return trail.map((folder) => folder.name);
}

function findImageDirectory(root: NotesDirectory, folders: string[]): Directory {
  let directory = new Directory(root.id);
  for (const name of folders) {
    const found = directory.list().find((entry) => entry.name === name);
    if (found && !(found instanceof Directory)) throw new Error(`"${name}" is not a folder.`);
    directory = found ?? directory.createDirectory(name);
  }
  return directory;
}

export function resolveNoteImage(rootId: string, noteFolders: string[], url: string): Promise<string> {
  const parts = url.split('/').map(decodeURIComponent);
  const name = parts.pop();
  if (!name || name.includes('/') || name.includes('\\')) throw new Error('Invalid image name.');
  const folders = resolveImageDirectory(parts.join('/') || '.', noteFolders);
  return resolveFile(rootId, [...folders, name]);
}

async function copyImage(image: PickedImage, directory: Directory): Promise<File> {
  const name = image.name.replace(/[\\/\x00-\x1f]/g, '_') || 'image';
  const existing = new Set(directory.list().map((entry) => entry.name));
  const dot = name.lastIndexOf('.');
  const base = dot > 0 ? name.slice(0, dot) : name;
  const extension = dot > 0 ? name.slice(dot) : '';
  let uniqueName = name;
  for (let suffix = 1; existing.has(uniqueName); suffix += 1) {
    uniqueName = `${base}-${suffix}${extension}`;
  }
  const destination = directory.createFile(uniqueName, image.mimeType ?? 'application/octet-stream');
  try {
    await destination.write(await new File(image.uri).bytes());
    return destination;
  } catch (error) {
    try {
      destination.delete();
    } catch (cleanupError) {
      throw new Error(`Could not copy image: ${String(error)}. Could not remove incomplete copy: ${String(cleanupError)}`);
    }
    throw error;
  }
}

export async function savePickedImage(
  image: PickedImage,
  path: string,
  root: NotesDirectory | null,
  noteId: string,
): Promise<{ link: string; warning?: string }> {
  let warning: string | undefined;
  if (path) {
    try {
      if (!root) throw new Error('The notes root is unavailable.');
      const noteFolders = getNoteFolders(root, noteId);
      const imageFolders = resolveImageDirectory(path, noteFolders);
      const directory = findImageDirectory(root, imageFolders);
      const saved = await copyImage(image, directory);
      return { link: relativeImageLink(noteFolders, imageFolders, saved.name) };
    } catch (error) {
      warning = `Could not use the photos path: ${error instanceof Error ? error.message : String(error)}. An absolute link was inserted instead.`;
    }
  }
  const folder = new Directory(Paths.document, 'note-images');
  folder.create({ idempotent: true, intermediates: true });
  const saved = await copyImage(image, folder);
  return { link: saved.uri, warning };
}
