import {reference} from './model.mjs';
onmessage=({data})=>{try{const t=performance.now(),pixels=reference(data.source,data.w,data.h,data.params);postMessage({id:data.id,pixels,ms:performance.now()-t},[pixels.buffer]);}catch(e){postMessage({id:data.id,error:e.message});}};
