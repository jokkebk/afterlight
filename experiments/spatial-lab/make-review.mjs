import fs from 'node:fs/promises';
import {fixture,reference} from './model.mjs';
await fs.mkdir('.build/spatial-review',{recursive:true});
const p={sx:.3,sy:.25,pitch:.45,phase:.13,fill:.8,shift:0,mask:true};
for(const kind of ['reader','patterns'])for(const mode of ['coupled','decoupled','point']){const a=reference(fixture(kind),384,240,p,mode);await fs.writeFile(`.build/spatial-review/${kind}-${mode}.f32`,new Uint8Array(a.buffer));}
