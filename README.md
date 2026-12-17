<div align="center">

<img src="icon.png" alt="WebDecompile icon" width="128" height="128">

# WebDecompile

**Inspect, collect, and organize publicly accessible website frontend resources.**

[Website](https://webdecomp.github.io/WebDecompile/) · [Download](https://webdecomp.github.io/WebDecompile/website/download.html) · [Terms](https://webdecomp.github.io/WebDecompile/website/terms.html) · [Privacy](https://webdecomp.github.io/WebDecompile/website/privacy.html)

</div>

---

## About

WebDecompile is a Windows desktop application from **WebDecomp**. Enter a website URL to collect resources that the website makes publicly accessible, then organize the results into a local inspection project.

WebDecompile is intended for inspecting the public-facing frontend of websites you own or are authorized to examine. It is not a tool for bypassing authentication or recovering private server-side source code.

## Features

- **Frontend collection** — retrieve publicly accessible HTML, CSS, JavaScript, images, fonts, and linked assets.
- **Website inspection** — organize collected resources into a structured local snapshot.
- **Supabase reference detection** — identify Supabase project URLs and client integration references present in public frontend resources.
- **Authorized Supabase inspection** — when the configured server-side Management API token has permission, the backend can attempt to retrieve supported project definitions and Edge Function source. Access is not bypassed if permission is missing.
- **Secret-like value redaction** — redact common secret-looking values and JWT-shaped tokens from retrieved text.
- **Export tools** — save inspection results, reports, and collected resources for local review.
- **Network safeguards** — reject localhost, private, and reserved network destinations and validate redirects.

## What WebDecompile can and cannot inspect

| Resource | Availability |
| --- | --- |
| Public HTML, CSS, and JavaScript | Supported |
| Public images, fonts, and linked assets | Supported |
| Supabase references visible in frontend code | Supported |
| Supabase project definitions / Edge Function source | Depends on valid server-side authorization and supported API access |
| Private database rows, user accounts, or credentials | Not collected |
| Private server-side application source | Not recoverable from a public website |
| Resources protected by authentication or access controls | Not bypassed |

A public Supabase URL or publishable/anonymous key does not grant permission to access private project data. Supabase inspection is limited to what the configured backend token is authorized to access.

## Download

Get the Windows build from the [WebDecompile download page](https://webdecomp.github.io/WebDecompile/website/download.html).

Build artifacts are produced by the repository's **Build WebDecompile** GitHub Actions workflow. The workflow uploads the installer as an artifact; it does not automatically publish a GitHub Release.

## Run from source

### Requirements

- Node.js 22 or newer
- npm
- Windows for building the Windows installer

### Install dependencies

```bash
npm install
```

### Start the desktop application

```bash
npm start
```

### Build the Windows installer

```bash
npm run dist:win
```

The installer is generated in the `dist/` directory.

## Project structure

```text
.
├── app/                  # Electron main, preload, and renderer files
├── assets/               # Application and organization artwork
├── scripts/              # Build helper scripts
├── website/              # Website pages, styles, and static assets
├── .github/workflows/    # Desktop build workflow
├── icon.png              # Repository / README icon
├── index.html            # Root website entry page
├── package.json
└── README.md
```

## Security and responsible use

Only inspect websites that you own or have explicit permission to examine. Public availability does not grant permission to copy, redistribute, or republish a site's code or assets.

WebDecompile does not attempt to extract passwords, private keys, private database contents, authentication records, or other secrets. Do not use the application to access systems without authorization. Report security issues responsibly to the affected owner.

## Website and policies

- [WebDecompile website](https://webdecomp.github.io/WebDecompile/)
- [Terms of Service](https://webdecomp.github.io/WebDecompile/website/terms.html)
- [Privacy Policy](https://webdecomp.github.io/WebDecompile/website/privacy.html)
- [No Sell Rule](https://webdecomp.github.io/WebDecompile/website/no-sell-rule.html)
- [About WebDecomp](https://webdecomp.github.io/WebDecompile/website/about.html)

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.

---

<div align="center">

**WebDecompile** · A product by **WebDecomp**

</div>
