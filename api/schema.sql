CREATE TABLE uploads (
 token TEXT PRIMARY KEY, filename TEXT NOT NULL,
 original BLOB NOT NULL, touched REAL NOT NULL
);
CREATE INDEX expiration ON uploads(touched);
