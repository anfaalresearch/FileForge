# FileForge

Convert images, shrink files, and edit PDFs in your browser. All 12 tools process files on your device. You can use them without an account.

**[Open FileForge](https://anfaalresearch.github.io/FileForge/)** · [Go straight to the Studio](https://anfaalresearch.github.io/FileForge/tools.html) · [Run locally](#run-locally) · [Browser tests](#browser-tests)

[![FileForge home page with image and PDF tools around a draggable compression preview](assets/fileforge-preview.jpg)](https://anfaalresearch.github.io/FileForge/)

Drop images or PDFs on the home page to see compatible tools. For a batch, choose images together or PDFs together. You can also open a tool below, choose your files there, and download the result as a new copy.

The home page slider compares two encodings of the same photograph. Drag the divider or use the arrow keys. The theme button switches between dark and light mode and remembers your preference when local storage is available.

## Image tools

| Tool | What you can do |
| --- | --- |
| [Image Converter](https://anfaalresearch.github.io/FileForge/tools.html?tool=converter) | Convert one image or a batch to PNG, JPEG, WebP where supported, 24-bit BMP, 32 × 32 ICO, or SVG with an embedded image. Download batches as ZIP files. |
| [Image Resizer](https://anfaalresearch.github.io/FileForge/tools.html?tool=resizer) | Set exact dimensions, lock an aspect ratio, or scale from 10% to 300%. |
| [Image Compressor](https://anfaalresearch.github.io/FileForge/tools.html?tool=compressor) | Adjust JPEG or WebP quality, or choose lossless PNG. Compare the result and file size with the original. |
| [Image Size Reducer](https://anfaalresearch.github.io/FileForge/tools.html?tool=reducer) | Set a limit in KB or MB. FileForge adjusts quality and, when necessary, dimensions to fit. |
| [Image Cropper](https://anfaalresearch.github.io/FileForge/tools.html?tool=cropper) | Drag a freeform frame, choose a fixed aspect ratio, zoom, or rotate in 90° increments. |
| [Image to PDF](https://anfaalresearch.github.io/FileForge/tools.html?tool=imagepdf) | Arrange photos into a PDF and choose page size, orientation, and margins. |
| [File Info & EXIF](https://anfaalresearch.github.io/FileForge/tools.html?tool=fileinfo) | Check file details and image dimensions. Re-encode a photo as PNG or JPEG to discard its original metadata. |

Input formats depend on the browser. Animated images generally export as a single frame. Converting a photo to SVG embeds the image inside an SVG file without tracing it into vector paths.

## PDF tools

| Tool | What you can do |
| --- | --- |
| [PDF Merger](https://anfaalresearch.github.io/FileForge/tools.html?tool=pdfmerge) | Check page counts, reorder documents, and combine them into one PDF. |
| [PDF Compressor](https://anfaalresearch.github.io/FileForge/tools.html?tool=pdfcompress) | Preserve text and graphics or reduce selected scans to 72, 100, or 150 DPI. Pages outside the selected range stay in order. |
| [PDF Editor](https://anfaalresearch.github.io/FileForge/tools.html?tool=pdfedit) | Add watermarks, page numbers, text, and a hand-drawn signature. |
| [PDF Splitter](https://anfaalresearch.github.io/FileForge/tools.html?tool=pdfsplit) | Select pages by thumbnail or range. Extract or remove pages, or save every page as a separate PDF in a ZIP file. |
| [PDF to Images](https://anfaalresearch.github.io/FileForge/tools.html?tool=pdftoimg) | Export individual pages or a ZIP of PNG or JPEG images at 150, 200, or 300 DPI. |

**Keep the original PDF** if you need interactive features or signatures. Reducing scan resolution turns selected pages into images, flattening searchable text, forms, and links.

## Privacy and network access

FileForge has no upload endpoint or analytics script. The home page passes selected files to the Studio using a one-time IndexedDB record. The Studio reads and deletes it on arrival. If navigation is interrupted, the record expires after two minutes and is removed on the next Studio visit or transfer. Opening a file directly in a tool skips this handoff.

The app serves its fonts and sample photos locally. PDF and ZIP operations load [pdf-lib 1.17.1](https://pdf-lib.js.org/) and [JSZip 3.10.1](https://stuk.github.io/jszip/) from cdnjs and [PDF.js 4.10.38](https://mozilla.github.io/pdf.js/) from jsDelivr as needed. These features may require a network connection. Large images and high-resolution PDF pages are limited by available device memory.

## Run locally

The static site uses HTML, CSS, and JavaScript with no build step. Serve both pages from the same origin with Python 3.

```sh
git clone https://github.com/anfaalresearch/FileForge.git
cd FileForge
python3 -m http.server 8080 --bind 127.0.0.1
```

Open [the local home page](http://127.0.0.1:8080/) or [the local Studio](http://127.0.0.1:8080/tools.html). Use a current browser with Canvas, IndexedDB, native dialogs, JavaScript modules, and Web Workers.

## Browser tests

Keep the local server running. In a second terminal at the repository root, use Node.js and npm to install the optional test dependencies and run the suite with installed Google Chrome.

```sh
npm install --no-save --no-package-lock playwright pdf-lib jszip
node tests/studio.mjs
```

For WebKit, run the following commands in a POSIX shell.

```sh
npx playwright install webkit
BROWSER=webkit node tests/studio.mjs
```

Set `SITE` to test a different base URL, including the trailing slash. The tests generate local fixtures and check navigation, file transfers, downloads from all 12 tools, and page order after selective PDF compression. PDF and ZIP tests require access to the CDNs above.

## Project structure

- [index.html](index.html) and [tools.html](tools.html) contain the home page and Studio.
- [css/](css/) holds shared styles, the home page, the Studio, and responsive layouts.
- [js/](js/) contains the tool implementations, navigation, file handling, and on-demand library loading.
- [assets/](assets/) contains the brand mark, Inter font, preview, and sample photos.
- [tests/studio.mjs](tests/studio.mjs) runs the browser integration suite.

## License

[MIT © 2026 Anfaal](LICENSE) · [Component and font credits](THIRD_PARTY.md)
