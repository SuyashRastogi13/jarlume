-- Signing in with Google. google_id is Google's own number for the person, which never changes.
-- Someone who only ever used Google has no password of their own: password_hash then holds
-- the hash of a random text nobody knows.
ALTER TABLE users ADD COLUMN google_id VARCHAR(255) UNIQUE;
ALTER TABLE users ADD COLUMN has_password BOOLEAN NOT NULL DEFAULT TRUE;
