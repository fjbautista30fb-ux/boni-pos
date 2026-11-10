import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { dashboardPathForRole } from "@/lib/auth/redirect";

// const supabaseUrl = process.env.SUPABASE_URL;
// const supabaseKey = process.env.SUPABASE_PUBLISHABLE_KEY;
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

function redirectWithCookies(
  request: NextRequest,
  pathname: string,
  supabaseResponse: NextResponse,
) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  const redirectResponse = NextResponse.redirect(url);
  supabaseResponse.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie.name, cookie.value);
  });
  supabaseResponse.headers.forEach((value, key) => {
    if (key.toLowerCase() === "set-cookie") return;
    redirectResponse.headers.set(key, value);
  });
  return redirectResponse;
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(supabaseUrl!, supabaseKey!, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
        if (headers) {
          Object.entries(headers).forEach(([key, value]) =>
            supabaseResponse.headers.set(key, value),
          );
        }
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const userId = typeof claims?.sub === "string" ? claims.sub : null;

  const pathname = request.nextUrl.pathname;
  const isLogin = pathname === "/login" || pathname.startsWith("/login/");
  const isSellerArea =
    pathname === "/seller" || pathname.startsWith("/seller/");
  const isAdminArea = pathname === "/admin" || pathname.startsWith("/admin/");
  const isProtected = isSellerArea || isAdminArea;

  if (!userId) {
    if (isProtected) {
      return redirectWithCookies(request, "/login", supabaseResponse);
    }
    return supabaseResponse;
  }

  const { data: profile } = await supabase
    .from("user")
    .select("role, is_active, status")
    .eq("uuid", userId)
    .single();

  // Signed up but not approved yet (or rejected): only the /pending notice.
  if (profile && profile.status !== "approved") {
    if (isProtected || pathname === "/") {
      return redirectWithCookies(request, "/pending", supabaseResponse);
    }
    return supabaseResponse;
  }

  const role = profile?.role as string | undefined;
  const isActive = profile?.is_active === true;
  const dashboard = role ? dashboardPathForRole(role) : null;

  if (!profile || !isActive || !dashboard) {
    // Allow /login through so the client can sign out and show an error.
    if (isProtected) {
      return redirectWithCookies(request, "/login", supabaseResponse);
    }
    return supabaseResponse;
  }

  const isSignup = pathname === "/signup" || pathname.startsWith("/signup/");

  if (isLogin || isSignup || pathname === "/") {
    return redirectWithCookies(request, dashboard, supabaseResponse);
  }

  if (isAdminArea && role === "seller") {
    return redirectWithCookies(request, dashboard, supabaseResponse);
  }

  if (isSellerArea && role === "admin") {
    return redirectWithCookies(request, dashboard, supabaseResponse);
  }

  return supabaseResponse;
}
