export function containsPossibleImage(markdown: string): boolean {
  return /!\[|<img(?=[\s/>])/i.test(markdown);
}
