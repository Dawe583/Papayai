/* Shared identity names for browser-local workspace data. */
export function accountStorageKey(key, userId) {
  const base = String(key);
  if (userId === null || userId === undefined || userId === "") return `${base}::guest`;
  return `${base}::user:${encodeURIComponent(String(userId))}`;
}

export function scopedStorage(storage, userId) {
  if (!storage) return null;
  return {
    getItem(key) { return storage.getItem(accountStorageKey(key, userId)); },
    setItem(key, value) { return storage.setItem(accountStorageKey(key, userId), value); },
    removeItem(key) { return storage.removeItem(accountStorageKey(key, userId)); },
  };
}
