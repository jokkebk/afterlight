// Positions in switch pitches, measured from the left of the key field.
// Face legends and terminal input are separate. A duplicate keypad key has
// its own actuator and does not inherit the shifted symbol from the main row.
export const classics={
  'adm-3a':{shell:0xd3e3e3,cap:0x28272a,radius:.52,edge:2.08,slope:.37,rail:1.75,
    legend:0xf5ebd6,span:15.5,rows:5,coverage:.888,lip:1.08},
  'dec-vt100':{shell:0xd9cfb8,cap:0x27272c,radius:.36,edge:1.03,slope:.412,rail:1.95,
    legend:0xf8f2de,span:21.75,rows:6,coverage:.967,lip:1.26},
  'mac-128k':{shell:0xdecfb2,cap:0xaca091,radius:.27,edge:1.48,slope:.505,rail:1.61,
    legend:0x292931,span:15,rows:5,coverage:1.132,lip:1.71}
};
const us=Object.fromEntries([...'1234567890-=`[]\\;\',./'].map((c,i)=>[c,'!@#$%^&*()_+~{}|:"<>?'[i]]));
const ascii={...us,'2':'"','6':'&','7':"'",'8':'(','9':')','0':undefined,':':'*',';':'+','@':'`','-':'=','^':'~'};
const symbols={BracketLeft:'[',BracketRight:']',Semicolon:';',Quote:"'",Backquote:'`',Backslash:'\\',Minus:'-',Equal:'=',NumpadEnter:'Enter',Delete:'Delete'};
export function classicName(id,code){
  if(!classics[id])return;
  if((id==='dec-vt100'||id==='adm-3a')&&/^Numpad[0-9]$/.test(code))return code.at(-1);
  if(id==='adm-3a')return ({ArrowLeft:'H',ArrowDown:'J',ArrowUp:'K',ArrowRight:'L',
    Home:'^',Equal:'^',Quote:':',Backquote:'@',Delete:'⌫'})[code]??symbols[code];
  if(id==='mac-128k'&&/^(Meta|Control)/.test(code))return 'Command';
  return symbols[code];
}

export function layout(id,padAttached=false){
  const keys=[],adm=id==='adm-3a',mac=id==='mac-128k';
  function row(x,z,items,pad=false){
    for(const entry of items){
      const [name,size=1,legend=name,depth=1,guide]=Array.isArray(entry)?entry:[entry];
      if(name)keys.push({name,size,legend,depth,guide,pad,x:x+size/2,z:z+depth/2,
        shift:pad?undefined:(adm?ascii:us)[name]});
      x+=size;
    }
  }
  const numbers=[...'1234567890'],q=[...'QWERTYUIOP'],lower=[...'ZXCVBNM,./'];
  if(adm){
    row(.5,0,[...numbers,':','-','[',']',['^',1,'^',1,'HOME']]);
    row(0,1,['Esc',...q,['Line feed',1,'LINE|FEED'],['Return',2],['Here is',1,'HERE|IS']]);
    row(0,2,['Ctrl',...'ASDFG', ['H',1,'H',1,'←'],['J',1,'J',1,'↓'],
      ['K',1,'K',1,'↑'],['L',1,'L',1,'→'],';','@','\\',['⌫',1,'RUB|OUT'],'Break']);
    row(0,3,[['Shift',1.5],...lower,['Shift',1.5],'Repeat','Clear']);
    row(2,4,[['Space',9]]);
    if(padAttached){
      const pad=(z,items)=>row(-8.1,z,items,true);
      pad(0,[...'789-']);pad(1,[...'456,']);
      pad(2,['1','2','3',['Enter',1,'XMIT LINE',2]]);pad(3,[['0',2],'.']);
    }
  }else if(mac){
    row(0,0,['`',...numbers,'-','=', ['⌫',2,'Backspace']]);
    row(0,1,[['Tab',1.5],...q,'[',']',['\\',1.5]]);
    row(0,2,[['Caps',1.75,'Caps Lock'],...'ASDFGHJKL;\'',['Return',2.25]]);
    row(0,3,[['Shift',2.25],...lower,['Shift',2.75]]);
    row(1,4,[['Alt',1,'Option'],['Command',1.5,'⌘'],['Space',8],['Enter',1.5],['Alt',1,'Option']]);
  }else{
    row(.75,0,[['Set-up',1.5,'SET-UP']]);
    row(11.75,0,['↑','↓','←','→']);
    row(.75,1,['Esc',...numbers,'-','=','`',['⌫',1,'BACK|SPACE'],'Break']);
    row(.75,2,[['Tab',1.5],...q,'[',']',[null],['Delete',1]]);
    row(0,3,['Ctrl',['Caps',1.75,'CAPS|LOCK'],...'ASDF',['G',1,'G',1,'BELL'],
      ...'HJKL;\'',['Return',1.5],'\\']);
    row(0,4,[['No scroll',1,'NO|SCROLL'],['Shift',2.25],...lower,['Shift',1.75],['Line feed',1,'LINE|FEED']]);
    row(3.75,5,[['Space',9]]);
    const pad=(z,items)=>row(17.75,z,items,true);
    pad(0,[1,2,3,4].map(n=>['F'+n,1,'PF'+n]));
    pad(1,[...'789-']);pad(2,[...'456,']);pad(3,['1','2','3',['Enter',1,'ENTER',2]]);
    pad(4,[['0',2],'.']);
  }
  return keys;
}
