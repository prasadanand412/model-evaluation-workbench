# Block-print video background

With the Vite development server running, open `/to-be-integrated/index.html` to preview the shader. The preview and the workbench use the same bundle and video in `public/`.

The shader renders four block glyphs in WebGL over a local Sakura video. It uses a cover crop, a scroll-driven teal-to-dusk grade, and subtle drift. Reduced motion skips the renderer and video entirely. The browser can fall back to a play button if muted autoplay is blocked.

Edit `src/main.js` and follow the build command in the main README to rebuild the bundle.
