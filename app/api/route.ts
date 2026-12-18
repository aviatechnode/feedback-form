
import { NextResponse } from "next/server";

import {
  db,
  initializeDatabase,
} from "@/app/lib/database";

export const runtime = "nodejs";

export async function GET() {
  try {
    // Ensure the database schema is initialized.
    await initializeDatabase();

    // Check PostgreSQL connectivity.
    const result = await db.query<{
      connected: number;
      database: string;
      version: string;
    }>(`
      SELECT
        1 AS connected,
        current_database() AS database,
        version() AS version
    `);

    const health = result.rows[0];

    if (!health || health.connected !== 1) {
      throw new Error("PostgreSQL database health check failed.");
    }

    return NextResponse.json({
      success: true,
      message: "MOgrace Feedback PostgreSQL database connected successfully.",
      database: "PostgreSQL",
      databaseName: health.database,
      version: health.version,
    });
  } catch (error) {
    console.error("Database health check failed:", error);

    return NextResponse.json(
      {
        success: false,
        message: "PostgreSQL database connection failed.",
      },
      { status: 500 }
    );
  }
}
