# WebDecompile

WebDecompile is a Windows desktop tool by WebDecomp for inspecting publicly accessible website frontend resources.

## Features
- Retrieve public HTML, CSS, JavaScript, images, fonts and linked assets.
- Identify visible Supabase project and client integration references.
- Inspect the connected WebDecompile Supabase project's database definitions and Edge Function source through a protected Supabase Edge Function.
- Redact common secret-like values and JWT-shaped tokens from retrieved text.
- Export a local folder, JSON/HTML reports and ZIP archive.
- Block localhost, private and reserved network destinations and validate redirects.

## Limitations and safe use
WebDecompile is not a server-side decompiler. It cannot recover server-side code, private repositories, credentials, private database contents or inaccessible resources. It does not bypass access controls. A public frontend key or project URL is not permission to access backend data. The Supabase backend export uses a server-side Management API token and a separate admin key; neither belongs in source control. Inspect only websites you own or are authorized to inspect. Public visibility does not grant redistribution rights.

## Development
Requires Node.js 22 and npm. Run npm install, then npm start.

## Windows build
Run the Build WebDecompile GitHub Actions workflow or run npm run dist:win. The installer is written to the dist directory and uploaded as a workflow artifact; no release is published automatically.

## Website
The static website is in website/. Website deployment is intentionally not configured in this repository; maintain your own Pages workflow.

## Legal
See website/terms.html, website/privacy.html and website/no-sell-rule.html.

## License
MIT. See LICENSE.