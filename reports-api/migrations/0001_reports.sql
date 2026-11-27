-- Check-ins ("Report what you see"). Only these five fields are stored.
CREATE TABLE IF NOT EXISTS reports (
  place_id    TEXT    NOT NULL,
  dogs        INTEGER NOT NULL CHECK (dogs BETWEEN 0 AND 99),
  kids        INTEGER NOT NULL CHECK (kids BETWEEN 0 AND 99),
  ts          INTEGER NOT NULL,          -- unix ms, UTC
  device_hash TEXT    NOT NULL           -- sha256 of an anonymous per-device random id
);
CREATE INDEX IF NOT EXISTS reports_place_ts ON reports (place_id, ts);
CREATE INDEX IF NOT EXISTS reports_device_ts ON reports (device_hash, ts);
