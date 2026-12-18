
import {
  createHmac,
  timingSafeEqual,
} from "node:crypto";

import type { NextRequest } from "next/server";

export const ADMIN_COOKIE_NAME = "mograce_admin_session";

export const ADMIN_SESSION_DURATION = 8 * 60 * 60;

function getAdminPassword(): string {
  const password = process.env.ADMIN_FEEDBACK_PASSWORD;

  if (!password || password.length < 10) {
    throw new Error(
      "ADMIN_FEEDBACK_PASSWORD must contain at least 10 characters."
    );
  }

  return password;
}

function getSessionSecret(): string {
  const secret = process.env.ADMIN_SESSION_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      "ADMIN_SESSION_SECRET must contain at least 32 characters."
    );
  }

  return secret;
}

function sign(value: string): string {
  return createHmac("sha256", getSessionSecret())
    .update(value)
    .digest("hex");
}

export function verifyAdminPassword(password: string): boolean {
  const expected = Buffer.from(getAdminPassword(), "utf8");
  const supplied = Buffer.from(password, "utf8");

  if (expected.length !== supplied.length) {
    return false;
  }

  return timingSafeEqual(expected, supplied);
}

export function createAdminSession(): string {
  const expiresAt =
    Math.floor(Date.now() / 1000) + ADMIN_SESSION_DURATION;

  const payload = String(expiresAt);

  return `${payload}.${sign(payload)}`;
}

export function verifyAdminSession(
  request: NextRequest
): boolean {
  try {
    const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;

    if (!token) {
      return false;
    }

    const parts = token.split(".");

    if (parts.length !== 2) {
      return false;
    }

    const [expiresAt, signature] = parts;

    if (!expiresAt || !signature) {
      return false;
    }

    if (!/^\d+$/.test(expiresAt)) {
      return false;
    }

    if (!/^[a-f0-9]{64}$/i.test(signature)) {
      return false;
    }

    const expiry = Number(expiresAt);
    const now = Math.floor(Date.now() / 1000);

    if (!Number.isSafeInteger(expiry) || expiry <= now) {
      return false;
    }

    const expected = Buffer.from(sign(expiresAt), "hex");
    const supplied = Buffer.from(signature, "hex");

    if (expected.length !== supplied.length) {
      return false;
    }

    return timingSafeEqual(expected, supplied);
  } catch {
    return false;
  }
}
