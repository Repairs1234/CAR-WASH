import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const secretKey = process.env.SUPABASE_SECRET_KEY!;

async function authorize(request: Request, allowedRoles: string[]) {
  if (!url || !publishableKey || !secretKey) {
    return { error: NextResponse.json({ error: "Server configuration is incomplete." }, { status: 500 }) };
  }

  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ")
    ? authorization.slice(7)
    : "";

  if (!token) {
    return { error: NextResponse.json({ error: "Authentication required." }, { status: 401 }) };
  }

  const authClient = createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: userError } =
    await authClient.auth.getUser(token);

  if (userError || !userData.user) {
    return { error: NextResponse.json({ error: "Invalid login session." }, { status: 401 }) };
  }

  const adminClient = createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: profile, error: profileError } = await adminClient
    .from("staff_profiles")
    .select("role, active")
    .eq("user_id", userData.user.id)
    .maybeSingle();

  if (profileError || !profile || !profile.active) {
    return { error: NextResponse.json({ error: "Active staff access required." }, { status: 403 }) };
  }

  if (!allowedRoles.includes(profile.role)) {
    return { error: NextResponse.json({ error: "You do not have permission for this action." }, { status: 403 }) };
  }

  return {
    adminClient,
    userId: userData.user.id,
    role: profile.role,
  };
}

export async function GET(request: Request) {
  const access = await authorize(request, ["admin", "manager"]);
  if ("error" in access) return access.error;

  const { data, error } = await access.adminClient
    .from("staff_profiles")
    .select("user_id, full_name, role, active, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ staff: data });
}

export async function POST(request: Request) {
  const access = await authorize(request, ["admin"]);
  if ("error" in access) return access.error;

  try {
    const body = await request.json();
    const full_name = String(body.full_name ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const role = String(body.role ?? "");

    if (!full_name || !email || !password || !["admin", "manager", "staff"].includes(role)) {
      return NextResponse.json({ error: "Enter a name, email, password and valid role." }, { status: 400 });
    }

    if (password.length < 8) {
      return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });
    }

    const { data: userData, error: createError } =
      await access.adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });

    if (createError || !userData.user) {
      return NextResponse.json({ error: createError?.message ?? "Could not create login." }, { status: 400 });
    }

    const { error: profileError } = await access.adminClient
      .from("staff_profiles")
      .insert({
        user_id: userData.user.id,
        full_name,
        role,
        active: true,
      });

    if (profileError) {
      await access.adminClient.auth.admin.deleteUser(userData.user.id);
      return NextResponse.json({ error: profileError.message }, { status: 500 });
    }

    return NextResponse.json({ message: "Staff account created successfully." }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  const access = await authorize(request, ["admin"]);
  if ("error" in access) return access.error;

  try {
    const body = await request.json();
    const user_id = String(body.user_id ?? "");
    const updates: { role?: string; active?: boolean } = {};

    if (!user_id) {
      return NextResponse.json({ error: "Staff user ID is required." }, { status: 400 });
    }

    if (body.role !== undefined) {
      if (!["admin", "manager", "staff"].includes(body.role)) {
        return NextResponse.json({ error: "Invalid staff role." }, { status: 400 });
      }
      updates.role = body.role;
    }

    if (body.active !== undefined) {
      if (typeof body.active !== "boolean") {
        return NextResponse.json({ error: "Active status must be true or false." }, { status: 400 });
      }
      updates.active = body.active;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No changes supplied." }, { status: 400 });
    }

    if (user_id === access.userId &&
        (updates.active === false || (updates.role !== undefined && updates.role !== "admin"))) {
      return NextResponse.json({ error: "You cannot deactivate or demote your own admin account." }, { status: 400 });
    }

    const { data, error } = await access.adminClient
      .from("staff_profiles")
      .update(updates)
      .eq("user_id", user_id)
      .select("user_id, full_name, role, active, created_at")
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!data) {
      return NextResponse.json({ error: "Staff member not found." }, { status: 404 });
    }

    return NextResponse.json({ staff: data });
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
}
