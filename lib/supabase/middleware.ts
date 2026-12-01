import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;

  // Public routes that don't need auth
  const isPublicRoute =
    path === "/" ||
    path.startsWith("/login") ||
    path.startsWith("/signup") ||
    path.startsWith("/forgot-password") ||
    path.startsWith("/reset-password") ||
    path === "/auth/confirm" ||
    path === "/auth/confirm/verify" ||
    path.startsWith("/widget") ||
    path.startsWith("/site") ||
    path.startsWith("/api/chat") ||
    path.startsWith("/api/widget") ||
    path.startsWith("/api/webhooks") ||
    path.startsWith("/api/calendar/callback") ||
    path.startsWith("/api/calendar/availability") ||
    path.startsWith("/api/calendar/book") ||
    path === "/api/signup" ||
    path.startsWith("/api/voice") ||
    path.startsWith("/api/sms") ||
    path.startsWith("/api/quote") ||
    path.startsWith("/pricing") ||
    path.startsWith("/tos") ||
    path.startsWith("/privacy") ||
    path === "/accessibility" ||
    path.startsWith("/api/cron") ||
    path.startsWith("/pay/") ||
    path.startsWith("/api/pay/") ||
    path.startsWith("/sign/") ||
    path.startsWith("/portal/") ||
    path.startsWith("/api/portal/") ||
    path.startsWith("/api/stripe-connect/webhook") ||
    (path === "/api/leads" && request.method === "POST");

  if (!user && !isPublicRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  if (user && (path === "/login" || path === "/signup")) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
