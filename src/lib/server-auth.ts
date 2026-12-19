import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import type { User } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AccountType } from "@/lib/types";

export interface AuthenticatedContext {
  user: User;
  accountType: AccountType;
  profileName: string;
}

export async function getAuthenticatedContext(
  request: NextRequest,
  supabaseAdmin: SupabaseClient
): Promise<AuthenticatedContext | null> {
  const authHeader = request.headers.get("authorization") || "";
  if (!authHeader.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return null;
  }

  const {
    data: { user },
    error,
  } = await supabaseAdmin.auth.getUser(token);

  if (error || !user) {
    return null;
  }

  const { data: profile } = await supabaseAdmin
    .from("profiles")
    .select("name, account_type")
    .eq("id", user.id)
    .single();

  const accountType: AccountType =
    profile?.account_type === "worker" ? "worker" : "customer";
  const profileName =
    (typeof profile?.name === "string" && profile.name.trim()) ||
    (typeof user.user_metadata?.name === "string" && user.user_metadata.name.trim()) ||
    (accountType === "worker" ? "Service Provider" : "Customer");

  return {
    user,
    accountType,
    profileName,
  };
}

export function extractRequestIp(request: NextRequest): string {
  const vercelIp = request.headers.get("x-vercel-forwarded-for");
  if (vercelIp) return vercelIp.split(",")[0].trim();
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return "unknown";
}

export function hashScopedRateLimitKey(namespace: string, key: string): string {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY || "workerhub-rate-limit";
  return crypto
    .createHmac("sha256", secret)
    .update(`${namespace}:${key}`)
    .digest("hex");
}
