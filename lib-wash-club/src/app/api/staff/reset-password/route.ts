import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const secretKey = process.env.SUPABASE_SECRET_KEY!;

export async function POST(request: Request) {
  if (!url || !publishableKey || !secretKey) {
    return NextResponse.json(
      { error: "Server configuration is incomplete." },
      { status: 500 }
    );
  }

  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ")
    ? authorization.slice(7)
    : "";

  if (!token) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  const authClient = createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: userError } =
    await authClient.auth.getUser(token);

  if (userError || !userData.user) {
    return NextResponse.json(
      { error: "Invalid login session." },
      { status: 401 }
    );
  }

  const adminClient = createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: adminProfile, error: adminError } = await adminClient
    .from("staff_profiles")
    .select("role, active")
    .eq("user_id", userData.user.id)
    .maybeSingle();

  if (adminError || !adminProfile || !adminProfile.active ||
      adminProfile.role !== "admin") {
    return NextResponse.json(
      { error: "Only an active Administrator can reset staff passwords." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const user_id = String(body.user_id ?? "");
    const password = String(body.password ?? "");

    if (!user_id || user_id === userData.user.id) {
      return NextResponse.json(
        { error: "Select another staff member to reset." },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Temporary password must be at least 8 characters." },
        { status: 400 }
      );
    }

    const { data: targetProfile, error: targetError } = await adminClient
      .from("staff_profiles")
      .select("user_id")
      .eq("user_id", user_id)
      .maybeSingle();

    if (targetError || !targetProfile) {
      return NextResponse.json(
        { error: "Staff member not found." },
        { status: 404 }
      );
    }

    const { data: targetUser, error: lookupError } =
      await adminClient.auth.admin.getUserById(user_id);

    if (lookupError || !targetUser.user) {
      return NextResponse.json(
        { error: "Could not find the staff login." },
        { status: 404 }
      );
    }

    const { error: updateError } =
      await adminClient.auth.admin.updateUserById(user_id, {
        password,
        app_metadata: {
          ...targetUser.user.app_metadata,
          must_change_password: true,
        },
      });

    if (updateError) {
      return NextResponse.json(
        { error: updateError.message },
        { status: 400 }
      );
    }

    return NextResponse.json({
      message: "Temporary password set. Staff member must change it at next sign-in.",
    });
  } catch {
    return NextResponse.json(
      { error: "Invalid request." },
      { status: 400 }
    );
  }
}
