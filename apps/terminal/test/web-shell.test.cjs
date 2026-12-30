const assert = require('node:assert/strict');
const test = require('node:test');

async function shell(){
  const {createBrowserHost}=await import('../web-shell.mjs');
  const host=createBrowserHost();
  const events=[];
  host.listen(event=>events.push(event));
  await host.start(1,80,24);
  const send=(data,tab=1,id=events.find(event=>event.tab===tab&&event.kind==='started').id)=>{
    const start=events.length;
    host.input(tab,id,data);
    return events.slice(start).flatMap(event=>event.data??[]).join('');
  };
  return {host,send,events};
}

test('browser shell lists and reads its sample files from relative and absolute paths',async()=>{
  const {send}=await shell();
  assert.match(send('ls\r'),/demos\/.*machines\/.*readme\.txt/);
  assert.match(send('cd demos\r'),/~\/demos/);
  assert.match(send('cat pal.txt\r'),/PAL packs luminance/);
  assert.match(send('cat "~/readme.txt"\r'),/BROWSER TERMINAL/);
  assert.match(send('cd pal.txt\/..\r'),/Not a directory/);
  assert.match(send('cd \/\r'),/\/ \$/);
  assert.match(send('cd ..\rpwd\r'),/\r\n\/\r\n/);
});

test('editing, history and isolation behave like a small interactive terminal',async()=>{
  const {host,send,events}=await shell();
  assert.match(send('cd demps\x1b[D\x7fo\r'),/~\/demos/);
  assert.match(send('cat pal.txt\r\x1b[A\r'),/PAL packs luminance.*PAL packs luminance/s);
  assert.match(send('cat /host-fixture/missing.txt\r'),/No such file or directory/);
  assert.match(send('cat __proto__\r'),/No such file or directory/);
  assert.match(send('open\r'),/Unknown command/);
  await host.start(2,80,24);
  assert.match(send('pwd\r',2),/\r\n\/home\/guest\r\n/);
  assert.match(send('pwd\r'),/\r\n\/home\/guest\/demos\r\n/);
  send('exit\r');
  assert.equal(events.at(-1).kind,'removed');
  assert.equal(send('ls\r'),'');
  await host.start(1,80,24);
  assert.equal(send('ls\r',1,1),'');
  assert.match(send('pwdd\x1b[D\x04\r',2),/\/home\/guest\r\n/);
  send('\x04',2);
  assert.equal(events.at(-1).kind,'removed');
});

test('Tab completes commands and paths within the virtual filesystem',async()=>{
  const {send}=await shell();
  assert.match(send('c\t'),/cat  cd  clear/);
  assert.match(send('a\t'),/cat /);
  assert.match(send('~\/demos\/p\t'),/pal\.txt  ~\/demos\/phosphors\.txt/);
  assert.match(send('a\t'),/cat ~\/demos\/pal\.txt /);
  assert.match(send('\r'),/PAL packs luminance/);
  assert.match(send('cd d\t'),/cd demos\//);
  assert.match(send('\r'),/~\/demos/);
  assert.match(send('ls \/home\/g\t'),/ls \/home\/guest\//);
  assert.doesNotMatch(send('\x15cd p\t'),/pal\.txt/);
});
