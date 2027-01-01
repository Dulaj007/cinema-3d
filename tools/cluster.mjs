// Prepares an empty Postgres for the built-in database. Setting one up takes two seconds on a fast
// computer and seven on a small server, unpacking this one takes almost none.
// Runs before every build that has no DATABASE_URL.
import { mkdirSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { PGlite } from "@electric-sql/pglite";

if (!process.env.DATABASE_URL) {
  const database = new PGlite();
  await database.waitReady;
  const files = await database.dumpDataDir("none");
  await database.close();
  mkdirSync(".cluster", { recursive: true });
  writeFileSync(
    ".cluster/empty.tar.gz",
    gzipSync(Buffer.from(await files.arrayBuffer()), { level: 6 }),
  );
}
process.exit(0);
