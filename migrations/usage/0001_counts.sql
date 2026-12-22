-- Usage counts: one total per day, source (web, cli, mcp), event name and detail. Nothing else is kept.
CREATE TABLE counts (
  day TEXT NOT NULL,
  source TEXT NOT NULL,
  name TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, source, name, detail)
) WITHOUT ROWID;
