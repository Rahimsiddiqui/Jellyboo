# Jellyboo

Jellyboo is a local-first workspace of browser tools for working with images, PDFs, data, text, code, and media. It brings 87 utilities together in one responsive interface, with no account required.

**THIS IS A STUDENT PROJECT NOT ASSOCIATED WITH jellykit.org**

## Features

- **Images:** compress, resize, convert, rotate, crop, edit, sample colors, redact sensitive areas, build contact sheets, add watermarks, split and combine images, compare images, generate app icons, and inspect or remove metadata.
- **PDF:** merge, split, rotate, reorder and organize, annotate and sign, number pages, compare revisions, extract text and attachments, inspect metadata, page dimensions, and tagged structure, watermark, and export pages.
- **Data and developer tools:** convert and clean CSV, JSON, and YAML; format JSON; encode text; inspect JWTs; test regular expressions; compare text; and convert timestamps.
- **Text and design:** clean and transform text, preview Markdown and SVG, create color palettes and CSS effects, and check contrast.
- **Career, business, and social:** build résumé and cover letter layouts, prepare quotes, invoices, and receipts, and format social posts.
- **Files, utilities, security, and media:** inspect files, create and extract ZIP archives, convert units, generate QR codes and secure values, calculate checksums, inspect media, capture video frames, and trim audio.
- **Local file routing:** drop a supported file onto the workspace to open a relevant tool.
- **Offline-ready:** after the first successful online load, the production app caches its pages, tool modules, fonts, and PDF worker for offline use. Service workers require HTTPS, except on localhost.
- **English and Chinese**, light and dark themes, recent tools, and favorites.
- **Keyboard shortcuts:** `Ctrl/Cmd+K` opens search; `Ctrl/Cmd+O` opens a file.

## Privacy

Tools process file contents in the browser; Jellyboo does not upload files to a processing server. Preferences such as language, theme, sidebar state, recent tools, and favorites are saved in the current browser's local storage.

## Getting started

### Requirements

- Node.js `^20.19.0` or `>=22.12.0`
- npm

### Run locally

From the project directory:

```bash
npm ci
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000).

## Available scripts

| Command           | Description                                      |
| ----------------- | ------------------------------------------------ |
| `npm run dev`     | Start the local Vite development server.         |
| `npm run lint`    | Run the TypeScript check without emitting files. |
| `npm run build`   | Create the production build in `dist/`.          |
| `npm run preview` | Preview the production build locally.            |

## Project structure

```text
src/
  components/  Shared navigation, search, and dashboard UI
  data/        Tool catalog and translations
  tools/       Tool interfaces and workflows, grouped by category
  utils/       Browser helpers and reusable data, text, and calculation logic
  App.tsx      App state, navigation, and browser persistence
public/
  fonts/       Self-hosted font files and their licenses
```

The app is built with React, TypeScript, Vite, and Tailwind CSS. Tool URLs use the `/tools/<slug>` path format.

## Production build

Run `npm run build` to generate the static site in `dist/`. When deploying to a static host, configure it to serve `index.html` as the fallback for `/tools/*` routes so direct links and page refreshes work.
