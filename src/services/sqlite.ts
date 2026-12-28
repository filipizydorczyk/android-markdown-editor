import { cancelSearchIndex } from '../../modules/vault-tree';

export function clearDatabase(): Promise<void> {
  return cancelSearchIndex(true);
}
