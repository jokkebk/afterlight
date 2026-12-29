const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const pty = require('node-pty');

const root = path.resolve(__dirname, '../..');
const origin = 'afterlight://terminal';
const page = origin + '/apps/terminal/index.html';
const files = new Set([
  ...['index.html','terminal.css','terminal.mjs','display.mjs','signal.mjs','beam.mjs','tuning.mjs','video.mjs','camera.mjs','optics.mjs','frame.mjs','source.mjs','explorer.mjs','preview.mjs','brackets.mjs','themes.mjs','inspector.mjs','explorer.css'].map(f=>'apps/terminal/'+f),
  ...['xterm/lib/xterm.mjs','xterm/css/xterm.css','addon-webgl/lib/addon-webgl.mjs',
    'addon-unicode11/lib/addon-unicode11.mjs'].map(f=>'apps/terminal/node_modules/@xterm/'+f),
  ...['model.mjs','gpu.mjs','keyboard.mjs','keyboard-audio.mjs','classic-keys.mjs','keyboard-model.mjs','keyboard-gpu.mjs','fonts/index.mjs','fonts/sfnt.mjs','fonts/matrices.mjs','style.css'].map(f=>'lib/crt/cabinets/'+f),
  ...['model','gpu','optics','optics-model'].map(f=>'lib/crt/internal/color/'+f+'.mjs'),
  ...['index','effects','effects-model','frame','internal/motion-gpu','internal/motion-model',
    'internal/spatial-gpu','internal/spatial-model'].map(f=>'lib/crt/'+f+'.mjs')
]);
for(const id of ['terminal-74','aster-73','ibm-5153','commodore-1702','adm-3a','dec-vt100','mac-128k']){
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
function asset(url) {
  const relative = url.slice(origin.length + 1);
  if (!url.startsWith(origin + '/') || !files.has(relative)) return;
  return path.join(root,relative);
}

// The OS supplies the login shell. Neither the renderer nor the selected
// directory can supply a command or arguments.
const shell=os.userInfo().shell || '/bin/zsh';
function environment(source=process.env) {
  const search=[...(source.PATH||'').split(':'),path.join(os.homedir(),'.local/bin'),
    '/opt/homebrew/bin','/usr/local/bin','/usr/bin','/bin','/usr/sbin','/sbin'];
  const paths=search.filter(dir=>path.isAbsolute(dir)&&!dir.includes('/node_modules/'));
  const env = {TERM:'xterm-256color',COLORTERM:'truecolor',TERM_PROGRAM:'Afterlight',
    PATH:[...new Set(paths)].join(':'),LANG:source.LANG || 'en_US.UTF-8',SHELL:shell};
  const keys=['USER','HOME','LOGNAME','TMPDIR','SSH_AUTH_SOCK','XDG_CONFIG_HOME',
    'XDG_CACHE_HOME','XDG_DATA_HOME','XDG_STATE_HOME','LC_ALL','LC_CTYPE','TZ'];
  for(const key of keys)if(source[key])env[key]=source[key];
  return env;
}
function validGrid(cols,rows) {
  return Number.isInteger(cols)&&cols>=40&&cols<=300&&Number.isInteger(rows)&&rows>=10&&rows<=120;
}

class Session {
  constructor(send) {
    this.send=send;
    this.serial=0;
  }
  start(cwd,cols,rows) {
    if(this.child||!validGrid(cols,rows)||!fs.statSync(cwd).isDirectory())throw Error('Invalid terminal launch');
    const id=++this.serial;
    const child=pty.spawn(shell,['-l'],{
      cols,rows,cwd,name:'xterm-256color',env:environment()
    });
    this.child=child;
    this.pending=0;
    this.paused=false;
    this.send({kind:'started',id});
    child.onData(data=>{
      if(this.child!==child)return;
      this.pending+=data.length;
      if(!this.paused && this.pending>256*1024){child.pause();this.paused=true;}
      this.send({kind:'data',id,data});
    });
    child.onExit(({exitCode,signal})=>{
      if(this.child!==child)return;
      clearTimeout(this.timer);
      this.child=null;
      this.send({kind:'exited',id,exitCode,signal});
    });
  }
  input(id,data,binary=false) {
    if(this.child&&id===this.serial&&typeof data==='string'&&data.length<=65536){
      this.child.write(binary===true?Buffer.from(data,'latin1'):data);
    }
  }
  resize(id,cols,rows) {
    if(!this.child||id!==this.serial||!validGrid(cols,rows))return;
    try{this.child.resize(cols,rows);}catch{/* The PTY may already have closed. */}
  }
  ack(id,count) {
    if(!this.child||id!==this.serial||!Number.isSafeInteger(count)||count<=0||count>this.pending)return;
    this.pending-=count;
    if(this.paused&&this.pending<64*1024){this.child.resume();this.paused=false;}
  }
  stop() {
    const child=this.child;
    if(!child)return;
    if(this.paused)child.resume();
    child.kill('SIGHUP');
    clearTimeout(this.timer);
    this.timer=setTimeout(()=>{if(this.child===child)child.kill('SIGKILL');},1800);
  }
}
module.exports={Session,files,asset,page,root,environment,validGrid};
