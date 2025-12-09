import { NextResponse, type NextRequest } from "next/server"
import { getServerUser } from "@/lib/server-auth"

const IGNORED_PREFIXES = ["/_next", "/api", "/printer", "/auth", "/login", "/favicon.ico"]

const SUPERVISOR_PAGES = ["/users", "/rider-approvals", "/supervisor/collections", '/supervisor/scan']

const isIgnoredPath = (pathname: string) => {
  return IGNORED_PREFIXES.some((prefix) => pathname.startsWith(prefix))
}

const isAllowedSupervisorPath = (pathname: string) => {
  if (SUPERVISOR_PAGES.some((path) => pathname === path || pathname === `${path}/`)) {
    return true
  }

  if (pathname.startsWith("/users/")) {
    return true
  }

  if (pathname.startsWith("/rider-performance")) {
    return true
  }

  return false
}

const isRiderPath = (pathname: string) => {
  return pathname === "/rider" || pathname.startsWith("/rider/")
}

const isRiderLoginPath = (pathname: string) => {
  return pathname === "/rider/login" || pathname === "/rider/login/"
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (isIgnoredPath(pathname)) {
    return NextResponse.next()
  }

  const authData = await getServerUser()
  const user = authData?.user ?? null

  if (isRiderPath(pathname)) {
    if (isRiderLoginPath(pathname)) {
      return NextResponse.next()
    }

    if (user?.role !== "rider") {
      const redirectUrl = request.nextUrl.clone()
      redirectUrl.pathname = user ? "/dashboard" : "/rider/login"
      redirectUrl.search = ""
      return NextResponse.redirect(redirectUrl)
    }

    return NextResponse.next()
  }

  if (user?.role === "rider") {
    const redirectUrl = request.nextUrl.clone()
    redirectUrl.pathname = "/rider"
    redirectUrl.search = ""
    return NextResponse.redirect(redirectUrl)
  }

  if (user?.role === "supervisor" && !isAllowedSupervisorPath(pathname)) {
    const redirectUrl = request.nextUrl.clone()
    redirectUrl.pathname = "/users"
    redirectUrl.search = ""
    return NextResponse.redirect(redirectUrl)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
}
