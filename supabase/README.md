# WebDecompile Supabase backend

This is the backend used by the public WebDecompile desktop application.

## Automatic website workflow

1. A user enters a website URL in WebDecompile.
2. The desktop inspector downloads publicly accessible frontend resources.
3. It scans HTML, JavaScript, and CSS for Supabase project URLs.
4. For each detected project URL, it calls the WebDecompile Edge Function.
5. The Edge Function uses the existing server-side Supabase Management API access token to attempt a read-only schema export and retrieve Edge Function source.
6. Results are written into the website export under `supabase/<project-ref>/`.

Users do not enter a backend key or their own Supabase access token.

## What the backend attempts to export

- User-defined database tables, columns, constraints and RLS state.
- PostgreSQL functions and procedures.
- Views, policies, triggers and enum types.
- Supabase Edge Function metadata and source files.

It exports definitions only. It does not export table rows, Auth users, credentials, secret values, or private data. System schemas such as auth, storage, vault, pg_catalog, and pgbouncer are excluded.

## Authorization and limitations

The Edge Function uses the existing server-side token, read from `WEBDECOMPILE_SUPABASE_ACCESS_TOKEN`, `SUPABASE_ACCESS_TOKEN`, or `SUPABASE_MANAGEMENT_API_TOKEN`. Do not place this token in the desktop app, frontend, or GitHub source.

The token can inspect only Supabase projects that its owner is authorized to access. A public project URL or anon/publishable key does not grant Management API access to private SQL definitions or Edge Function source. If the token cannot access a detected project, WebDecompile records the backend error and continues the website export; it does not bypass project permissions.

The Edge Function has platform JWT verification disabled so the desktop application can call it automatically. It validates project URL format and applies a basic per-IP rate limit. The endpoint should be monitored for abuse.

## API note

Database SQL export uses Supabase's experimental/beta Management API query endpoint. If the endpoint is unavailable or the token lacks permission, the app reports the failure rather than attempting to bypass access controls.
