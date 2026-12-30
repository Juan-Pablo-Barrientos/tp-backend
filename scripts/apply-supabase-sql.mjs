// Aplica supabase/schema.sql + seed.sql (idempotentes) contra DATABASE_URL.
// Usado por el workflow db.yaml al mergear cambios en supabase/ a master.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("Falta DATABASE_URL");
  process.exit(1);
}

(async () => {
  const c = new Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  await c.connect();
  const dir = path.join(__dirname, "..", "supabase");
  await c.query(fs.readFileSync(path.join(dir, "schema.sql"), "utf8"));
  console.log("schema OK");
  await c.query(fs.readFileSync(path.join(dir, "seed.sql"), "utf8"));
  console.log("seed OK");
  const t = await c.query("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename");
  for (const { tablename } of t.rows) {
    const n = await c.query(`SELECT count(*)::int AS n FROM "${tablename}"`);
    console.log(tablename, n.rows[0].n);
  }
  await c.end();
})().catch((e) => {
  console.error("ERROR:", e.message);
  process.exit(1);
});
