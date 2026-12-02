/**
 * The object-storage seam for user avatars. Uploads never pass through the
 * API: the client PUTs straight to the URL this hands back.
 */
export interface AvatarStorage {
  /** A short-lived PUT URL bound to this exact key, content type and byte length. */
  presignUpload(
    key: string,
    contentType: string,
    sizeBytes: number,
  ): Promise<string>;
  /** Best effort by contract: an orphaned object is harmless, a failed profile save is not. */
  delete(key: string): Promise<void>;
}

export const AVATAR_STORAGE_TOKEN = Symbol('AvatarStorage');
