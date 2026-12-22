import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";

import { secureCookiesEnabled } from "@/lib/auth";
import { buildGithubAuthorizeUrl, githubCallbackUrl, isGithubOAuthEnabled } from "@/lib/github-oauth";
import { getAppUrl } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const appUrl = getAppUrl(request);
  if (!isGithubOAuthEnabled()) {
    return NextResponse.redirect(new URL("/login?error=github_not_configured", appUrl));
  }
  const state = randomBytes(32).toString("base64url");
  const url = buildGithubAuthorizeUrl({
    clientId: process.env.GITHUB_CLIENT_ID as string,
    redirectUri: githubCallbackUrl(appUrl),
    state,
  });
  const response = NextResponse.redirect(url);
  response.cookies.set("skilldesk_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookiesEnabled(),
    path: "/",
    maxAge: 600,
  });
  return response;
}
