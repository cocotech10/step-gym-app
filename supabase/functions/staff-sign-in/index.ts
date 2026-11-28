import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  try {
    const { email, password } = await req.json();

    if (!email || !password) {
      return json({ error: "Please enter both email and password." }, 400);
    }

    const normalizedEmail = normalizeEmail(String(email));
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: guardRow, error: guardError } = await admin
      .from("login_attempt_guards")
      .select("failed_attempts, locked_until")
      .eq("email", normalizedEmail)
      .maybeSingle();

    if (guardError) {
      console.error("Failed to read login guard", guardError);
      return json({ error: "Unable to process sign in right now." }, 500);
    }

    const now = new Date();
    if (guardRow?.locked_until && new Date(guardRow.locked_until) > now) {
      return json(
        {
          error: `Too many failed attempts. Account is locked. Please try again in ${LOCKOUT_MINUTES} minutes.`,
          locked_until: guardRow.locked_until,
          remaining_attempts: 0,
        },
        429
      );
    }

    // If previous lock already expired, treat failed_attempts as fresh.
    const currentFailedAttempts =
      guardRow?.locked_until && new Date(guardRow.locked_until) <= now
        ? 0
        : (guardRow?.failed_attempts ?? 0);

    const { data: staffRows, error: staffLookupError } = await admin
      .from("staff")
      .select("id, name, role, status, email")
      .ilike("email", normalizedEmail)
      .limit(1);

    if (staffLookupError) {
      console.error("Failed to look up staff", staffLookupError);
      return json({ error: "Unable to process sign in right now." }, 500);
    }

    const staff = staffRows?.[0] ?? null;

    const authClient = createClient(supabaseUrl, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: signInData, error: signInError } = await authClient.auth.signInWithPassword({
      email: normalizedEmail,
      password: String(password),
    });

    if (signInError || !signInData.session || !signInData.user?.email) {
      const nextFailedAttempts = currentFailedAttempts + 1;
      const shouldLock = nextFailedAttempts >= MAX_FAILED_ATTEMPTS;
      const remainingAttempts = Math.max(0, MAX_FAILED_ATTEMPTS - nextFailedAttempts);
      const lockedUntil = shouldLock
        ? new Date(now.getTime() + LOCKOUT_MINUTES * 60 * 1000).toISOString()
        : null;

      const { error: upsertError } = await admin.from("login_attempt_guards").upsert({
        email: normalizedEmail,
        failed_attempts: shouldLock ? 0 : nextFailedAttempts,
        locked_until: lockedUntil,
        last_failed_at: now.toISOString(),
      });

      if (upsertError) {
        console.error("Failed to update login guard", upsertError);
      }

      let errorMessage = shouldLock
        ? `Too many failed attempts. Account is locked for ${LOCKOUT_MINUTES} minutes.`
        : `Invalid email or password. ${remainingAttempts} attempt${remainingAttempts === 1 ? "" : "s"} remaining.`;

      if (!shouldLock && staff) {
        if (staff.status !== "active") {
          errorMessage = "This staff account is inactive. Contact your administrator.";
        } else {
          errorMessage =
            `Password is incorrect, or this email does not have a login account yet. ${remainingAttempts} attempt${remainingAttempts === 1 ? "" : "s"} remaining. Ask an administrator to set a login password if you never received one.`;
        }
      }

      return json(
        {
          error: errorMessage,
          locked_until: lockedUntil,
          remaining_attempts: remainingAttempts,
        },
        shouldLock ? 429 : 401
      );
    }

    if (!staff || staff.status !== "active") {
      return json({ error: "Access denied. Only registered staff members can sign in." }, 403);
    }

    const { error: resetError } = await admin.from("login_attempt_guards").upsert({
      email: normalizedEmail,
      failed_attempts: 0,
      locked_until: null,
      last_success_at: now.toISOString(),
    });

    if (resetError) {
      console.error("Failed to reset login guard", resetError);
    }

    return json({
      session: signInData.session,
      user: signInData.user,
      staff: {
        id: staff.id,
        name: staff.name,
        role: staff.role,
        status: staff.status,
      },
    });
  } catch (error) {
    console.error("staff-sign-in error", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return json({ error: message }, 500);
  }
});
