// Runtime assets shared by the desktop and browser packages.
const files = new Set([
  ...['index.html','terminal.css','terminal.mjs','stack.css','stack.mjs','session-names.mjs','media.mjs','media/projection.mjs','media/grain.webp','machine.mjs','card.mjs','skyline.mjs','card-image.mjs','display.mjs','signal.mjs','beam.mjs','tuning.mjs','video.mjs','camera.mjs','optics.mjs','frame.mjs','cursor.mjs','source.mjs','explorer.mjs','preview.mjs','brackets.mjs','themes.mjs','inspector.mjs','explorer.css'].map(f=>'apps/terminal/'+f),
  ...['xterm/lib/xterm.mjs','xterm/css/xterm.css','addon-webgl/lib/addon-webgl.mjs',
    'addon-unicode11/lib/addon-unicode11.mjs'].map(f=>'apps/terminal/node_modules/@xterm/'+f),
  ...['model.mjs','gpu.mjs','keyboard.mjs','keyboard-audio.mjs','classic-keys.mjs','keyboard-model.mjs','keyboard-gpu.mjs','fonts/index.mjs','fonts/sfnt.mjs','fonts/matrices.mjs','style.css'].map(f=>'lib/crt/cabinets/'+f),
  ...['model','gpu','optics','optics-model'].map(f=>'lib/crt/internal/color/'+f+'.mjs'),
  ...['index','effects','effects-model','frame','internal/motion-gpu','internal/motion-model',
    'internal/spatial-gpu','internal/spatial-model'].map(f=>'lib/crt/'+f+'.mjs')
]);
for(const id of ['terminal-74','aster-73','ibm-5153','commodore-1702','adm-3a','dec-vt100','mac-128k']){
  for(let n=1;n<=6;n++)files.add('apps/terminal/media/'+id+'-'+n+'.webp');
  files.add('lib/crt/cabinets/sounds/'+id+'.wav');
  const folder='lib/crt/cabinets/assets/'+id+'/';
  files.add(folder+'manifest.json');
  files.add(folder+'screen-mask.png');
  const layers=['room',...Array.from({length:12},(_,i)=>'basis-'+String(i).padStart(2,'0'))];
  for(const name of layers){
    files.add(folder+name+'.png');
    if(id==='aster-73')files.add(folder+'worn-'+name+'.png');
  }
}
module.exports={files};
