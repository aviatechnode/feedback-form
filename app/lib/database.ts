
import { Pool } from "pg";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL environment variable is not configured");
}

const globalForPostgres = globalThis as typeof globalThis & {
  feedbackDatabase?: Pool;
};

// Reuse the connection pool during Next.js development hot reloads.
const db =
  globalForPostgres.feedbackDatabase ??
  new Pool({
    connectionString,
    ssl:
      process.env.NODE_ENV === "production"
        ? { rejectUnauthorized: false }
        : false,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });

if (process.env.NODE_ENV !== "production") {
  globalForPostgres.feedbackDatabase = db;
}

// Initialize and migrate the feedback database.
export async function initializeDatabase(): Promise<void> {
  const client = await db.connect();

  try {
    await client.query("BEGIN");

    // Create the feedback table for new installations.
    await client.query(`
      CREATE TABLE IF NOT EXISTS feedback (
        id TEXT PRIMARY KEY,
        "fullName" TEXT NOT NULL,
        email TEXT NOT NULL,
        phone TEXT NOT NULL,
        "orderNumber" TEXT,

        "productQualityRating" INTEGER NOT NULL CHECK (
          "productQualityRating" BETWEEN 1 AND 5
        ),

        "priceRating" INTEGER NOT NULL DEFAULT 0 CHECK (
          "priceRating" BETWEEN 0 AND 5
        ),

        "customerServiceRating" INTEGER NOT NULL CHECK (
          "customerServiceRating" BETWEEN 1 AND 5
        ),

        comments TEXT,

        "wouldRecommend" BOOLEAN NOT NULL,

        status TEXT NOT NULL DEFAULT 'pending' CHECK (
          status IN ('pending', 'reviewed', 'resolved')
        ),

        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    // Inspect existing feedback columns.
    const columns = await client.query<{ column_name: string }>(
      `
        SELECT column_name
        FROM information_schema.columns
        WHERE table_schema = current_schema()
          AND table_name = 'feedback';
      `
    );

    const columnNames = new Set(
      columns.rows.map((column) => column.column_name)
    );

    const hasDeliveryRating = columnNames.has("deliveryRating");
    const hasPriceRating = columnNames.has("priceRating");

    // Preserve historical delivery ratings before removing the old column.
    if (hasDeliveryRating) {
      await client.query(`
        CREATE TABLE IF NOT EXISTS feedback_legacy_delivery_ratings (
          id TEXT PRIMARY KEY,
          "deliveryRating" INTEGER NOT NULL,
          "archivedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

      await client.query(`
        INSERT INTO feedback_legacy_delivery_ratings (
          id,
          "deliveryRating"
        )
        SELECT id, "deliveryRating"
        FROM feedback
        ON CONFLICT (id) DO NOTHING;
      `);
    }

    // Add priceRating if migrating from the previous model.
    // Historical records receive 0 because delivery ratings
    // are not valid price satisfaction ratings.
    if (!hasPriceRating) {
      await client.query(`
        ALTER TABLE feedback
        ADD COLUMN "priceRating" INTEGER NOT NULL DEFAULT 0
        CHECK ("priceRating" BETWEEN 0 AND 5);
      `);
    }

    // Remove the obsolete deliveryRating column after archiving it.
    if (hasDeliveryRating) {
      await client.query(`
        ALTER TABLE feedback
        DROP COLUMN "deliveryRating";
      `);
    }

    // Recreate indexes safely.
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_feedback_createdAt
      ON feedback ("createdAt" DESC);

      CREATE INDEX IF NOT EXISTS idx_feedback_status
      ON feedback (status);

      CREATE INDEX IF NOT EXISTS idx_feedback_email
      ON feedback (email);
    `);

    await client.query("COMMIT");

    console.log("PostgreSQL feedback database initialized successfully.");
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("PostgreSQL database initialization failed:", error);
    throw error;
  } finally {
    client.release();
  }
}

export { db };
