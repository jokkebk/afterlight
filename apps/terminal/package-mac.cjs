// Local, ad-hoc signed build for the current Mac. No uploads or keychain access.
const fs=require('node:fs');
const {createHash}=require('node:crypto');
const {homedir}=require('node:os');
const {join,dirname,basename}=require('node:path');
const {execFileSync}=require('node:child_process');
const {files,root}=require('./host.cjs');
const {name,version}=require('./package.json');
if(process.platform!=='darwin')throw Error('Build on macOS');
const run=(tool,...args)=>execFileSync(tool,args,{stdio:'inherit'});
// Electron downloads its binary lazily. Packaging also runs on fresh clones.
require('electron');
const sign=file=>run('/usr/bin/codesign','--force','--sign','-',file);
const [mode,extra]=process.argv.slice(2);
if(extra||![undefined,'--install','--zip'].includes(mode))throw Error('Use --install or --zip separately.');
const install=mode==='--install';
const output=install?join(homedir(),'Applications'):join(root,'.build');
fs.mkdirSync(output,{recursive:true});
// Stage on the destination volume so macOS can replace a verified bundle.
const dest=fs.mkdtempSync(join(output,install?'.afterlight-':'afterlight-'));
if(install)process.once('exit',()=>fs.rmSync(dest,{recursive:true,force:true}));
const bundle=join(dest,'Afterlight.app'),contents=join(bundle,'Contents');
const resources=join(contents,'Resources'),app=join(resources,'app');
const dist=join(__dirname,'node_modules/electron/dist');
const identifier='app.afterlight.terminal';
run('/usr/bin/ditto','--norsrc',join(dist,'Electron.app'),bundle);
fs.unlinkSync(join(resources,'default_app.asar'));
fs.unlinkSync(join(resources,'electron.icns'));

// macOS tracks local network permission by the main executable's UUID. The stock
// one is shared by every app on this Electron build, which can block the prompt.
// Derive a stable replacement from the bundle identifier; signing comes later.
function setUUID(file,id){
  const bin=fs.readFileSync(file);
  if(bin.readUInt32LE(0)!==0xfeedfacf)throw Error('Expected a thin 64-bit Mach-O');
  const uuid=createHash('sha256').update(id).digest().subarray(0,16);
  uuid[6]=uuid[6]&0x0f|0x80;
  uuid[8]=uuid[8]&0x3f|0x80;
  for(let i=0,at=32;i<bin.readUInt32LE(16);i++,at+=bin.readUInt32LE(at+4)){
    if(bin.readUInt32LE(at)!==0x1b)continue; // LC_UUID
    uuid.copy(bin,at+8);
    fs.writeFileSync(file,bin);
    return;
  }
  throw Error('No LC_UUID in '+file);
}

// Keep Chromium and the helper processes in the expected bundle layout.
function brand(folder,old,id){
  const title=old.replace('Electron','Afterlight');
  const plist=join(folder,'Contents/Info.plist');
  const set=(key,value)=>run('/usr/bin/plutil','-replace',key,'-string',value,plist);
  set('CFBundleName',title);
  set('CFBundleDisplayName',title);
  set('CFBundleExecutable',title);
  set('CFBundleIdentifier',id);
  set('CFBundleShortVersionString',version);
  set('CFBundleVersion',version);
  fs.renameSync(join(folder,'Contents/MacOS',old),join(folder,'Contents/MacOS',title));
  if(folder===bundle){
    set('CFBundleIconFile','Afterlight.icns');
    // macOS attributes ssh and other child processes' LAN access to the app.
    set('NSLocalNetworkUsageDescription','Commands you run in Afterlight, such as ssh, can connect to devices on your local network.');
    run('/usr/bin/plutil','-remove','ElectronAsarIntegrity',plist);
  }else{
    const renamed=join(dirname(folder),title+'.app');
    fs.renameSync(folder,renamed);
    sign(renamed);
  }
}
brand(bundle,'Electron',identifier);
setUUID(join(contents,'MacOS/Afterlight'),identifier);
const frameworks=join(contents,'Frameworks');
for(const framework of fs.readdirSync(frameworks).filter(f=>f.endsWith('.framework')))sign(join(frameworks,framework));
for(const helper of fs.readdirSync(frameworks).filter(f=>f.endsWith('.app'))){
  brand(join(frameworks,helper),basename(helper,'.app'),identifier+'.helper');
}
const icons=join(dest,'Afterlight.iconset');
fs.mkdirSync(icons);
const master=join(icons,'icon_512x512@2x.png');
run('magick','-background','none',join(__dirname,'afterlight.svg'),'PNG32:'+master);
for(const size of [16,32,128,256,512])for(const scale of [1,2]){
  const file=join(icons,'icon_'+size+'x'+size+(scale===2?'@2x':'')+'.png');
  if(file!==master)run('magick',master,'-resize',String(size*scale),'PNG32:'+file);
}
run('/usr/bin/iconutil','-c','icns',icons,'-o',join(resources,'Afterlight.icns'));
fs.rmSync(icons,{recursive:true});

