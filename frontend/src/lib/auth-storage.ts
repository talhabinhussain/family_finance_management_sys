const KEY = "famledger.session"

export type StoredSession = {
  access_token: string
  expires_at: number
}

let memory: StoredSession | null | undefined = undefined
const listeners = new Set<() => void>()
let storageListenerAttached = false

function isBrowser(): boolean {
  return typeof window !== "undefined"
}

function removeFromStorage(): void {
  if (!isBrowser()) return
  try {
    window.localStorage.removeItem(KEY)
  } catch {
    // Ignore storage errors in private mode or restricted contexts.
  }
}

function notify(): void {
  for (const listener of listeners) {
    listener()
  }
}

function handleStorageEvent(event: StorageEvent): void {
  if (event.key !== KEY && event.key !== null) return
  memory = undefined
  notify()
}

function parseStored(raw: string | null): StoredSession | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Partial<StoredSession> | null
    if (
      parsed &&
      typeof parsed.access_token === "string" &&
      parsed.access_token.length > 0 &&
      typeof parsed.expires_at === "number" &&
      Number.isFinite(parsed.expires_at)
    ) {
      return {
        access_token: parsed.access_token,
        expires_at: parsed.expires_at,
      }
    }
  } catch {
    // Ignore malformed JSON in storage.
  }
  return null
}

/**
 * Reads the persisted session once into memory and drops expired entries.
 */
export function readSession(): StoredSession | null {
  if (!isBrowser()) return null

  if (memory === undefined) {
    let raw: string | null = null
    try {
      raw = window.localStorage.getItem(KEY)
    } catch {
      raw = null
    }
    memory = parseStored(raw)
    if (raw !== null && memory === null) {
      removeFromStorage()
    }
  }

  if (memory && memory.expires_at <= Date.now()) {
    memory = null
    removeFromStorage()
  }

  return memory
}

/**
 * Persists a newly issued access token and its expiry timestamp.
 */
export function writeSession(token: string, expiresInSeconds: number): void {
  const next: StoredSession = {
    access_token: token,
    expires_at: Date.now() + expiresInSeconds * 1000,
  }
  memory = next
  if (isBrowser()) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      // Keep the in-memory copy even if localStorage is unavailable.
    }
  }
  notify()
}

/**
 * Clears both the in-memory and persisted session and notifies subscribers.
 */
export function clearSession(): void {
  memory = null
  removeFromStorage()
  notify()
}

/**
 * Returns the active access token if present and unexpired.
 */
export function getToken(): string | null {
  return readSession()?.access_token ?? null
}

/**
 * Subscribes to same-tab session writes/clears and cross-tab storage updates.
 */
export function subscribeSession(cb: () => void): () => void {
  listeners.add(cb)
  if (isBrowser() && !storageListenerAttached) {
    window.addEventListener("storage", handleStorageEvent)
    storageListenerAttached = true
  }

  return () => {
    listeners.delete(cb)
    if (isBrowser() && storageListenerAttached && listeners.size === 0) {
      window.removeEventListener("storage", handleStorageEvent)
      storageListenerAttached = false
    }
  }
}
