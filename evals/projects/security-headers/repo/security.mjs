export function applySecurityHeaders(res) {
  // BUG: only removes the powered-by header; security headers are missing
  res.removeHeader("X-Powered-By");
  return res;
}
