// Minimal Microsoft Graph client using the OAuth2 client-credentials flow (app-only).
// Needs an Entra ID app registration with an application permission on SharePoint
// (Sites.Selected + a per-site grant, or Sites.ReadWrite.All).

const GRAPH_BASE = "https://graph.microsoft.com/v1.0";

type CachedToken = { value: string; expiresAt: number };
let cachedToken: CachedToken | null = null;

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

async function getAccessToken(): Promise<string> {
  // Reuse the token until one minute before it expires.
  if (cachedToken && Date.now() < cachedToken.expiresAt - 60_000) {
    return cachedToken.value;
  }

  const tenantId = requireEnv("AZURE_TENANT_ID");
  const response = await fetch(`https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: requireEnv("AZURE_CLIENT_ID"),
      client_secret: requireEnv("AZURE_CLIENT_SECRET"),
      scope: "https://graph.microsoft.com/.default",
      grant_type: "client_credentials",
    }),
  });

  const json = await response.json();
  if (!response.ok) {
    // AADSTS7000222: the client secret has expired. Make this unmistakable in the logs.
    if (Array.isArray(json.error_codes) && json.error_codes.includes(7000222)) {
      throw new Error(
        "Entra ID client secret has EXPIRED: create a new one under App registration > Certificates & secrets, " +
          "update AZURE_CLIENT_SECRET and the AZURE_CLIENT_SECRET_EXPIRES repo variable.",
      );
    }
    throw new Error(`Entra ID token request failed: ${json.error_description ?? json.error ?? response.status}`);
  }

  cachedToken = { value: json.access_token, expiresAt: Date.now() + json.expires_in * 1000 };
  return cachedToken.value;
}

export async function graphRequest<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = await getAccessToken();
  const response = await fetch(`${GRAPH_BASE}${path}`, {
    method: init.method ?? "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Graph ${init.method ?? "GET"} ${path} failed: ${response.status} ${text}`);
  }

  if (response.status === 204) return undefined as T; // e.g. DELETE
  return response.json() as Promise<T>;
}

// Graph path of the configured SharePoint list, e.g.
// /sites/contoso.sharepoint.com:/sites/Booking:/lists/DJ%20Registrations
export function sharePointListPath(): string {
  // Accept "contoso.sharepoint.com" or a pasted URL like "https://contoso.sharepoint.com/sites/Booking".
  const hostname = requireEnv("SHAREPOINT_HOSTNAME").trim().replace(/^https?:\/\//i, "").split("/")[0];
  const sitePath = requireEnv("SHAREPOINT_SITE_PATH").trim().replace(/^https?:\/\/[^/]+/i, "").replace(/^\/+|\/+$/g, ""); // sites/Booking
  const list = encodeURIComponent(requireEnv("SHAREPOINT_LIST")); // list display name or GUID
  return `/sites/${hostname}:/${sitePath}:/lists/${list}`;
}

// Test helper.
export function resetTokenCache() {
  cachedToken = null;
}
