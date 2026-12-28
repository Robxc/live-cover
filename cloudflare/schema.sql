-- Project Previewer: the public list of previews that their creators chose to share (Cloudflare D1).
-- One statement on each line, because the Cloudflare console does not accept line breaks inside one.
CREATE TABLE previews (id TEXT PRIMARY KEY, secret TEXT NOT NULL, title TEXT NOT NULL, kind TEXT NOT NULL, tagline TEXT NOT NULL, url TEXT NOT NULL, cover TEXT NOT NULL, hidden INTEGER NOT NULL DEFAULT 0, shared_at INTEGER NOT NULL);
CREATE INDEX previews_newest ON previews (hidden, shared_at DESC);
CREATE TABLE shares (visitor TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX shares_at ON shares (at);
CREATE TABLE reports (preview TEXT NOT NULL REFERENCES previews (id) ON DELETE CASCADE, visitor TEXT NOT NULL, PRIMARY KEY (preview, visitor));
CREATE TABLE salt (value TEXT NOT NULL);
INSERT INTO salt (value) VALUES (lower(hex(randomblob(32))));
