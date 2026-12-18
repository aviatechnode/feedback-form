
import Database from "better-sqlite3";
import path from "node:path";
import fs from "node:fs";

const databaseDirectory = path.join(process.cwd(), "database");

// Create the database directory if it does not exist.
if (!fs.existsSync(databaseDirectory)) {
  fs.mkdirSync(databaseDirectory, { recursive: true });
}

const databasePath = path.join(databaseDirectory, "feedback.sqlite");

const globalForSQLite = globalThis as typeof globalThis & {
  feedbackDatabase?: InstanceType<typeof Database>;
};

// Reuse the connection during Next.js development hot reloads.
const db =
  globalForSQLite.feedbackDatabase ??
  new Database(databasePath);

if (process.env.NODE_ENV !== "production") {
  globalForSQLite.feedbackDatabase = db;
}

// SQLite configuration.
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.pragma("busy_timeout = 5000");

// Create the feedback table using the new model.
db.exec(`
  CREATE TABLE IF NOT EXISTS feedback (
    id TEXT PRIMARY KEY,
    fullName TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    orderNumber TEXT,

    productQualityRating INTEGER NOT NULL CHECK (
      productQualityRating BETWEEN 1 AND 5
    ),

    priceRating INTEGER NOT NULL CHECK (
      priceRating BETWEEN 0 AND 5
    ),

    customerServiceRating INTEGER NOT NULL CHECK (
      customerServiceRating BETWEEN 1 AND 5
    ),

    comments TEXT,

    wouldRecommend INTEGER NOT NULL CHECK (
      wouldRecommend IN (0, 1)
    ),

    status TEXT NOT NULL DEFAULT 'pending' CHECK (
      status IN ('pending', 'reviewed', 'resolved')
    ),

    createdAt TEXT NOT NULL DEFAULT (
      strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    )
  );
`);

// Automatically migrate databases created with the previous model.
const columns = db.pragma("table_info(feedback)") as Array<{
  name: string;
}>;

const columnNames = new Set(columns.map((column) => column.name));

const hasDeliveryRating = columnNames.has("deliveryRating");
const hasPriceRating = columnNames.has("priceRating");

if (hasDeliveryRating || !hasPriceRating) {
  const migrateFeedback = db.transaction(() => {
    // Preserve old delivery ratings separately before removing the column.
    if (hasDeliveryRating) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS feedback_legacy_delivery_ratings (
          id TEXT PRIMARY KEY,
          deliveryRating INTEGER NOT NULL,
          archivedAt TEXT NOT NULL DEFAULT (
            strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
          )
        );
      `);

      db.exec(`
        INSERT OR IGNORE INTO feedback_legacy_delivery_ratings (
          id,
          deliveryRating
        )
        SELECT id, deliveryRating
        FROM feedback;
      `);
    }

    // Build the new table without the obsolete deliveryRating column.
    db.exec(`
      CREATE TABLE feedback_new (
        id TEXT PRIMARY KEY,
        fullName TEXT NOT NULL,
        email TEXT NOT NULL,
        phone TEXT NOT NULL,
        orderNumber TEXT,

        productQualityRating INTEGER NOT NULL CHECK (
          productQualityRating BETWEEN 1 AND 5
        ),

        priceRating INTEGER NOT NULL CHECK (
          priceRating BETWEEN 0 AND 5
        ),

        customerServiceRating INTEGER NOT NULL CHECK (
          customerServiceRating BETWEEN 1 AND 5
        ),

        comments TEXT,

        wouldRecommend INTEGER NOT NULL CHECK (
          wouldRecommend IN (0, 1)
        ),

        status TEXT NOT NULL DEFAULT 'pending' CHECK (
          status IN ('pending', 'reviewed', 'resolved')
        ),

        createdAt TEXT NOT NULL DEFAULT (
          strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
        )
      );
    `);

    // Preserve all existing feedback.
    // Historical records receive 0 because delivery ratings are not
    // valid price satisfaction ratings.
    const priceRatingExpression = hasPriceRating
      ? "priceRating"
      : "0";

    db.exec(`
      INSERT INTO feedback_new (
        id,
        fullName,
        email,
        phone,
        orderNumber,
        productQualityRating,
        priceRating,
        customerServiceRating,
        comments,
        wouldRecommend,
        status,
        createdAt
      )
      SELECT
        id,
        fullName,
        email,
        phone,
        orderNumber,
        productQualityRating,
        ${priceRatingExpression},
        customerServiceRating,
        comments,
        wouldRecommend,
        status,
        createdAt
      FROM feedback;
    `);

    // Replace the old table with the new structure.
    db.exec(`
      DROP TABLE feedback;
      ALTER TABLE feedback_new RENAME TO feedback;
    `);
  });

  migrateFeedback();
}

// Recreate indexes after migration.
db.exec(`
  CREATE INDEX IF NOT EXISTS idx_feedback_createdAt
  ON feedback(createdAt DESC);

  CREATE INDEX IF NOT EXISTS idx_feedback_status
  ON feedback(status);

  CREATE INDEX IF NOT EXISTS idx_feedback_email
  ON feedback(email);
`);

export { db };
