// The browser host talks to the same renderer as the Electron preload.
// It only interprets commands over this fixed tree of sample text files.
const home = '/home/guest';
const files = new Map([
  ['/', null],
  ['/home', null],
  [home, null],
  [home+'/readme.txt', [
    'AFTERLIGHT / BROWSER TERMINAL',
    '',
    'Your commands run in a tiny simulated shell.',
    'Try ls, cd demos, cat pal.txt, or help.',
    '',
    'Use the toolbar to switch CRTs or open Themes.',
    'Zoom in to inspect phosphors and scanlines.'
  ].join('\n')],
  [home+'/demos', null],
  [home+'/demos/pal.txt', [
    'COMPOSITE VIDEO',
    '',
    'PAL packs luminance and colour into one wire.',
    'Fine patterns can leak between them, causing',
    'crawling dots or colour where there was none.',
    '',
    'Try Commodore 1702 in the cabinet menu.'
  ].join('\n')],
  [home+'/demos/phosphors.txt', [
    'AFTER THE BEAM',
    '',
    'A CRT draws a raster one line at a time.',
    'Its phosphors glow briefly after each pass.',
    'Zoom in, then try Scanlines or Bloom in Themes.'
  ].join('\n')],
  [home+'/machines', null],
  [home+'/machines/desks.txt', [
    'DEC VT100           Lear Siegler ADM-3A',
    'Macintosh 128K      IBM 5153',
    'Commodore 1702      Aster 73',
    'Terminal 74',
    '',
    'Aster 73 and Terminal 74 are fictional.'
  ].join('\n')]
]);
const reset = '\x1b[0m';
const dirColor = '\x1b[36m';
const controls = /[\x00-\x1f\x7f-\x9f]/;
const commands = ['cat','cd','clear','exit','help','ls','pwd'];

