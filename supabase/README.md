# WebDecompile Supabase backend

This repository is configured for the Supabase project WebDecompile (hcgsfzlqvuvqqohjnquy).

## What the backend exports

The deployed Edge Function webdecompile-inspect uses the Supabase Management API to retrieve:
- User-defined database table definitions, columns, constraints and RLS state.
- User-defined PostgreSQL functions and procedures.
- Views, policies, triggers and enum types.
- Existing Supabase Edge Function metadata and source files.

It exports definitions only. It does not export table rows, Auth users, credentials, secrets, or private data. System schemas such as auth, storage, vault, pg_catalog, and pgbouncer are excluded.

## One-time setup

The Edge Function is already deployed. It needs two secrets before the desktop app can use it:

1. Open the Supabase Dashboard and select the WebDecompile project.
2. Go to Edge Functions > Secrets.
3. Add WEBDECOMPILE_SUPABASE_ACCESS_TOKEN. Use a Supabase Personal Access Token with read permission for this project's database and Edge Functions Management API.
4. Add WEBDECOMPILE_ADMIN_KEY. Set a long, random value of at least 32 characters. This is the key you enter in the desktop app.
5. Save the secrets. Do not put either value in GitHub, source files, or the desktop application's code.

The Personal Access Token stays in Supabase's server-side function environment. The desktop application only sends the separate WebDecompile admin key to the Edge Function. The app does not store that key.

## Desktop use

Open WebDecompile, find the Supabase Backend / WebDecompile panel, enter the admin key you configured, and choose Inspect Supabase. The export is saved under your Downloads folder in a WebDecompile-Supabase-* directory.

## API note

Database SQL export uses Supabase's experimental/beta Management API query endpoint. Supabase may change this endpoint. If it is unavailable or the token lacks permissions, the app reports the error rather than attempting to bypass access controls.

## Function authentication

The function has platform JWT verification disabled because it uses its own constant-time comparison against WEBDECOMPILE_ADMIN_KEY. Keep this secret private and rotate it if it is ever exposed.