import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {scanSkyline} from '../../apps/terminal/skyline.mjs';
const sharp=createRequire(new URL('../../.build/skyline.cjs',import.meta.url))('sharp');
export async function scan(buf){
  const {data,info}=await sharp(buf,{limitInputPixels:8000000}).resize(1280).greyscale().raw().toBuffer({resolveWithObject:true});
  return scanSkyline(data,info.width,info.height);
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  for(const path of process.argv.slice(2))console.log(path,await scan(path));
}
