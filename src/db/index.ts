import "server-only";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { migrations } from "./migrations";
import * as schema from "./schema";
import { seed } from "./seed";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

/**
 * Where the data is.
 *
 * postgres: DATABASE_URL is set. Everything works.
 * folder:   a Postgres inside this program that keeps its files in .data/. Everything works too,
 *           as long as there is only one computer. Made for development.
 * memory:   on Vercel without a database. Every copy of the program has sample data of its own and
 *           forgets what it is told, so there is no admin panel and every ticket is a sample.
 */
export const storage = process.env.DATABASE_URL
  ? "postgres"
  : process.env.VERCEL || process.env.VITEST
    ? "memory"
    : "folder";

/** One connection for all parts of the program, also after a part was loaded again. */
const shared = globalThis as typeof globalThis & { cinemaDb?: Promise<Db> };

export const db = (): Promise<Db> =>
  (shared.cinemaDb ??= open().catch((error) => {
    shared.cinemaDb = undefined;
    throw error;
  }));

async function open(): Promise<Db> {
  let made: Db;
  if (storage === "postgres") {
    const [{ default: postgres }, { drizzle }] = await Promise.all([
      import("postgres"),
      import("drizzle-orm/postgres-js"),
    ]);
    const client = postgres(process.env.DATABASE_URL!, {
      max: 5,
      idle_timeout: 20,
      // Shared connections (Neon, Supabase, pgBouncer) cannot remember statements.
      prepare: false,
      onnotice: () => {},
    });
    made = drizzle(client, { schema });
  } else {
    const [{ PGlite }, { drizzle }] = await Promise.all([
      import("@electric-sql/pglite"),
      import("drizzle-orm/pglite"),
    ]);
    made = drizzle(new PGlite({ dataDir: folder(), loadDataDir: prepared() }), {
      schema,
    });
  }
  await migrate(made);
  return made;
}

function folder(): string | undefined {
  if (storage === "memory") return undefined;
  const data = process.env.DATA_DIR || ".data";
  // A build reads from several programs at once, and the files only belong to one. Each gets a copy.
  if (process.env.NEXT_PHASE === "phase-production-build") {
    if (!existsSync(/* turbopackIgnore: true */ data)) return undefined;
    const copy = mkdtempSync(join(/* turbopackIgnore: true */ tmpdir(), "cinema-"));
    cpSync(/* turbopackIgnore: true */ data, copy, { recursive: true });
    return copy;
  }
  mkdirSync(/* turbopackIgnore: true */ data, { recursive: true });
  return data;
}

/** An empty database that only has to be unpacked, see tools/cluster.mjs. */
function prepared(): Blob | undefined {
  const file = join(process.cwd(), ".cluster", "empty.tar.gz");
  if (storage !== "memory" || !existsSync(file)) return undefined;
  return new Blob([gunzipSync(readFileSync(file))]);
}

/** Runs the steps that this database has not seen, and fills a new one with samples. */
async function migrate(database: Db) {
  const version = async (on: Pick<Db, "execute">) => {
    const result = (await on.execute(
      sql`select coalesce(max(version), 0)::int as version from migrations`,
    )) as unknown as { rows?: { version: number }[] } & { version: number }[];
    return (result.rows ?? result)[0].version;
  };
  await database.execute(
    sql`create table if not exists migrations (version integer primary key, done timestamptz not null default now())`,
  );
  if ((await version(database)) >= migrations.length) return;
  await database.transaction(async (tx) => {
    // Several programs may start at the same moment. Only one of them builds.
    await tx.execute(sql`select pg_advisory_xact_lock(20270101)`);
    const from = await version(tx);
    for (let step = from; step < migrations.length; step++) {
      for (const statement of migrations[step].split(/;\s*\n/))
        if (statement.trim()) await tx.execute(sql.raw(statement));
      await tx.execute(sql`insert into migrations (version) values (${step + 1})`);
    }
    if (from === 0) await seed(tx as unknown as Db);
  });
}
