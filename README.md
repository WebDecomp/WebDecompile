<div align="center">

<img src="icon.png" alt="WebDecompile application icon" width="144" height="144">

# WebDecompile

### A desktop workspace for inspecting publicly accessible website resources.

[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-2563eb?style=for-the-badge)](#download)
[![Built with](https://img.shields.io/badge/built%20with-Electron-47848f?style=for-the-badge)](#technology)
[![License](https://img.shields.io/badge/license-MIT-16a34a?style=for-the-badge)](LICENSE)

[Website](https://webdecomp.github.io/WebDecompile/) · [Download](https://webdecomp.github.io/WebDecompile/website/download.html) · [Docs](https://webdecomp.github.io/WebDecompile/website/docs.html) · [FAQ](https://webdecomp.github.io/WebDecompile/website/faq.html) · [Changelog](https://webdecomp.github.io/WebDecompile/website/changelog.html) · [Account](https://webdecomp.github.io/WebDecompile/website/account.html) · [About](https://webdecomp.github.io/WebDecompile/website/about.html) · [Report an issue](https://github.com/WebDecomp/WebDecompile/issues)

</div>

---

## What is WebDecompile?

WebDecompile is a cross-platform desktop application by **WebDecomp** that gathers and organizes resources a website makes publicly available.

Provide a website URL and WebDecompile can inspect its accessible frontend: the HTML document, stylesheets, JavaScript files, images, fonts, and other linked assets it can retrieve. It can also identify Supabase project references that appear in the collected frontend code.

The goal is to make frontend inspection easier in one local workspace—not to magically recover a website's private backend or bypass its access controls.

## At a glance

| Capability | What it means |
| --- | --- |
| Website resource collection | Retrieves accessible frontend documents and linked assets. |
| Local inspection | Organizes retrieved resources into a project snapshot for review. |
| Supabase detection | Looks for Supabase project URLs and integration references in public frontend resources. |
| Authorized Supabase inspection | Attempts supported project-definition and Edge Function source retrieval when the configured server-side token has the required permissions. |
| Secret-like value filtering | Applies redaction to common secret-like strings found in retrieved text. |
| Network protections | Blocks local/private/reserved network destinations and validates redirects. |

## What can it access?

WebDecompile works with resources that are publicly reachable from the target website. Some additional Supabase inspection depends on separate authorization.

| Resource | Availability |
| --- | --- |
| Public HTML | <span>Supported</span> |
| Public CSS and JavaScript | <span>Supported</span> |
| Public images, fonts, and linked assets | <span>Supported</span> |
| Supabase URLs and references visible in frontend code | <span>Detectable</span> |
| Supabase project definitions and Edge Function source | Requires a valid, sufficiently privileged server-side Management API token |
| Private database records and storage objects | Not retrieved |
| Authentication users, passwords, or private credentials | Not retrieved |
| Private server-side application source | Cannot be reconstructed from public frontend files |
| Login-protected resources | Not bypassed |

**Important:** A Supabase project URL or publishable/anonymous key is not administrative access. WebDecompile does not use those public frontend values to gain access to private project data. If the configured Management API token cannot access a resource, that resource is reported as unavailable rather than bypassed.

## Download

Get the current platform installer from the official [WebDecompile download page](https://webdecomp.github.io/WebDecompile/website/download.html).

The desktop build workflow creates a Windows installer and uploads it as a GitHub Actions artifact. A successful workflow run does not automatically mean a GitHub Release has been published.

## Getting started

### Use the desktop app

1. Install and open WebDecompile.
2. Enter the URL of a website you own or are authorized to inspect.
3. Start the inspection.
4. Review the resources WebDecompile was able to retrieve.
5. Save or export the resulting inspection data using the options available in the app.

The amount of content collected depends on what the website makes publicly accessible, its network behavior, and applicable access restrictions.

### Run from source

**Requirements**
- Node.js
- npm
- Windows, macOS or Linux for building the matching installer

Clone the repository and install dependencies:

```bash
git clone https://github.com/WebDecomp/WebDecompile.git
cd WebDecompile
npm install
```

Start the Electron application:

```bash
npm start
```

Build the Windows installer:

```bash
npm run dist:win\n\n# macOS\nnpm run dist:mac\n\n# Linux\nnpm run dist:linux
```

The installer output is written to the `dist/` directory.

## How Supabase inspection works

WebDecompile first identifies Supabase references that are present in the public frontend resources. Where the backend has been configured with a server-side Supabase Management API token, it can then attempt supported inspection requests against the referenced project.

- The token stays on the backend; it should never be placed in the desktop renderer or committed to this repository.
- The token must belong to an account with permission to inspect the target project.
- The result is limited by the permissions of that token and the Management API capabilities available.
- Missing permission or unsupported API access means the requested information is unavailable.
- Detecting a Supabase URL does not mean WebDecompile has access to that project's private data.

## Security and responsible use

Use WebDecompile only on websites you own or have explicit permission to inspect. A resource being publicly reachable does not automatically give you permission to copy, republish, or sell it.

WebDecompile is designed for public frontend inspection. It is not intended to:
- bypass authentication, authorization, or other access controls;
- retrieve private database rows or account records;
- extract passwords, private keys, or other credentials;
- recover private server-side source code that was never sent to the browser.

Review the target website's terms and applicable laws before collecting or reusing its resources. If you discover a security issue, report it responsibly to the site owner.

Read the project's policies:
- [Terms of Service](https://webdecomp.github.io/WebDecompile/website/terms.html)
- [Privacy Policy](https://webdecomp.github.io/WebDecompile/website/privacy.html)
- [No Sell Rule](https://webdecomp.github.io/WebDecompile/website/no-sell-rule.html)

## Technology

- **Electron** — desktop application framework
- **Node.js** — application runtime and backend-side processing
- **Cheerio** — HTML parsing
- **Archiver** — archive creation
- **ipaddr.js** — IP address parsing and network-destination checks
- **electron-builder** — Windows installer packaging

## Repository layout

```text
WebDecompile/
├── app/
│   ├── main.cjs          # Electron main process
│   ├── preload.cjs       # Secure renderer bridge
│   └── renderer.js       # Application interface logic
├── assets/               # App artwork and icons
├── scripts/              # Build helper scripts
├── website/              # Public website and policy pages
├── .github/workflows/    # GitHub Actions workflows
├── index.html            # Repository website entry page
├── icon.png              # App icon shown above
├── package.json
└── README.md
```

## Contributing

Bug reports and improvement suggestions are welcome. Before opening an issue, check whether it has already been reported. When reporting a problem, include:
- the app version and Windows version;
- the steps needed to reproduce the issue;
- the expected behavior and what happened instead;
- relevant error messages, with tokens and other sensitive values removed.

Please do not submit real credentials, private project data, or website source code you do not have permission to share.

## License

WebDecompile is distributed under the [MIT License](LICENSE).

---

<div align="center">

**WebDecompile**  
A WebDecomp project

[Website](https://webdecomp.github.io/WebDecompile/) · [GitHub repository](https://github.com/WebDecomp/WebDecompile)

</div>
