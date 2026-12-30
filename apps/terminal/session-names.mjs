// Terminal titles and OSC 7 locations are untrusted display hints. Never use
// either as a path to open, a launch directory or a command.
export function cleanName(value){
  return value.slice(0,512).normalize('NFC').replace(/[\p{Cc}\p{Bidi_Control}]/gu,' ')
    .replace(/\s+/g,' ').trim().slice(0,120).replace(/[\uD800-\uDBFF]$/,'');
}

export function leaf(path){
  return cleanName(path.replace(/\/+$/,'').split('/').pop())||'/';
}

export function locationName(value){
  if(value.length>4096||!/^file:\/\//i.test(value))return;
  try{
    const url=new URL(value);
    if(url.username||url.password||url.search||url.hash)return;
    const part=decodeURIComponent(url.pathname.replace(/\/+$/,'').split('/').pop());
    if(!part.includes('/'))return cleanName(part)||'/';
  }catch{} // Malformed URL or percent escape. Keep the last known folder.
}

export function appTitle(value){
  // Ignore Claude's rotating activity glyphs so the name doesn't flicker.
  const title=cleanName(value).replace(/^[✳✻✶✽✢✦✧⏺⠁-⣿]\uFE0F?\s+/u,'');
  if(!title||/^-?(?:shell|zsh|bash|fish|sh|login)$/i.test(title))return '';
  return title;
}

export const genericApp=title=>/^(?:claude(?: code)?|codex|gemini(?: cli)?)$/i.test(title);

function automatic({title='',folder}){
  if(!title||genericApp(title))return folder||title||'Shell';
  return title.replace(/^Claude Code\s+[-–—·|:]\s+|\s+[-–—·|]\s+Claude Code$/gi,'').trim()||title;
}

// Stable tab keys survive closing a neighbour. Explicit names are always
// verbatim, even if the user chooses the same one twice.
export function nameSessions(shells){
  const counts=new Map();
  for(const s of shells.values()){
    s.automatic=automatic(s);
    const key=(s.alias||s.automatic).toLowerCase();
    counts.set(key,(counts.get(key)||0)+1);
  }
  for(const s of shells.values()){
    s.numbered=!s.alias&&counts.get(s.automatic.toLowerCase())>1;
    s.name=s.alias||(s.numbered?s.key+' · ':'')+s.automatic;
  }
}
