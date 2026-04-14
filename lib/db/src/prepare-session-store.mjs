import pg from "pg";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL must be set");
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const sql = `
  CREATE TABLE IF NOT EXISTS "session" (
    "sid" varchar NOT NULL COLLATE "default",
    "sess" json NOT NULL,
    "expire" timestamp(6) NOT NULL
  )
`;

const pkSql = `
  DO $$
  BEGIN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_constraint
      WHERE conname = 'session_pkey'
    ) THEN
      ALTER TABLE "session" ADD CONSTRAINT "session_pkey" PRIMARY KEY ("sid");
    END IF;
  END
  $$;
`;

const idxSql = `
  CREATE INDEX IF NOT EXISTS "IDX_session_expire" ON "session" ("expire")
`;

try {
  await pool.query(sql);
  await pool.query(pkSql);
  await pool.query(idxSql);
  console.log('Session store table is ready.');
} finally {
  await pool.end();
}
