// Security headers, shared by the static site (dist/_headers, written at build), the functions and the
// local preview, so all three behave the same. Follows the OWASP Secure Headers list.
// The page has no inline scripts or styles, so the policy can be 'self' only, with no hashes.

/** For HTML pages: everything from this site, nothing else. */
export const PAGE_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
].join("; ");

/** For JSON answers from the API: they never need to load anything. */
export const API_CSP = "default-src 'none'; frame-ancestors 'none'";

export const SECURITY_HEADERS: Record<string, string> = {
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  // Share links are private-ish: keep their address out of the Referer header on outgoing links.
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=(), clipboard-write=(self)",
  // Cross-Origin-Opener-Policy is left out on purpose: it stops Lighthouse from recording a page load
  // (NO_NAVSTART), and the app opens no other windows and cannot be framed, so it would add little.
  "Cross-Origin-Resource-Policy": "same-origin",
};

/** Headers for a page (csp = PAGE_CSP) or an API answer (csp = API_CSP). */
export function securityHeaders(csp: string): Record<string, string> {
  return { ...SECURITY_HEADERS, "Content-Security-Policy": csp };
}

/** The dist/_headers file Netlify reads for the static site. */
export function headersFile(): string {
  const lines = ["/*", ...Object.entries(securityHeaders(PAGE_CSP)).map(([k, v]) => `  ${k}: ${v}`)];
  lines.push("", "/assets/*", "  Cache-Control: public, max-age=31536000, immutable", "");
  return lines.join("\n");
}
