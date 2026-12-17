---
title: Trial KTX2 on streamed faces
type: prototype
status: open
assignee:
gate:
blocked_by: [22]
closed_as:
gist:
---

## Question

Compare KTX2 with WebP on streamed cast faces at equal framing, focusing on cap stitching and skin. Use the existing
Three.js KTX2 loader path with renderer support detection. Keep WebP if detail drops.

Cost: 4–6 h; 0.585 MB raw transcoder once, plus a trial atlas of D 0.5 / P 0.3 MB after entry; medium upload-hitch
risk (`docs/wayfinder/escenas/assets/19-mejoras-astra.md`, “Test Basis on streamed faces”).

## Done-check

- Record WebP/KTX2 byte sizes and the upload hitch at the same frame and device profile.
- visual: owner compares cap stitching and skin at equal framing; keep WebP if detail drops.
