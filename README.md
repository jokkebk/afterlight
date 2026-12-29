# Afterlight

A macOS terminal that puts your login shell inside one of seven modeled CRT desks. Type on an animated keyboard, tune the picture, or zoom in to see individual scanlines and phosphors.

**[Try Afterlight in your browser](https://joonaspihlajamaa.com/share/afterlight/)** · [Build on macOS](#build-on-macos)

Try `ls` in the simulated shell, or press Tab to complete commands and filenames. Switch to the Macintosh 128K to see its bitmap text up close.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/terminal-preview.jpg">
  <img src="docs/media/terminal-preview.gif" width="920" height="378" alt="Four vintage desks cycle on the left as their keys move. On the right a band of light rolls down the green Aster 73 screen.">
</picture>

[Terminal guide](apps/terminal/README.md) · [CRT library](lib/crt/README.md) · [Project write-up and demos with sound](https://codeandlife.com/2026/12/26/i-put-my-terminal-inside-a-crt/)

## Build on macOS

Install Bun, Node.js 22.12 or newer, ImageMagick 7 and Apple's Command Line Tools. The bundled Electron runtime requires macOS 13 or later. This build has been tested on Apple Silicon.

```sh
git clone https://github.com/jokkebk/afterlight.git
cd afterlight
./build.sh
```

The build prints the path to `Afterlight.app` under `.build/`. Run `./build.sh --install` to install or update `~/Applications/Afterlight.app`. Finish your active sessions and quit the app before updating. The local bundle uses ad hoc signing and requires no Apple Developer Program membership.

See the [terminal guide](apps/terminal/README.md) for controls, development startup, and tests. The build downloads Electron and JavaScript dependencies. The baked cabinets and keyboard audio are included.

## Tune the picture

Use **Discover** to explore new looks and **Compare** to see how two settings interact. Pan and zoom the previews together, then save the result as a theme.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/theme-preview.jpg">
  <img src="docs/media/theme-preview.gif" width="680" height="462" alt="Discover previews different picture settings, then Compare shows a grid of colour and bloom variations on the same terminal text.">
</picture>

## CRT library and browser apps

- [CRT library](lib/crt/README.md) provides timed raster rendering and standalone effects.
- [Cabinets](lib/crt/cabinets/README.md) provides WebGL2 cabinet presentation, projection and reusable assets.
- [Browser studio, reader and games](apps/README.md) exercise the renderer with different input sources.

Run `python3 tools/serve.py --port 8770` for the [studio](http://127.0.0.1:8770/experiments/cabinet-lab/), [arcade](http://127.0.0.1:8770/apps/afterlight-arcade/) and [Phase Break](http://127.0.0.1:8770/apps/phase-break/). The desktop terminal runs separately.

## License and credits

Original code is available under the [MIT license](LICENSE). See [third-party notices](THIRD_PARTY.md) for font data, keyboard recordings and runtime dependencies.
