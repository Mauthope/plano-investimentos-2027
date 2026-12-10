const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function validateStrongPassword(password: string): string | null {
  if (password.length < 6) {
    return "A senha deve ter pelo menos 6 caracteres.";
  }
  if (password.length > 128) {
    return "A senha excede o limite de 128 caracteres.";
  }
  return null;
}

export interface OriginCheckHeaders {
  method: string;
  origin?: string | null;
  referer?: string | null;
  host?: string | null;
  forwardedHost?: string | null;
  secFetchSite?: string | null;
}

export function isSameOriginHeaders(params: OriginCheckHeaders): boolean {
  const method = params.method.toUpperCase();
  if (SAFE_METHODS.has(method)) {
    return true;
  }

  const secSite = params.secFetchSite?.trim().toLowerCase();
  if (
    secSite &&
    secSite !== "same-origin" &&
    secSite !== "same-site" &&
    secSite !== "none"
  ) {
    return false;
  }

  const expectedHost = (
    params.forwardedHost?.split(",")[0]?.trim() ||
    params.host?.trim() ||
    ""
  ).toLowerCase();

  if (params.origin) {
    if (!expectedHost) return false;
    try {
      const originHost = new URL(params.origin).host.toLowerCase();
      return originHost === expectedHost;
    } catch {
      return false;
    }
  }

  if (params.referer) {
    if (!expectedHost) return false;
    try {
      const refererHost = new URL(params.referer).host.toLowerCase();
      return refererHost === expectedHost;
    } catch {
      return false;
    }
  }

  return true;
}
