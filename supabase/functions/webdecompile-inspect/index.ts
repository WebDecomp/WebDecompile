const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: cors });
}
function equalSecret(a: string, b: string) {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}
function redact(value: unknown): unknown {
  if (typeof value === "string") return value
    .replace(/(?:([A-Za-z0-9_-]*(?:secret|password|access[_-]?token|api[_-]?key|private[_-]?key|service[_-]?role)[A-Za-z0-9_-]*)(["'\s:=]+))[A-Za-z0-9_./+=-]{8,}/gi, "$1[REDACTED]")
    .replace(/\beyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, "[REDACTED_TOKEN]")
    .replace(/\b(sb_secret_[A-Za-z0-9_-]+|sbp_[A-Za-z0-9_-]{20,})\b/g, "[REDACTED_KEY]")
    .replace(/\b(?:sk_(?:live|test)_[A-Za-z0-9]{12,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|xox[baprs]-[A-Za-z0-9-]{20,}|AKIA[0-9A-Z]{16})\b/g, "[REDACTED_CREDENTIAL]")
    .replace(/\b(Bearer\s+)[A-Za-z0-9._~+/-]{20,}/gi, "$1[REDACTED]")
    .replace(/:\/\/([^:/\s]+):([^@/\s]+)@/g, "://$1:[REDACTED]@");
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>))
      out[key] = /^(password|.*secret.*|.*token.*|.*api[_-]?key.*|.*private[_-]?key.*|.*service[_-]?role.*)$/i.test(key) ? "[REDACTED]" : redact(val);
    return out;
  }
  return value;
}
const EXPORT_SQL = [
"select jsonb_build_object(",
" 'tables', coalesce((select jsonb_agg(jsonb_build_object(",
"  'schema', n.nspname, 'name', c.relname, 'rls_enabled', c.relrowsecurity,",
"  'columns', coalesce((select jsonb_agg(jsonb_build_object(",
"   'name', a.attname, 'type', format_type(a.atttypid, a.atttypmod), 'not_null', a.attnotnull,",
"   'default', pg_get_expr(ad.adbin, ad.adrelid), 'identity', a.attidentity, 'generated', a.attgenerated",
"  ) order by a.attnum) from pg_attribute a left join pg_attrdef ad on ad.adrelid=a.attrelid and ad.adnum=a.attnum",
"   where a.attrelid=c.oid and a.attnum>0 and not a.attisdropped), '[]'::jsonb),",
"  'constraints', coalesce((select jsonb_agg(jsonb_build_object('name',con.conname,'definition',pg_get_constraintdef(con.oid)) order by con.conname)",
"   from pg_constraint con where con.conrelid=c.oid), '[]'::jsonb)",
" ) order by n.nspname,c.relname) from pg_class c join pg_namespace n on n.oid=c.relnamespace",
" where c.relkind in ('r','p') and n.nspname not in ('pg_catalog','information_schema','auth','storage','vault','extensions','realtime','graphql','graphql_public','net','cron','pgbouncer','supabase_migrations') and n.nspname not like 'pg_%'), '[]'::jsonb),",
" 'functions', coalesce((select jsonb_agg(jsonb_build_object('schema',n.nspname,'name',p.proname,'arguments',pg_get_function_identity_arguments(p.oid),'returns',pg_get_function_result(p.oid),'security_definer',p.prosecdef,'definition',pg_get_functiondef(p.oid)) order by n.nspname,p.proname)",
"  from pg_proc p join pg_namespace n on n.oid=p.pronamespace where p.prokind in ('f','p')",
"  and n.nspname not in ('pg_catalog','information_schema','auth','storage','vault','extensions','realtime','graphql','graphql_public','net','cron','pgbouncer','supabase_migrations') and n.nspname not like 'pg_%'), '[]'::jsonb),",
" 'views', coalesce((select jsonb_agg(jsonb_build_object('schema',schemaname,'name',viewname,'definition',definition) order by schemaname,viewname) from pg_views",
"  where schemaname not in ('pg_catalog','information_schema','auth','storage','vault','extensions','realtime','graphql','graphql_public','net','cron','pgbouncer','supabase_migrations') and schemaname not like 'pg_%'), '[]'::jsonb),",
" 'policies', coalesce((select jsonb_agg(jsonb_build_object('schema',schemaname,'table',tablename,'name',policyname,'permissive',permissive,'roles',roles,'command',cmd,'using',qual,'with_check',with_check) order by schemaname,tablename,policyname) from pg_policies",
"  where schemaname not in ('pg_catalog','information_schema','auth','storage','vault','extensions','realtime','graphql','graphql_public','net','cron','pgbouncer','supabase_migrations') and schemaname not like 'pg_%'), '[]'::jsonb),",
" 'triggers', coalesce((select jsonb_agg(jsonb_build_object('schema',n.nspname,'table',c.relname,'name',t.tgname,'definition',pg_get_triggerdef(t.oid)) order by n.nspname,c.relname,t.tgname)",
"  from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where not t.tgisinternal",
"  and n.nspname not in ('pg_catalog','information_schema','auth','storage','vault','extensions','realtime','graphql','graphql_public','net','cron','pgbouncer','supabase_migrations') and n.nspname not like 'pg_%'), '[]'::jsonb),",
" 'enums', coalesce((select jsonb_agg(jsonb_build_object('schema',n.nspname,'name',t.typname,'values',(select jsonb_agg(e.enumlabel order by e.enumsortorder) from pg_enum e where e.enumtypid=t.oid)) order by n.nspname,t.typname)",
"  from pg_type t join pg_namespace n on n.oid=t.typnamespace where t.typtype='e'",
"  and n.nspname not in ('pg_catalog','information_schema','auth','storage','vault','extensions','realtime','graphql','graphql_public','net','cron','pgbouncer','supabase_migrations') and n.nspname not like 'pg_%'), '[]'::jsonb)",
") as export;"
].join("\n");
function quoteIdent(value: string) { return '"' + value.replace(/"/g, '""') + '"'; }
function buildSql(schema: any) {
  const out = ["-- WebDecompile schema export", "-- Definitions only; no table rows or secrets.", ""];
  for (const t of schema.enums || []) {
    const vals = (t.values || []).map((v: string) => "'" + String(v).replace(/'/g, "''") + "'").join(", ");
    out.push("CREATE TYPE " + quoteIdent(t.schema) + "." + quoteIdent(t.name) + " AS ENUM (" + vals + ");");
  }
  for (const t of schema.tables || []) {
    const cols = (t.columns || []).map((c: any) => {
      let line = "  " + quoteIdent(c.name) + " " + c.type;
      if (c.identity === "a") line += " GENERATED ALWAYS AS IDENTITY";
      else if (c.identity === "d") line += " GENERATED BY DEFAULT AS IDENTITY";
      else if (c.generated && c.default) line += " GENERATED ALWAYS AS (" + c.default + ") STORED";
      else if (c.default) line += " DEFAULT " + c.default;
      if (c.not_null) line += " NOT NULL";
      return line;
    });
    for (const c of t.constraints || []) cols.push("  CONSTRAINT " + quoteIdent(c.name) + " " + c.definition);
    out.push("CREATE TABLE " + quoteIdent(t.schema) + "." + quoteIdent(t.name) + " (\n" + cols.join(",\n") + "\n);");
    if (t.rls_enabled) out.push("ALTER TABLE " + quoteIdent(t.schema) + "." + quoteIdent(t.name) + " ENABLE ROW LEVEL SECURITY;");
  }
  for (const v of schema.views || []) out.push("CREATE OR REPLACE VIEW " + quoteIdent(v.schema) + "." + quoteIdent(v.name) + " AS\n" + v.definition + ";");
  for (const f of schema.functions || []) out.push(f.definition);
  for (const t of schema.triggers || []) out.push(t.definition + ";");
  for (const p of schema.policies || []) {
    const roles = (p.roles || []).map((r: string) => r === "public" ? "PUBLIC" : quoteIdent(r)).join(", ");
    let sql = "CREATE POLICY " + quoteIdent(p.name) + " ON " + quoteIdent(p.schema) + "." + quoteIdent(p.table) +
      " AS " + (p.permissive === "PERMISSIVE" ? "PERMISSIVE" : "RESTRICTIVE") +
      " FOR " + p.command + " TO " + (roles || "PUBLIC");
    if (p.using) sql += " USING (" + p.using + ")";
    if (p.with_check) sql += " WITH CHECK (" + p.with_check + ")";
    out.push(sql + ";");
  }
  return out.join("\n\n") + "\n";
}
async function management(apiRoot: string, path: string, token: string, init: RequestInit = {}) {
  const response = await fetch(apiRoot + path, {
    ...init,
    headers: { "Authorization": "Bearer " + token, "Content-Type": "application/json", ...(init.headers || {}) },
    signal: AbortSignal.timeout(45000),
  });
  const body = await response.text();
  if (!response.ok) throw new Error("Supabase Management API " + response.status + ": " + body.slice(0, 400));
  if (!body) return null;
  try { return JSON.parse(body); } catch { return body; }
}
function extractFiles(payload: any) {
  if (typeof payload === "string") return [{ name: "index.ts", content: payload }];
  const raw = payload?.files ?? payload?.body?.files ?? payload?.source_files;
  if (Array.isArray(raw)) return raw.map((f: any) => ({ name: f.name || f.path || "index.ts", content: f.content || f.text || "" }));
  if (raw && typeof raw === "object") return Object.entries(raw).map(([name, content]) => ({ name, content: typeof content === "string" ? content : JSON.stringify(content, null, 2) }));
  const content = payload?.content ?? payload?.body ?? payload?.source ?? payload?.code;
  if (typeof content === "string") return [{ name: "index.ts", content }];
  return [{ name: "function-response.json", content: JSON.stringify(payload, null, 2) }];
}
const requestBuckets = new Map<string, { start: number; count: number }>();

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  const accessToken = Deno.env.get("WEBDECOMPILE_SUPABASE_ACCESS_TOKEN") || Deno.env.get("SUPABASE_ACCESS_TOKEN") || Deno.env.get("SUPABASE_MANAGEMENT_API_TOKEN") || "";
  if (!accessToken) return json({ error: "The WebDecompile backend Supabase access token is not configured." }, 503);
  const forwarded = req.headers.get("x-forwarded-for") || "unknown";
  const clientIp = forwarded.split(",")[0].trim();
  const now = Date.now();
  const bucket = requestBuckets.get(clientIp) || { start: now, count: 0 };
  if (now - bucket.start > 60_000) { bucket.start = now; bucket.count = 0; }
  bucket.count++;
  requestBuckets.set(clientIp, bucket);
  if (bucket.count > 8) return json({ error: "Inspection rate limit reached. Try again in one minute." }, 429);
  try {
    const body = await req.json().catch(() => ({}));
    const projectUrl = new URL(String(body.projectUrl || ""));
    const projectMatch = projectUrl.hostname.match(/^([a-z0-9]{20})\.supabase\.co$/i);
    if (!projectMatch || !["https:", "http:"].includes(projectUrl.protocol) || projectUrl.username || projectUrl.password)
      return json({ error: "A standard Supabase project URL is required." }, 400);
    const projectRef = projectMatch[1];
    const apiRoot = "https://api.supabase.com/v1/projects/" + projectRef;
    const rawDb = await management(apiRoot, "/database/query", accessToken, { method: "POST", body: JSON.stringify({ query: EXPORT_SQL, read_only: true }) });
    let database = rawDb;
    if (rawDb?.result && typeof rawDb.result === "string") { try { database = JSON.parse(rawDb.result); } catch {} }
    if (Array.isArray(database)) database = database[0] || {};
    const schema = database?.export ?? database?.data?.[0]?.export ?? database;
    const rawList = await management(apiRoot, "/functions", accessToken);
    const items = Array.isArray(rawList) ? rawList : (rawList?.functions || []);
    const edgeFunctions: any[] = [], unavailableFunctions: any[] = [];
    for (const item of items) {
      const slug = String(item.slug || item.name || "");
      if (!slug || !/^[a-z0-9-]+$/i.test(slug)) continue;
      try {
        const body = await management(apiRoot, "/functions/" + encodeURIComponent(slug) + "/body", accessToken);
        edgeFunctions.push({ slug, metadata: redact(item), files: redact(extractFiles(body)) });
      } catch (error) { unavailableFunctions.push({ slug, error: String(error).slice(0, 300) }); }
    }
    const safeSchema = redact(schema);
    return json({
      project: { ref: projectRef, url: projectUrl.origin },
      inspectedAt: new Date().toISOString(),
      database: safeSchema,
      schemaSql: redact(buildSql(safeSchema)),
      edgeFunctions,
      unavailableFunctions,
      note: "Schema definitions and Edge Function source only. No table rows, credentials, or secret values are exported."
    });
  } catch (error) { return json({ error: String(error).slice(0, 1000) }, 502); }
});