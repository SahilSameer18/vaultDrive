import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import net from "node:net";
import crypto from "node:crypto";
import EmbeddedPostgres from "embedded-postgres";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

export async function createTestDatabase() {
  const directory = await mkdtemp(join(tmpdir(), "vaultdrive-pg-"));
  const listener = net.createServer();
  await new Promise((resolve) => listener.listen(0, "127.0.0.1", resolve));
  const port = listener.address().port;
  await new Promise((resolve) => listener.close(resolve));
  const password = crypto.randomBytes(24).toString("hex");
  const postgres = new EmbeddedPostgres({ databaseDir: directory, port, user: "postgres", password,
    persistent: true, authMethod: "scram-sha-256", postgresFlags: ["-h", "127.0.0.1"], onLog: () => {}, onError: () => {} });
  const connectionString = `postgresql://postgres:${password}@127.0.0.1:${port}/postgres`;
  let prisma;
  const bounded = (work) => {
    let timer;
    return Promise.race([work, new Promise((resolve, reject) => { timer = setTimeout(() => reject(new Error("Disposable PostgreSQL startup timed out")), 45_000); })]).finally(() => clearTimeout(timer));
  };
  const close = async () => {
    await prisma?.$disconnect();
    await postgres.stop();
    // Only remove the disposable directory created by this helper.
    if (dirname(resolve(directory)) !== resolve(tmpdir()) || !basename(directory).startsWith("vaultdrive-pg-")) throw new Error("Unexpected test database directory");
    // Windows can retain child file handles briefly after pg_ctl reports shutdown.
    await rm(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  };
  try {
    await bounded(postgres.initialise()); await bounded(postgres.start());
    prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString, connectionTimeoutMillis: 5000, query_timeout: 5000 }) });
    await prisma.$connect();
    // Resolve from the helpers directory to the server migration history.
    await promisify(execFile)(process.execPath, [fileURLToPath(new URL("../../node_modules/prisma/build/index.js", import.meta.url)), "migrate", "deploy"], {
      cwd: fileURLToPath(new URL("../..", import.meta.url)),
      env: { ...process.env, DIRECT_URL: connectionString }, windowsHide: true, timeout: 60_000,
    });
    return { prisma, connectionString, close };
  } catch (error) { await close().catch(() => {}); throw error; }
}
