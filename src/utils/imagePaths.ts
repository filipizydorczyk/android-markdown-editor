export function resolveImageDirectory(path: string, noteFolders: string[]): string[] {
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

export function relativeImageLink(noteFolders: string[], imageFolders: string[], name: string): string {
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

export function insertMarkdownImage(markdown: string, selection: { start: number; end: number }, link: string) {
  const start = Math.max(0, Math.min(selection.start, markdown.length));
  const end = Math.max(start, Math.min(selection.end, markdown.length));
  const safeLink = link.replace(/[()\s<>\\]/g, (character) => {
    if (character === '(') return '%28';
    if (character === ')') return '%29';
    return encodeURIComponent(character);
  });
  const imageLine = `\n![](${safeLink})\n`;
  const cursor = start + imageLine.length;
  return {
    markdown: markdown.slice(0, start) + imageLine + markdown.slice(end),
    selection: { start: cursor, end: cursor },
  };
}