function resolvePath(cwd, name) {
  if (name === '~' || name.startsWith('~/')) name = home+name.slice(1);
  let path = name.startsWith('/') ? '/' : cwd;
  for (const segment of name.split('/').filter(Boolean)) {
    if (files.get(path) !== null) return {error:'Not a directory'};
    if (segment === '.') continue;
    if (segment === '..') path = path.slice(0, path.lastIndexOf('/')) || '/';
    else path = (path === '/' ? '' : path)+'/'+segment;
    if (!files.has(path)) return {error:'No such file or directory'};
  }
  if (name.endsWith('/') && files.get(path) !== null) return {error:'Not a directory'};
  return {path};
}
const basename = path => path.slice(path.lastIndexOf('/')+1) || '/';
function children(path) {
  return [...files.keys()].filter(file =>
    file !== path && (file.slice(0, file.lastIndexOf('/')) || '/') === path
  ).sort();
}
function words(line) {
  // Support simple quoted paths. There is no variable expansion, piping, or eval.
  return line.match(/"[^"]*"|'[^']*'|[^\s"']+/g)?.map(word =>
    /^['"]/.test(word) ? word.slice(1,-1) : word) ?? [];
}
const esc = '\x1b[';
const newline = text => text.replaceAll('\n', '\r\n')+'\r\n';

export function createBrowserHost() {
  let listener = () => {}, serial = 0;
  const tabs = new Map();
  const event = (s, kind, payload = {}) => listener({tab:s.tab, id:s.id, kind, ...payload});
  const write = (s, data) => event(s,'data',{data});
  const titlePath = s => s.cwd.startsWith(home+'/') || s.cwd === home ? '~'+s.cwd.slice(home.length) : s.cwd;
  const prompt = s => titlePath(s)+' $ ';
  function paint(s) {
    const back = s.line.length-s.cursor;
    write(s,'\r'+esc+'2K'+dirColor+prompt(s)+reset+s.line+(back ? esc+back+'D' : ''));
  }
  const maxInput = s => Math.max(12,s.cols-prompt(s).length-1);
  function complete(s) {
    const prefix = s.line.slice(0,s.cursor).match(/\S*$/)[0];
    if (/['"]/.test(prefix)) return;
    const start = s.cursor-prefix.length;
    const end = s.cursor+s.line.slice(s.cursor).match(/^\S*/)[0].length;
    const [name] = words(s.line.slice(0,start));
    let matches;
    if(!name){
      matches=commands.filter(command=>command.startsWith(prefix));
    }else if(['cat','cd','ls'].includes(name)){
      if(prefix==='~')matches=['~/'];
      else{
        const slash=prefix.lastIndexOf('/')+1, folder=prefix.slice(0,slash);
        const {path}=resolvePath(s.cwd,folder||'.');
        if(files.get(path)!==null)return;
        matches=children(path)
          .filter(child=>name!=='cd'||files.get(child)===null)
          .map(child=>folder+basename(child)+(files.get(child)===null?'/':''))
          .filter(choice=>choice.startsWith(prefix));
      }
    }else return;
    if(!matches.length)return;

    let filled=matches[0];
    while(!matches.every(choice=>choice.startsWith(filled)))filled=filled.slice(0,-1);
    if(matches.length>1&&filled===prefix){
      write(s,'\r\n'+newline(matches.join('  ')));
      return;
    }
    const suffix=matches.length===1&&!filled.endsWith('/')&&end===s.line.length?' ':'';
    const replacement=filled+suffix;
    const length=s.line.length-(end-start)+replacement.length;
    if(length>maxInput(s))return;
    s.line=s.line.slice(0,start)+replacement+s.line.slice(end);
    s.cursor=start+replacement.length;
  }
  function output(s, text) {
    if(text)write(s,newline(text));
  }
  function finish(s) {
    s.live = false;
    tabs.delete(s.tab);
    event(s,'removed');
  }
  function command(s) {
    const line = s.line.trim();
    const [name, ...args] = words(line);
    if(line && s.history.at(-1)!==line) {
      s.history.push(line);
      if(s.history.length>100)s.history.shift();
    }
    s.cursor=0;
    s.line='';
    s.index=s.history.length;
    write(s,'\r\n');
    if (!name) return paint(s);
    switch(name) {
      case 'help': output(s,'ls [path]   cd [dir]   cat <file>\npwd        clear      exit\nTab completes commands and paths.\nUp/Down recalls commands. Try cat readme.txt.'); break;
      case 'pwd': output(s,s.cwd); break;
      case 'clear': write(s,esc+'2J'+esc+'H'); break;
      case 'exit': finish(s); return;
      case 'ls':
      case 'cd':
      case 'cat': {
        const paths=args.length ? args : name==='ls' ? ['.'] : name==='cd' ? ['~'] : [];
        if(!paths.length)output(s,'usage: cat <file>');
        if(name==='cd'&&paths.length>1){output(s,'cd: too many arguments');break;}
        for(const target of paths) {
          const result=resolvePath(s.cwd,target);
          if(result.error){output(s,name+': '+target+': '+result.error);continue;}
          const {path}=result, text=files.get(path);
          if(name==='cd'){
            if(text===null){
              s.cwd=path;
              write(s,'\x1b]7;file://localhost'+encodeURI(path)+'\x07');
            }
            else output(s,'cd: '+target+': Not a directory');
          }else if(name==='cat'){
            output(s,text===null?'cat: '+target+': Is a directory':text);
          }else {
            output(s,text===null ? children(path).map(child=>files.get(child)===null
              ? dirColor+basename(child)+'/'+reset : basename(child)).join('  ') : basename(path));
          }
        }
        break;
      }
      default: output(s,'Unknown command: '+name+'. Try help.');
    }
    paint(s);
  }

  return {
    info:async()=>({cwd:home,screenReader:false}),
    listen:fn=>{listener=fn;},
    start:async(tab,cols,rows)=>{
      const s={tab,id:++serial,cols,rows,cwd:home,line:'',cursor:0,history:[],index:0,live:true};
      tabs.set(tab,s);
      event(s,'started');
      output(s,'Afterlight / browser shell\nTry ls, cat readme.txt, or help.');
      paint(s);
      return true;
    },
    close:tab=>{
      if(tabs.size<2)return;
      const s=tabs.get(tab);
      if(!s)return;
      finish(s);
    },
    stop:tab=>{const s=tabs.get(tab);if(s?.live)finish(s);},
    resize:(tab,id,cols,rows)=>{
      const s=tabs.get(tab);
      if(s?.id===id){s.cols=cols;s.rows=rows;}
    },
    consumed:()=>{},
    input:(tab,id,data,binary)=>{
      const s=tabs.get(tab);
      if(binary || !s?.live || s.id!==id)return;
      const input=data.replaceAll('\x1b[200~','').replaceAll('\x1b[201~','').replaceAll('\r\n','\r');
      // CSI sequences such as mouse events and function keys are consumed whole.
      const keys=input.match(/\x1b(?:\[[0-?]*[ -/]*[@-~]|O.|.)?|[\r\n\t\x03\x04\x0c\x15\x08\x7f]|[^\x00-\x1f\x7f-\x9f]+/g)??[];
      for (const key of keys){
        if(!s.live)break;
        if(key==='\r'||key==='\n'){command(s);continue;}
        switch(key){
          case '\t': complete(s);break;
          case '\x1b[A': case '\x1b[B':
            s.index=Math.max(0,Math.min(s.history.length,s.index+(key.endsWith('A')?-1:1)));
            s.line=(s.history[s.index]??'').slice(0,maxInput(s));
            s.cursor=s.line.length;break;
          case '\x1b[C': s.cursor=Math.min(s.line.length,s.cursor+1);break;
          case '\x1b[D': s.cursor=Math.max(0,s.cursor-1);break;
          case '\x1b[H': case '\x1bOH': s.cursor=0;break;
          case '\x1b[F': case '\x1bOF': s.cursor=s.line.length;break;
          case '\x1b[3~': s.line=s.line.slice(0,s.cursor)+s.line.slice(s.cursor+1);break;
          case '\x08': case '\x7f':
            if(s.cursor>0){s.line=s.line.slice(0,s.cursor-1)+s.line.slice(s.cursor);s.cursor--;}
            break;
          case '\x03': write(s,'^C\r\n'); s.line='';s.cursor=0;break;
          case '\x04':
            if(!s.line){finish(s);return;}
            s.line=s.line.slice(0,s.cursor)+s.line.slice(s.cursor+1);break;
          case '\x0c': write(s,esc+'2J'+esc+'H');break;
          case '\x15': s.line='';s.cursor=0;break;
          default:{
            if(controls.test(key))continue;
            // This demo uses ASCII input so cursor columns and character indices agree.
            const available=Math.max(0,maxInput(s)-s.line.length);
            const text=key.replace(/[^\x20-\x7e]/g,'').slice(0,available);
            if(!text)continue;
            s.line=s.line.slice(0,s.cursor)+text+s.line.slice(s.cursor);
            s.cursor+=text.length;
          }
        }
        paint(s);
      }
    }
  };
}
