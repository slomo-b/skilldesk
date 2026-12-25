import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { secureCookiesEnabled, sessionCookieFor } from "@/lib/auth";
import { exchangeGithubCode, fetchGithubProfile, githubCallbackUrl, isGithubOAuthEnabled, signInWithGithub } from "@/lib/github-oauth";
import { clientIp, getAppUrl } from "@/lib/http";

export const dynamic = "force-dynamic";

function clearStateCookie(response: NextResponse) {
  response.cookies.set("skilldesk_oauth_state", "", {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookiesEnabled(),
    path: "/",
    maxAge: 0,
  });
}

export async function GET(request: Request) {
  const appUrl = getAppUrl(request);
  const url = new URL(request.url);
  const fail = (code: string) => {
    const response = NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(code)}`, appUrl));
    clearStateCookie(response);
    return response;
  };

  if (url.searchParams.get("error")) return fail("github_denied");
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookieStore = await cookies();
  const savedState = cookieStore.get("skilldesk_oauth_state")?.value;
  if (!code || !state || !savedState) return fail("github_state");
  const stateBuf = Buffer.from(state);
  const savedBuf = Buffer.from(savedState);
  if (stateBuf.length !== savedBuf.length || !timingSafeEqual(stateBuf, savedBuf)) return fail("github_state");
  if (!isGithubOAuthEnabled()) return fail("github_not_configured");

  try {
    const accessToken = await exchangeGithubCode({ code, redirectUri: githubCallbackUrl(appUrl) });
    const profile = await fetchGithubProfile(accessToken);
    const result = await signInWithGithub(profile, { signupEnabled: process.env.SIGNUP_ENABLED !== "false", ip: clientIp(request) });
    if (!result.ok) return fail(result.code);

    const cookie = sessionCookieFor(result.user);
    const response = NextResponse.redirect(new URL("/console", appUrl));
    response.cookies.set(cookie.name, cookie.value, cookie.options);
    clearStateCookie(response);
    return response;
  } catch (error) {
    console.error("GitHub OAuth failed", error instanceof Error ? error.message : error);
    return fail("github_failed");
  }
}
