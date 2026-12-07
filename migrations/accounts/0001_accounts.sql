-- Ara accounts: only what signing in needs. No devices, places, addresses or activity are kept.

-- An account: a name and a picture link to show in the account menu.
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  picture TEXT,
  created INTEGER NOT NULL
);

-- A Google, GitHub or other account that signs in to it. email_hash is a keyed hash of the provider's verified email,
-- used only to recognise the same person signing in another way; it can't be read back.
CREATE TABLE identities (
  provider TEXT NOT NULL,
  subject TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  email_hash TEXT,
  created INTEGER NOT NULL,
  PRIMARY KEY (provider, subject)
);
CREATE INDEX identities_user ON identities(user_id);
CREATE INDEX identities_email ON identities(email_hash);

-- A passkey: its ID and the public half of its key (the private half never leaves the person's device).
CREATE TABLE passkeys (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  public_key TEXT NOT NULL,
  alg INTEGER NOT NULL,
  counter INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL
);
CREATE INDEX passkeys_user ON passkeys(user_id);

-- One-time recovery codes, kept as keyed hashes.
CREATE TABLE recovery_codes (
  hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX recovery_user ON recovery_codes(user_id);

-- Signed-in browsers: a hash of the random key in the cookie, when it started and when it ends.
CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);
