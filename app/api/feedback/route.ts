
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";

import {
  db,
  initializeDatabase,
} from "@/app/lib/database";

import { verifyAdminSession } from "@/app/lib/admin-auth";

// Ensure database initialization runs once per server instance.
let initializationPromise: Promise<void> | null = null;

async function ensureDatabase(): Promise<void> {
  if (!initializationPromise) {
    initializationPromise = initializeDatabase().catch((error) => {
      initializationPromise = null;
      throw error;
    });
  }

  await initializationPromise;
}

// Feedback validation schema.
const FeedbackSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().min(7).max(30),
  orderNumber: z.string().trim().max(50).optional().or(z.literal("")),
  productQualityRating: z.number().int().min(1).max(5),
  priceRating: z.number().int().min(1).max(5),
  customerServiceRating: z.number().int().min(1).max(5),
  comments: z.string().trim().max(2000).optional().or(z.literal("")),
  wouldRecommend: z.boolean(),
});

// Feedback status validation schema.
const StatusSchema = z.object({
  id: z.string().trim().min(1).max(100),
  status: z.enum(["pending", "reviewed", "resolved"]),
});

// Feedback deletion validation schema.
const DeleteSchema = z.object({
  id: z.string().trim().min(1).max(100),
});

function unauthorized() {
  return NextResponse.json(
    { success: false, message: "Unauthorized access." },
    { status: 401 }
  );
}

function invalidOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");

  return origin !== request.nextUrl.origin;
}

function invalidBody() {
  return NextResponse.json(
    { success: false, message: "Invalid request body." },
    { status: 400 }
  );
}

// Customer feedback submission.
export async function POST(request: NextRequest) {
  try {
    const contentLength = Number(
      request.headers.get("content-length") || 0
    );

    if (contentLength > 16_384) {
      return NextResponse.json(
        { success: false, message: "Submission is too large." },
        { status: 413 }
      );
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return invalidBody();
    }

    const validation = FeedbackSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Please correct the submitted information.",
          errors: validation.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    await ensureDatabase();

    const data = validation.data;
    const id = randomUUID();

    const result = await db.query<{ createdAt: Date }>(
      `
        INSERT INTO feedback (
          id,
          "fullName",
          email,
          phone,
          "orderNumber",
          "productQualityRating",
          "priceRating",
          "customerServiceRating",
          comments,
          "wouldRecommend",
          status
        )
        VALUES (
          $1,
          $2,
          $3,
          $4,
          $5,
          $6,
          $7,
          $8,
          $9,
          $10,
          'pending'
        )
        RETURNING "createdAt"
      `,
      [
        id,
        data.fullName,
        data.email,
        data.phone,
        data.orderNumber || null,
        data.productQualityRating,
        data.priceRating,
        data.customerServiceRating,
        data.comments || null,
        data.wouldRecommend,
      ]
    );

    const savedFeedback = result.rows[0];

    if (!savedFeedback) {
      throw new Error("Feedback could not be saved.");
    }

    return NextResponse.json(
      {
        success: true,
        message:
          "Thank you! Your feedback has been submitted successfully.",
        data: {
          id,
          submittedAt: savedFeedback.createdAt,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Feedback submission error:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          "Unable to submit your feedback. Please try again later.",
      },
      { status: 500 }
    );
  }
}

// Retrieve feedback and dashboard statistics.
export async function GET(request: NextRequest) {
  if (!verifyAdminSession(request)) {
    return unauthorized();
  }

  try {
    await ensureDatabase();

    const [feedbackResult, statisticsResult] = await Promise.all([
      db.query(
        `
          SELECT
            id AS "_id",
            "fullName",
            email,
            phone,
            "orderNumber",
            "productQualityRating",
            "priceRating",
            "customerServiceRating",
            comments,
            "wouldRecommend",
            status,
            "createdAt"
          FROM feedback
          ORDER BY "createdAt" DESC
          LIMIT 200
        `
      ),

      db.query<{
        total: number;
        productQuality: number;
        price: number;
        customerService: number;
        recommended: number;
      }>(
        `
          SELECT
            COUNT(*)::INTEGER AS total,

            COALESCE(
              AVG("productQualityRating"), 0
            )::FLOAT8 AS "productQuality",

            COALESCE(
              AVG("priceRating"), 0
            )::FLOAT8 AS price,

            COALESCE(
              AVG("customerServiceRating"), 0
            )::FLOAT8 AS "customerService",

            COUNT(*) FILTER (
              WHERE "wouldRecommend" = TRUE
            )::INTEGER AS recommended

          FROM feedback
        `
      ),
    ]);

    const feedback = feedbackResult.rows;

    const statistics = statisticsResult.rows[0];

    if (!statistics) {
      throw new Error("Unable to calculate feedback statistics.");
    }

    return NextResponse.json(
      {
        success: true,
        feedback,
        statistics: {
          total: statistics.total,
          returned: feedback.length,
          productQuality: Number(
            statistics.productQuality.toFixed(1)
          ),
          price: Number(statistics.price.toFixed(1)),
          customerService: Number(
            statistics.customerService.toFixed(1)
          ),
          recommended: statistics.recommended,
        },
      },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (error) {
    console.error("Feedback retrieval error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to retrieve feedback.",
      },
      { status: 500 }
    );
  }
}

// Update feedback status.
export async function PATCH(request: NextRequest) {
  if (!verifyAdminSession(request)) {
    return unauthorized();
  }

  if (invalidOrigin(request)) {
    return NextResponse.json(
      { success: false, message: "Invalid request origin." },
      { status: 403 }
    );
  }

  try {
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return invalidBody();
    }

    const validation = StatusSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid feedback status information.",
          errors: validation.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    await ensureDatabase();

    const { id, status } = validation.data;

    const result = await db.query(
      `
        UPDATE feedback
        SET status = $1
        WHERE id = $2
        RETURNING id
      `,
      [status, id]
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Feedback not found.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Feedback status updated successfully.",
      data: { id, status },
    });
  } catch (error) {
    console.error("Feedback status update error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to update feedback status.",
      },
      { status: 500 }
    );
  }
}

// Delete customer feedback.
export async function DELETE(request: NextRequest) {
  if (!verifyAdminSession(request)) {
    return unauthorized();
  }

  if (invalidOrigin(request)) {
    return NextResponse.json(
      { success: false, message: "Invalid request origin." },
      { status: 403 }
    );
  }

  try {
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return invalidBody();
    }

    const validation = DeleteSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid feedback deletion information.",
          errors: validation.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    await ensureDatabase();

    const { id } = validation.data;

    const result = await db.query(
      `
        DELETE FROM feedback
        WHERE id = $1
        RETURNING id
      `,
      [id]
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Feedback not found or already deleted.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Feedback deleted successfully.",
      data: { id },
    });
  } catch (error) {
    console.error("Feedback deletion error:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          "Unable to delete feedback. Please try again later.",
      },
      { status: 500 }
    );
  }
}
