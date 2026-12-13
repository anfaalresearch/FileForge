<div align="center">

# ⚡ FileForge

**High-performance, privacy-first Image & PDF Studio in your browser.**  
**No server uploads. No accounts. Zero tracking.**

[🌐 **Launch Live Studio**](https://anfaalresearch.github.io/FileForge/)

[![License: MIT](https://img.shields.io/badge/License-MIT-2563eb.svg)](#-license)
[![Zero Backend](https://img.shields.io/badge/Backend-None-10b981)](#-privacy--architecture)
[![Client-Side PDF](https://img.shields.io/badge/PDF_Engine-pdf--lib_%2B_pdf.js-e11d48)](#-pdf-suite)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-3b82f6.svg)](https://github.com/anfaalresearch/FileForge/pulls)

</div>

---

## 📖 Table of Contents

- [Overview](#-overview)
- [Image Suite](#-image-suite)
- [PDF Suite](#-pdf-suite)
- [Privacy & Architecture](#-privacy--architecture)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [Browser Support](#-browser-support)
- [Browser tests](#browser-tests)
- [License](#-license)

---

## 🔍 Overview

**FileForge** runs twelve image and PDF tools in your browser. Drop files on the home page to see compatible actions, or open the Studio to browse tools by name or category. Drag the slider in the featured compressor to compare two different encodings of the same photo.

The interface defaults to dark mode. The theme button switches between dark and light and remembers your choice when local storage is available.

---

## 🖼️ Image Suite

| Tool | Core Features & Capabilities | Supported Formats |
|---|---|---|
| **Image Converter** | Convert browser-readable images individually or in batches. Save as PNG, JPEG, WebP where supported, 24-bit BMP, 32 × 32 ICO, or SVG with an embedded image. Animated inputs generally export a single frame. | Inputs include PNG · JPG · WebP · GIF · BMP · ICO · SVG |
| **Image Resizer** | Set custom changeable pixel dimensions (e.g. `215 × 100`), lock/unlock aspect ratio, scale by percentage (10%–300%), and standard/social presets. | All browser-supported images |
| **Image Compressor** | Adjust JPEG or WebP quality or use lossless PNG. Compare the resulting image and file size with the original. | PNG · JPG · WEBP |
| **Image Size Reducer** | Set a size limit in KB or MB. The reducer searches quality settings and scales the image down as needed. | PNG · JPG · WEBP |
| **Image Cropper** | Interactive canvas cropping with presets (1:1, 16:9, 4:3, 9:16, 215:100), 90° rotation, and zoom. | All browser-supported images |
| **Image to PDF** | Compile multiple images into a single PDF with custom page orientation (portrait/landscape/auto), paper sizes (A4/Letter/Fit), and margins. | Images → PDF |
| **Metadata & EXIF Cleaner** | Check dimensions, size, type and modification date. Re-encode a decoded image as PNG or JPEG to discard the original metadata. | All image types |

---

## 📄 PDF Suite

| Tool | Core Features & Capabilities | Engine |
|---|---|---|
| **PDF Merger** | Combine multiple PDF documents into a single document with move-up and move-down controls and individual page counts. | `pdf-lib` |
| **PDF Compressor & Reducer** | Preserve text and graphics or rasterize selected scans at 72, 100 or 150 DPI. Unselected pages remain in order. Rasterization flattens text, forms and links on the processed pages. Keep the original PDF for interactive features and signatures. | `pdf.js` + `pdf-lib` |
| **PDF Editor & Annotator** | Stamp diagonal/horizontal watermarks, insert page numbering ("Page X of Y"), add custom text annotations, and draw/place electronic signatures. | `pdf-lib` + Canvas |
| **PDF Splitter & Extractor** | Interactive page thumbnail grid: extract selected pages to a new PDF, delete unwanted pages, or split all pages into separate PDFs in a ZIP archive. | `pdf.js` + `pdf-lib` + `JSZip` |
| **PDF to Images** | Convert every page of a PDF document into high-resolution PNG or JPEG images (150/200/300 DPI retina) with single or bulk ZIP downloads. | `pdf.js` + `JSZip` |

---

## 🔒 Privacy & Architecture

FileForge processes file contents on the device. There is no upload endpoint, account requirement or analytics script. The application loads code from the CDNs listed below on demand, so PDF and ZIP operations may need a network connection.

Selecting files on the home page uses a one-time IndexedDB transfer. The Studio consumes and deletes the record on arrival. If navigation is interrupted, the transfer expires after two minutes and is removed on the next Studio visit or transfer. Opening files directly in a tool skips this step.

---

## 🛠 Tech Stack

| Component | Technology |
|---|---|
| Interface | Semantic HTML5, CSS3 Custom Properties (Dark/Light modes), self-hosted Inter and system monospace fonts |
| Scripting | Vanilla JavaScript ES2020+ (Modular IIFE patterns, Web Workers, Canvas API) |
| PDF Generation & Manipulation | [pdf-lib 1.17.1](https://pdf-lib.js.org/) via cdnjs |
| PDF Page Rendering | [pdf.js 4.10.38](https://mozilla.github.io/pdf.js/) via jsDelivr |
| Archive Packaging | [JSZip 3.10.1](https://stuk.github.io/jszip/) via cdnjs |
| Routing | URL `?tool=` query parameter with `history.pushState` |

---

## 📁 Project Structure

```
FileForge/
├── index.html              # Clean product landing page & universal dropzone
├── tools.html              # Unified Studio workspace with sidebar navigation
├── assets/                 # Brand mark, Inter and compression samples
├── tests/studio.mjs        # Browser integration checks
├── README.md
│
├── css/
│   ├── style.css           # Shared styles and buttons
│   ├── home.css            # Landing page and comparison slider
│   ├── studio.css          # Studio controls and tool panels
│   └── responsive.css      # Responsive breakpoints (desktop, tablet, mobile)
│
└── js/
    ├── utils.js            # Shared helpers, encoders and file transfer
    ├── home.js             # File chooser, comparison and categories
    ├── theme.js            # Shared theme preference
    ├── studio.js           # On-demand libraries and drop zones
    ├── app.js              # Studio navigation, search and filters
    │
    ├── image-converter.js  # Format conversion (PNG, JPG, WEBP, ICO, SVG, BMP)
    ├── image-resizer.js    # Custom dimensions (215x100), aspect lock, presets
    ├── image-compressor.js # Visual quality slider & before/after compare
    ├── file-reducer.js     # Target file size compressor (KB/MB)
    ├── image-cropper.js    # Canvas crop, custom ratio, rotation, zoom
    ├── image-pdf.js        # Multi-image to PDF compilation
    ├── file-info.js        # Metadata inspection & EXIF privacy scrubber
    │
    ├── pdf-merger.js       # Combine multiple PDF documents
    ├── pdf-compressor.js   # Client-side PDF page downsampling & size reducer
    ├── pdf-editor.js       # Watermarking, numbering, text, & signature pad
    ├── pdf-splitter.js     # Page extraction, page deletion, & split to ZIP
    └── pdf-to-image.js     # PDF page rasterizer (PNG/JPEG) & ZIP export
```

---

## 🚀 Getting Started

The static site has no build step. Start a local server from the repository root for a consistent origin across pages.

```bash
git clone https://github.com/anfaalresearch/FileForge.git
cd FileForge
python3 -m http.server 8080 --bind 127.0.0.1
```

Open [FileForge locally](http://127.0.0.1:8080/). The application also supports direct links such as [PDF Merger](http://127.0.0.1:8080/tools.html?tool=pdfmerge).

## 🌐 Browser Support

Use a current browser with Canvas, IndexedDB, native dialogs, JavaScript modules and Web Workers. Available image formats depend on the browser. Large images and high-resolution PDF pages are limited by available device memory.

## Browser tests

The optional integration suite uses Node.js, Playwright and local fixtures. With the server running, run these commands in a second terminal from the repository root. The default target is installed Google Chrome.

```bash
npm install --no-save --no-package-lock playwright pdf-lib jszip
node tests/studio.mjs
```

Set the `SITE` environment variable to use another origin, including a trailing slash. To run WebKit, install it with `npx playwright install webkit` and run `BROWSER=webkit node tests/studio.mjs`. PDF and ZIP checks require access to the CDNs above.

The suite covers page navigation, filtering, local file transfer, downloads across all twelve tools, and PDF page order after selective compression.

See [third-party credits](THIRD_PARTY.md) for the 21st.dev component adaptations and font license.

---

## 📄 License

MIT © 2026 Anfaal

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files, to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software.
