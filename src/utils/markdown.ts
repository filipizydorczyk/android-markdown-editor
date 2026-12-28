export function containsPossibleImage(markdown: string): boolean {
  return /!\[|<img(?=[\s/>])/i.test(markdown);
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
