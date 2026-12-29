const SRGB = Float32Array.from({length: 256}, (_, byte) => {
  const v = byte / 255;
  return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
});

export function checkOptions({width, height, outputWidth = width * 2, outputHeight = height * 2,
  sourceHz = 60, persistence = .024, beamSpread = .65, exposure = 1} = {}) {
  for (const [name, value] of Object.entries({width, height, outputWidth, outputHeight})) {
    if (!Number.isInteger(value) || value < 1 || value > 4096) throw Error(`${name} must be an integer from 1 to 4096.`);
  }
  if (outputWidth < width || outputHeight < height) throw Error('Output must be at least source size.');
  if (!Number.isFinite(sourceHz) || sourceHz < 24 || sourceHz > 144) throw Error('sourceHz must be 24–144.');
  if (!Number.isFinite(persistence) || (persistence !== 0 && (persistence < .002 || persistence > .08))) throw Error('Persistence must be 0 or .002–.08 seconds.');
  if (!Number.isFinite(beamSpread) || beamSpread < 0 || beamSpread > 1) throw Error('beamSpread must be 0–1.');
  if (!Number.isFinite(exposure) || exposure < .1 || exposure > 2) throw Error('Exposure must be .1–2.');
  return {width, height, outputWidth, outputHeight, sourceHz, persistence, beamSpread, exposure};
}

// Alpha is deliberately ignored: input is an opaque display signal, not a layer.
export function decodeFrame(frame, options, index, target) {
  const {width, height, sourceHz} = options;
  if (!frame || !Number.isFinite(frame.timestamp) || !Number.isFinite(frame.duration) ||
      Math.abs(frame.timestamp - index / sourceHz) > 1e-9 || Math.abs(frame.duration - 1 / sourceHz) > 1e-9) {
    throw Error('Submit contiguous source frames starting at timestamp 0; reset before seeking.');
  }
  const {data, format} = frame;
  if (!data || data.length !== width * height * 4) throw Error('Frame length does not match configured dimensions.');
  const bytes = format === 'rgba8-srgb';
  if (bytes ? !(data instanceof Uint8Array || data instanceof Uint8ClampedArray) :
      format !== 'rgba32f-linear' || !(data instanceof Float32Array)) {
    throw Error('Use rgba8-srgb bytes or rgba32f-linear Float32Array input.');
  }
  for (let i = 0; i < data.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      const value = bytes ? SRGB[data[i + c]] : data[i + c];
      if (!Number.isFinite(value) || value < 0 || value > 1) throw Error('Linear input must be finite and within [0, 1].');
      target[i + c] = value;
    }
    target[i + 3] = 1;
  }
  return {width, height, timestamp: frame.timestamp, duration: frame.duration, data: target};
}
