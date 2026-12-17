-- The inbox the owner's dashboard reads: one row per contact-form message.
CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  path TEXT NOT NULL DEFAULT '/contact/',
  payload TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL
);
