import fs from "node:fs";
import { DatabaseSync } from "node:sqlite";

/** Stands in for Cloudflare's D1, which is SQLite too. */
export function createD1() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(fs.readFileSync(new URL("../cloudflare/schema.sql", import.meta.url), "utf8"));
  const prepare = (sql, values = []) => ({
    bind: (...next) => prepare(sql, next),
    first: async (column) => {
      const row = sqlite.prepare(sql).get(...values);
      return row ? (column ? row[column] : row) : null;
    },
    all: async () => ({ results: sqlite.prepare(sql).all(...values) }),
    run: () => ({ meta: { changes: Number(sqlite.prepare(sql).run(...values).changes) } }),
  });
  return {
    sqlite,
    prepare,
    async batch(list) {
      sqlite.exec("BEGIN");
      try {
        const done = list.map((statement) => statement.run());
        sqlite.exec("COMMIT");
        return done;
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    },
  };
}
