import { requireOptionalNativeModule } from 'expo-modules-core';

type SafRenameModuleType = {
  renameDocument(uri: string, newName: string): Promise<string>;
  moveDocument(uri: string, sourceParentUri: string, targetParentUri: string): Promise<string>;
};

/** Null on platforms without the native module (iOS). */
export const SafRename = requireOptionalNativeModule<SafRenameModuleType>('SafRename');
