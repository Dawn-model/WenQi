export function getOrCreateUserId() {
  const key = "rag.userId";
  const legacyKey = "rag.browserFingerprintHash";
  const existed = localStorage.getItem(key) || localStorage.getItem(legacyKey);
  if (existed) {
    localStorage.setItem(key, existed);
    localStorage.removeItem(legacyKey);
    return existed;
  }

  const created = crypto.randomUUID();
  localStorage.setItem(key, created);
  return created;
}
