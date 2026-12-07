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

  const { data: targetUser, error: lookupError } =
    await adminClient.auth.admin.getUserById(userData.user.id);

  if (lookupError || !targetUser.user) {
    return NextResponse.json(
      { error: "Could not verify your staff account." },
      { status: 404 }
    );
  }

  if (targetUser.user.app_metadata?.must_change_password !== true) {
    return NextResponse.json(
      { error: "No temporary password change is pending." },
      { status: 400 }
    );
  }

  const { error: updateError } =
    await adminClient.auth.admin.updateUserById(userData.user.id, {
      app_metadata: {
        ...targetUser.user.app_metadata,
        must_change_password: false,
      },
    });

  if (updateError) {
    return NextResponse.json(
      { error: "Could not complete the password change." },
      { status: 500 }
    );
  }

  const { data: verifiedUser, error: verifyError } =
    await adminClient.auth.admin.getUserById(userData.user.id);

  if (
    verifyError ||
    !verifiedUser.user ||
    verifiedUser.user.app_metadata?.must_change_password === true
  ) {
    return NextResponse.json(
      { error: "Supabase did not clear the temporary-password requirement. Please contact your administrator." },
      { status: 500 }
    );
  }

  return NextResponse.json({ message: "Password change completed." });
}
