export type TrashNote = {
  filename: string;
  url: string;
  content: string;
  expiry: number;
  /** Captured before deletion because SAF document ids may be opaque. */
  parentUrl?: string;
};

export function isTrashNote(value: unknown): value is TrashNote {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  return typeof item.filename === 'string'
    && typeof item.url === 'string'
    && typeof item.content === 'string'
    && typeof item.expiry === 'number'
    && Number.isFinite(item.expiry)
    && (item.parentUrl === undefined || typeof item.parentUrl === 'string');
}

export function unexpired(items: TrashNote[], now: number): TrashNote[] {
  return items.filter((item) => item.expiry > now);
}
