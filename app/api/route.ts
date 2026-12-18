
import { NextResponse } from "next/server";
import { db } from "@/app/lib/database";

export async function GET() {
  try {
    const result = db
      .prepare("SELECT 1 AS connected")
      .get() as { connected: number };

    if (result.connected !== 1) {
      throw new Error("SQLite database health check failed.");
    }

    return NextResponse.json({
      success: true,
      message: "MOgrace Feedback SQLite database connected successfully.",
      database: "SQLite",
    });
  } catch (error) {
    console.error("Database health check failed:", error);

    return NextResponse.json(
      {
        success: false,
        message: "SQLite database connection failed.",
      },
      { status: 500 }
    );
  }
}
