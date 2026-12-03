import path from "node:path";
import dotenv from "dotenv";

dotenv.config({ path: path.resolve(process.cwd(), ".env.test") });

const PRODUCTION_PROJECT_REF = "hhavjnfgedskwomdbpsj";

export function getE2EEnvironment() {
  const supabaseUrl = process.env.E2E_SUPABASE_URL;
  const anonKey = process.env.E2E_SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.E2E_SUPABASE_SERVICE_ROLE_KEY;
  const projectRef = process.env.E2E_SUPABASE_PROJECT_REF;
  const baseURL = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3000";

  const missing = [
    ["E2E_SUPABASE_URL", supabaseUrl],
    ["E2E_SUPABASE_ANON_KEY", anonKey],
    ["E2E_SUPABASE_SERVICE_ROLE_KEY", serviceRoleKey],
    ["E2E_SUPABASE_PROJECT_REF", projectRef],
  ].filter(([, value]) => !value).map(([name]) => name);

  if (missing.length) {
    throw new Error(
      `E2E tests require an isolated Supabase project. Configure ${missing.join(", ")} in .env.test; production credentials are never used as defaults.`,
    );
  }

  if (process.env.E2E_ALLOW_DATABASE_MUTATIONS !== "true") {
    throw new Error(
      "E2E tests create and update test accounts and require E2E_ALLOW_DATABASE_MUTATIONS=true for an isolated test project.",
    );
  }

  const parsedSupabaseUrl = new URL(supabaseUrl!);
  const remoteProjectRef = parsedSupabaseUrl.hostname.endsWith(".supabase.co")
    ? parsedSupabaseUrl.hostname.split(".")[0]
    : null;

  if (
    projectRef === PRODUCTION_PROJECT_REF ||
    remoteProjectRef === PRODUCTION_PROJECT_REF
  ) {
    throw new Error("E2E tests are blocked from using the production Supabase project.");
  }

  if (remoteProjectRef && remoteProjectRef !== projectRef) {
    throw new Error(
      `E2E_SUPABASE_PROJECT_REF (${projectRef}) does not match E2E_SUPABASE_URL (${remoteProjectRef}).`,
    );
  }

  const parsedBaseURL = new URL(baseURL);
  if (!["localhost", "127.0.0.1", "::1"].includes(parsedBaseURL.hostname)) {
    throw new Error("Playwright must target a local web server; remote app URLs are not allowed.");
  }

  process.env.NEXT_PUBLIC_SUPABASE_URL = supabaseUrl;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = anonKey;
  process.env.SUPABASE_SERVICE_ROLE_KEY = serviceRoleKey;

  return { supabaseUrl, anonKey, serviceRoleKey, projectRef, baseURL };
}
