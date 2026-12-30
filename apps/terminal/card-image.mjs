import {maxCardBytes,readCard} from './machine.mjs';
import {pack,scanSkyline} from './skyline.mjs';

// Inspect dimensions before asking the platform to allocate a bitmap.
// A decoder can return a reoriented image, so also check the bitmap itself.
function jpegSize(v){
  for(let i=2;i+4<v.byteLength;){
    if(v.getUint8(i++)!==255)break;
    while(i<v.byteLength&&v.getUint8(i)===255)i++;
    if(i+3>v.byteLength)break;
    const tag=v.getUint8(i++),len=v.getUint16(i);
    if(len<2||i+len>v.byteLength||tag===0xda||tag===0xd9)break;
    if([0xc0,0xc1,0xc2].includes(tag)&&len>=8)return [v.getUint16(i+5),v.getUint16(i+3)];
    i+=len;
  }
  throw Error('Unsupported JPEG');
}
export function imageInfo(bytes){
  if(bytes.length<24||bytes.length>maxCardBytes)throw Error('Invalid image size');
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let width,height,type,metadata=null;
  if(v.getUint32(0)===0x89504e47&&v.getUint32(4)===0x0d0a1a0a&&
     v.getUint32(8)===13&&v.getUint32(12)===0x49484452){
    type='image/png';
    metadata=readCard(bytes,{optional:true});
    width=v.getUint32(16);height=v.getUint32(20);
  }else if(v.getUint16(0)===0xffd8){
    type='image/jpeg';
    [width,height]=jpegSize(v);
  }else throw Error('Expected PNG or JPEG');
  if(!width||!height||width>8192||height>8192||width*height>8000000)throw Error('Invalid dimensions');
  return {width,height,type,metadata};
}
export async function readPicture(file){
  if(!file||file.size>maxCardBytes)throw Error('Invalid file');
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(bytes.length!==file.size)throw Error('Invalid file size');
  const {width,height,type,metadata}=imageInfo(bytes);
  const targetHeight=Math.round(1280*height/width);
  if(targetHeight<800||targetHeight>1800)throw Error('Unexpected framing');
  const image=await createImageBitmap(new Blob([bytes],{type}));
  let pixels;
  try{
    if(image.width!==width||image.height!==height)throw Error('Unexpected orientation');
    const canvas=document.createElement('canvas');
    canvas.width=1280;canvas.height=targetHeight;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  }finally{image.close();}
  const gray=new Uint8Array(pixels.length/4);
  for(let i=0,j=0;i<gray.length;i++,j+=4)
    gray[i]=(54*pixels[j]+183*pixels[j+1]+19*pixels[j+2])>>8;
  const found=scanSkyline(gray,1280,targetHeight);
  if(found&&metadata&&pack(found)!==pack(metadata))throw Error('Conflicting settings');
  if(!found&&!metadata)throw Error('No machine');
  return metadata??found;
}
