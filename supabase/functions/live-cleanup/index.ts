// RevelUp Live Wall cleanup: deletes Live Wall photos for good once they expire (5 minutes),
// are removed by a host, or were uploaded but never posted. Runs every minute (pg_cron).
import { createClient } from "jsr:@supabase/supabase-js@2";

Deno.serve(async () => {
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data, error } = await admin.rpc("live_expired_paths");
  if (error) return new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500 });
  const paths = (data || []) as string[];
  if (paths.length) {
    const { error: e2 } = await admin.storage.from("live").remove(paths);
    if (e2) return new Response(JSON.stringify({ ok: false, error: e2.message }), { status: 500 });
  }
  await admin.rpc("live_purge", { paths });
  return new Response(JSON.stringify({ ok: true, deleted: paths.length }), { headers: { "Content-Type": "application/json" } });
});
