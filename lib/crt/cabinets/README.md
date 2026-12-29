# CRT cabinet presentation

Use `lib/crt/cabinets/index.mjs` from a browser ES module. Serve the whole `lib/crt/` directory so that cabinet assets resolve relative to the renderer.

```js
import {CabinetRenderer} from './lib/crt/cabinets/index.mjs';

const renderer = new CabinetRenderer(outputCanvas, sourceWidth, sourceHeight);
await renderer.load('terminal-74');
renderer.renderEncoded(sourceTexture, {
  display: 'clean', transfer: 'srgb', spread: 0.32, drive: 0.9, beamScale: 0.82
});
renderer.draw({room: 0.42, bounce: 2.4, glass: 0.15, exposure: 1, power: true});
```

`sourceTexture` is an encoded RGB WebGL texture created in `renderer.gpu.gl`; its dimensions match the constructor inputs. Call `dispose()` when removing the view. Hardware requires WebGL2 and renderable float textures. The cabinet API is experimental. See the [studio](../../../experiments/cabinet-lab/README.md) for model authoring and the [arcade](../../../apps/afterlight-arcade/cabinet.mjs) for an integration with timed raster simulation.
