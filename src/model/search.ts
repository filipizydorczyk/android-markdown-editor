import { type Directory, type Entry, isDirectory } from "./notes";

export type SearchResult = {
  id: string;
  type: "directory" | "note";
  name: string;
};

export type FullSearchResult = SearchResult & {
  description: string;
};

export function searchEntries(root: Directory | null, query: string): SearchResult[] {
  const search = query.trim().toLowerCase();
  if (!root || !search) return [];

  const directories: SearchResult[] = [];
  const notes: SearchResult[] = [];
  const visit = (entries: Entry[]) => {
    for (const entry of entries) {
      if (isDirectory(entry)) {
        if (entry.name.toLowerCase().includes(search)) {
          directories.push({ id: entry.id, type: "directory", name: entry.name });
        }
        visit(entry.children);
      } else if (entry.title.toLowerCase().includes(search)) {
        notes.push({ id: entry.id, type: "note", name: entry.title });
      }
    }
  };
  visit(root.children);
  return [...directories, ...notes];
}
