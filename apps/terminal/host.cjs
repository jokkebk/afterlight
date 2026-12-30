const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {execFile}=require('node:child_process');
const pty = require('node-pty');

const root = path.resolve(__dirname, '../..');
const origin = 'afterlight://terminal';
const page = origin + '/apps/terminal/index.html';
const {files}=require('./renderer-files.cjs');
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
    this.nextLookup=0;
    const id=++this.serial;
    const child=pty.spawn(shell,['-l'],{
      cols,rows,cwd,name:'xterm-256color',env:environment()
    });
    this.child=child;
    this.stopping=false;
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
  // Only for generic app titles on shells without OSC 7. The caller cannot
  // supply a PID, path or program. Never inspect argv or a list of open files.
  async folder(id) {
    const child=this.child;
    if(process.platform!=='darwin'||!child||id!==this.serial||Date.now()<this.nextLookup)return;
    this.nextLookup=Date.now()+5000;
    const args=['-nP','-a','-p',String(child.pid),'-d','cwd','-F0n'];
    const dir=await new Promise(resolve=>execFile('/usr/sbin/lsof',args,
      {timeout:1200,maxBuffer:16384,env:{PATH:'/usr/bin:/bin',LC_ALL:'en_US.UTF-8'}},
      (error,out)=>resolve(!error&&out.match(/\0n(\/[^\0]*)\0/)?.[1])));
    if(dir&&this.child===child)return dir===os.homedir()?'':path.basename(dir)||'/';
  }
  input(id,data,binary=false) {
    if(this.child&&!this.stopping&&id===this.serial&&typeof data==='string'&&data.length<=65536){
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
    if(!child||this.stopping)return;
    this.stopping=true;
    try{if(this.paused)child.resume();}catch{}
    try{child.kill('SIGHUP');}catch{}
    clearTimeout(this.timer);
    this.timer=setTimeout(()=>{if(this.child===child)try{child.kill('SIGKILL');}catch{}},1800);
  }
}
module.exports={Session,files,asset,page,root,environment,validGrid};
