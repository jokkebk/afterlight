import {CabinetRenderer} from '../../lib/crt/cabinets/gpu.mjs';
import {SignalGPU} from '../signal-lab/gpu.mjs';
import {READING_RECTS} from './looks.mjs';
export class MonitorReader {
 constructor(canvas,look){this.canvas=canvas;this.w=look.width;this.h=look.height;this.cabinet=new CabinetRenderer(canvas,this.w,this.h);this.gpu=this.cabinet.gpu;this.signal=new SignalGPU(this.gpu,this.w,this.h);}
 async setLook(look){this.look=look;this.baked=['ibm-5153','commodore-1702'].includes(look.cabinet);if(this.baked)await this.cabinet.load(look.cabinet);else{++this.cabinet.serial;this.canvas.width=960;this.canvas.height=720;}}
 upload(bytes){this.signal.upload(bytes);}
 draw(p){const look=this.look,texture=this.signal.render({path:p.signal,bandwidth:p.bandwidth,crosstalk:.65,delay:1,phase:0,saturation:1});const settings={display:look.display,drive:.85,spread:p.spread,beamScale:p.focus,transfer:'srgb',gamma:2.4,phase:0,exposure:p.brightness,room:p.room,bounce:1,glass:p.glass,power:true,readingRect:READING_RECTS[look.cabinet]};
 if(this.baked){this.cabinet.renderEncoded(texture,settings);this.cabinet.draw(settings);}else{this.cabinet.color.renderEncoded(texture,settings);this.cabinet.color.draw(p.brightness);}}
 dispose(){++this.cabinet.serial;this.signal.dispose();this.cabinet.dispose();}
}
