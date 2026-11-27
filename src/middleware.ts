import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { isPublicPath, requiredRoleForPath, roleHome } from "@/lib/auth/routes";

/**
 * First line of defense only (cheap, edge-safe, uses role from the signed JWT app_metadata).
 * The authoritative check is requirePrincipal()/authorize() on the server for every page and action.
 */
export async function middleware(request: NextRequest) {
  const { response, user } = await updateSession(request);
  const path = request.nextUrl.pathname;
  const redirect = (to: string) => {
    const r = NextResponse.redirect(new URL(to, request.url));
    response.cookies.getAll().forEach((c) => r.cookies.set(c)); // keep refreshed session cookies
    return r;
  };

  if (!user) {
    if (isPublicPath(path)) return response;
    const to = new URL("/login", request.url);
    if (path !== "/") to.searchParams.set("next", path);
    return redirect(to.pathname + to.search);
  }
  const role = user.app_metadata?.role;
  if (path === "/login") return redirect(roleHome(role));
  const owner = requiredRoleForPath(path);
  if (owner && owner !== role) return redirect("/forbidden");
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|ico|webp)$).*)"] };
