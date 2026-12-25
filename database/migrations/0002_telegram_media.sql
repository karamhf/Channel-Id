CREATE TABLE IF NOT EXISTS telegram_media (
 id TEXT PRIMARY KEY,
 owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 telegram_file_id TEXT NOT NULL,
 telegram_file_unique_id TEXT NOT NULL,
 media_type TEXT NOT NULL CHECK(media_type IN ('photo','audio','video','document','voice','animation')),
 file_name TEXT, mime_type TEXT, size_bytes INTEGER NOT NULL DEFAULT 0,
 duration_seconds INTEGER, title TEXT, caption TEXT,
 created_at TEXT NOT NULL DEFAULT (datetime('now')),
 UNIQUE(owner_user_id,telegram_file_unique_id)
);
CREATE INDEX IF NOT EXISTS idx_telegram_media_owner_created ON telegram_media(owner_user_id,created_at DESC);
