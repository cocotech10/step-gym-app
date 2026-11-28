import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) {
      return json({ error: "Missing Authorization" }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user?.email) {
      return json({ error: "Unauthorized" }, 401);
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: callerStaffRows } = await supabaseAdmin
      .from("staff")
      .select("role, status")
      .ilike("email", userData.user.email)
      .eq("status", "active")
      .limit(1);
    const callerStaff = callerStaffRows?.[0] ?? null;

    if (!callerStaff || callerStaff.role !== "super_admin") {
      return json({ error: "Forbidden: only super_admin can change passwords" }, 403);
    }

    const { email, new_password } = await req.json();

    if (!email || !new_password) {
      return json({ error: "Email and new password are required" }, 400);
    }

    if (typeof new_password !== "string" || new_password.length < 6) {
      return json({ error: "Password must be at least 6 characters" }, 400);
    }

    const targetEmail = String(email).trim().toLowerCase();

    // Find auth user by email (paginated). Does not create or delete users.
    let targetUserId: string | null = null;
    let page = 1;
    const perPage = 200;

    while (!targetUserId) {
      const { data: listData, error: listError } = await supabaseAdmin.auth.admin.listUsers({
        page,
        perPage,
      });

      if (listError) {
        return json({ error: listError.message }, 400);
      }

      const users = listData?.users ?? [];
      const match = users.find((u) => (u.email ?? "").toLowerCase() === targetEmail);
      if (match) {
        targetUserId = match.id;
        break;
      }

      if (users.length < perPage) break;
      page += 1;
      if (page > 50) break;
    }

    if (!targetUserId) {
      return json(
        { error: "No login account found for this email. Password was not changed." },
        404
      );
    }

    // Only updates the password hash — does not delete the user or other auth data.
    const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
      targetUserId,
      { password: new_password }
    );

    if (updateError) {
      return json({ error: updateError.message }, 400);
    }

    return json({ success: true });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return json({ error: errorMessage }, 500);
  }
});
