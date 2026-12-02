import { NextResponse, type NextRequest } from "next/server";
import { getServerSupabase } from "@/lib/supabase-server";

// Where a locked account lands. A page cannot clear the login cookie, but a
// route can: it signs the person out and sends them to the login page.
export async function GET(request: NextRequest) {
  const supabase = await getServerSupabase();
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL("/login?notice=locked", request.nextUrl.origin));
}
