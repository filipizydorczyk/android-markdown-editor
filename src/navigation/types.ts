export type RootStackParamList = {
  /** Ids of the folders currently open, from the root down. Empty or missing means the root. */
  Home: { path?: string[] } | undefined;
  Note: { noteId: string };
  SearchResults: { query: string };
  Settings: undefined;
  Trash: undefined;
};
