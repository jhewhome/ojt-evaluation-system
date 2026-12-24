// Writes a consistent copy of the local database to backups/ojt-migrate.db (safe while the dev server runs).
import { mkdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { PrismaClient } from "@prisma/client";

const out = resolve("backups", "ojt-migrate.db");
mkdirSync(resolve("backups"), { recursive: true });
rmSync(out, { force: true });

const db = new PrismaClient();
await db.$executeRawUnsafe(`VACUUM INTO '${out.replace(/'/g, "''")}'`);
await db.$disconnect();
console.log(`Snapshot written to ${out}`);
