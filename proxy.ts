import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { auth } from "@/lib/auth";

type UserWithRole = { role?: string };

export async function proxy(request: NextRequest) {
  const sessionCookie = getSessionCookie(request);

  if (!sessionCookie) {
    return NextResponse.redirect(new URL("/authentication", request.url));
  }

  const session = await auth.api.getSession({
    headers: request.headers
  });

  const user = session?.user as UserWithRole;
  
  if (!user) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  if (user.role !== "admin") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
