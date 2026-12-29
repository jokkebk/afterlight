# Afterlight

A macOS terminal that runs your login shell inside a modeled CRT workstation. Choose from seven desks, tune the picture, and pan or zoom in to see how the display draws the text. Tabs run regular shell sessions, so installed command-line tools work as they do in other terminals.

## Build on macOS

Install Bun, Node.js 22.12 or newer, ImageMagick 7 and Apple's Command Line Tools. The bundled Electron runtime requires macOS 13 or later. This build has been tested on Apple Silicon.

```sh
git clone https://github.com/jokkebk/afterlight.git
cd afterlight
./build.sh
```

The build prints the path to `Afterlight.app` under `.build/`. Run `./build.sh --install` to install or update `~/Applications/Afterlight.app`. Finish your active sessions and quit the app before updating. The local bundle uses ad hoc signing and requires no Apple Developer Program membership.

See the [terminal guide](apps/terminal/README.md) for controls, development startup, and tests. The build downloads Electron and JavaScript dependencies. The baked cabinets and keyboard audio are included.

## CRT library and browser apps

- [CRT library](lib/crt/README.md) provides timed raster rendering and standalone effects.
- [Cabinets](lib/crt/cabinets/README.md) provides WebGL2 cabinet presentation, projection and reusable assets.
- [Browser studio, reader and games](apps/README.md) exercise the renderer with different input sources.

Run `python3 tools/serve.py --port 8770` for the [studio](http://127.0.0.1:8770/experiments/cabinet-lab/), [arcade](http://127.0.0.1:8770/apps/afterlight-arcade/) and [Phase Break](http://127.0.0.1:8770/apps/phase-break/). The desktop terminal runs separately.

## License and credits

Original code is available under the [MIT license](LICENSE). See [third-party notices](THIRD_PARTY.md) for font data, keyboard recordings and runtime dependencies.