// Blender embeds the artist's absolute .blend path in PNG metadata.
// Copy the encoded image, alpha and colour chunks byte for byte.
function stripMetadata(png){
  const keep=[png.subarray(0,8)];
  for(let i=8;i<png.length;){
    const type=png.toString('ascii',i+4,i+8),end=i+png.readUInt32BE(i)+12;
    if(end>png.length)throw Error('Truncated PNG');
    if(!['tEXt','iTXt','zTXt','eXIf'].includes(type))keep.push(png.subarray(i,end));
    i=end;
  }
  return Buffer.concat(keep);
}

// Copy the renderer's exact allowlist plus only the host and native PTY.
// Never collect the entire checkout, developer home or node_modules tree.
function copy(relative){
  const src=join(root,relative),to=join(app,relative);
  if(!fs.lstatSync(src).isFile())throw Error('Expected file '+relative);
  fs.mkdirSync(dirname(to),{recursive:true});
  if(relative.endsWith('.png'))fs.writeFileSync(to,stripMetadata(fs.readFileSync(src)),{flag:'wx'});
  else fs.copyFileSync(src,to,fs.constants.COPYFILE_EXCL);
  if(fs.readFileSync(to).includes(homedir()+'/'))throw Error('Local path in '+relative);
}
for(const file of files)copy(file);
for(const file of ['main.cjs','monaco.cjs','host.cjs','preload.cjs','renderer-files.cjs'])copy('apps/terminal/'+file);
fs.writeFileSync(join(app,'package.json'),JSON.stringify({name,version,main:'apps/terminal/main.cjs'}));
const modules='apps/terminal/node_modules/';
const pty=modules+'node-pty/';
for(const file of ['package.json','lib/index.js','lib/utils.js','lib/unixTerminal.js','lib/terminal.js','lib/eventEmitter2.js'])copy(pty+file);
for(const file of ['pty.node','spawn-helper']){
  const relative=pty+'prebuilds/darwin-'+process.arch+'/'+file;
  copy(relative);
  sign(join(app,relative));
}
for(const pkg of ['node-pty','@xterm/xterm','@xterm/addon-webgl','@xterm/addon-unicode11','electron/dist']){
  copy(modules+pkg+'/LICENSE');
}
copy(modules+'electron/dist/LICENSES.chromium.html');
copy('lib/crt/cabinets/sounds/README.md');
copy('lib/crt/cabinets/fonts/README.md');
copy('LICENSE');
copy('THIRD_PARTY.md');
sign(bundle);
run('/usr/bin/codesign','--verify','--deep','--strict',bundle);
if(install){
  const target=join(output,'Afterlight.app');
  run('/usr/bin/xcrun','swift',join(__dirname,'install-mac.swift'),bundle,target,identifier);
  run('/usr/bin/codesign','--verify','--deep','--strict',target);
  console.log(target);
}else{
  console.log(bundle);
  if(mode==='--zip'){
    const archive=join(dest,'Afterlight-'+version+'-mac-'+process.arch+'.zip');
    run('/usr/bin/ditto','-c','-k','--norsrc','--keepParent',bundle,archive);
    console.log(archive);
  }
}
