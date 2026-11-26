import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { config } from "../config";

let client: SupabaseClient | null = null;

if (config.SUPABASE_URL && config.SUPABASE_SERVICE_ROLE_KEY) {
  client = createClient(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

export function getSupabase(): SupabaseClient | null {
  return client;
}
