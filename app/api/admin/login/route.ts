
import { NextRequest, NextResponse } from "next/server";

import {
  ADMIN_COOKIE_NAME,
  ADMIN_SESSION_DURATION,
  createAdminSession,
  verifyAdminPassword,
} from "@/app/lib/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_REQUEST_SIZE = 4096;
const MAX_PASSWORD_LENGTH = 200;

export async function POST(request: NextRequest) {
  try {
    // Validate request origin.
    const origin = request.headers.get("origin");

    if (origin && origin !== request.nextUrl.origin) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid request origin.",
        },
        { status: 403 }
      );
    }

    // Reject oversized requests.
    const contentLength = Number(
      request.headers.get("content-length") ?? 0
    );

    if (
      Number.isFinite(contentLength) &&
      contentLength > MAX_REQUEST_SIZE
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Request is too large.",
        },
        { status: 413 }
      );
    }

    // Read request body safely.
    const rawBody = await request.text();

    if (Buffer.byteLength(rawBody, "utf8") > MAX_REQUEST_SIZE) {
      return NextResponse.json(
        {
          success: false,
          message: "Request is too large.",
        },
        { status: 413 }
      );
    }

    // Parse JSON.
    let body: unknown;

    try {
      body = JSON.parse(rawBody);
    } catch {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid JSON request.",
        },
        { status: 400 }
      );
    }

    // Validate password.
    if (
      typeof body !== "object" ||
      body === null ||
      !("password" in body) ||
      typeof body.password !== "string" ||
      body.password.length === 0 ||
      body.password.length > MAX_PASSWORD_LENGTH
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Please enter a valid admin password.",
        },
        { status: 400 }
      );
    }

    // Verify administrator password.
    if (!verifyAdminPassword(body.password)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid admin password.",
        },
        { status: 401 }
      );
    }

    // Create authenticated session.
    const sessionToken = createAdminSession();

    const response = NextResponse.json(
      {
        success: true,
        message: "Login successful.",
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
          Pragma: "no-cache",
        },
      }
    );

    // Secure admin session cookie.
    response.cookies.set({
      name: ADMIN_COOKIE_NAME,
      value: sessionToken,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: ADMIN_SESSION_DURATION,
    });

    return response;
  } catch (error) {
    console.error("Admin login error:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          "Unable to authenticate. Please check the server configuration.",
      },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }
}
