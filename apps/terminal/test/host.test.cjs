const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {setTimeout:delay}=require('node:timers/promises');
const {asset,page,files,root,environment,Session,validGrid}=require('../host.cjs');

test('only explicit renderer assets can be read',()=>{
  assert.equal(asset(page),path.resolve(__dirname,'../index.html'));
  const base='afterlight://terminal/';
  for(const name of files){
    assert.equal(asset(base+name),path.join(root,name));
    assert.ok(fs.statSync(asset(base+name)).isFile());
  }
  assert.ok(asset(base+'lib/crt/cabinets/assets/terminal-74/basis-09.png'));
  assert.ok(asset(base+'lib/crt/cabinets/sounds/ibm-5153.wav'));
  assert.equal(asset(base+'lib/crt/cabinets/sounds/other.wav'),undefined);
  for(const name of ['apps/terminal/main.cjs','apps/elizai/.env','apps/terminal/../../README.md',
    'apps/terminal/index.html?x=3','lib/crt/cabinets/assets/terminal-74/../../.env']){
    assert.equal(asset(base+name),undefined);
  }
  for(const url of ['file:///etc/hosts','https://terminal/apps/terminal/index.html',page.replace('terminal/','terminal.test/')]){
    assert.equal(asset(url),undefined);
  }
});
test('shell environment excludes agent credentials, shims and relative search paths',()=>{
  const shell=environment({HOME:'/tmp',CODEX_HOME:'one',CLAUDE_CONFIG_DIR:'two',OPENAI_API_KEY:'a',
    ANTHROPIC_API_KEY:'b',UNRELATED_SECRET:'c',NODE_OPTIONS:'d',ELECTRON_RUN_AS_NODE:'1',
    SHELL:'./fake',PATH:'./bin:.:/tmp/node_modules/.bin:/opt/example/bin'});
  for(const key of ['CODEX_HOME','CLAUDE_CONFIG_DIR','OPENAI_API_KEY','ANTHROPIC_API_KEY',
    'UNRELATED_SECRET','NODE_OPTIONS','ELECTRON_RUN_AS_NODE'])assert.equal(shell[key],undefined);
  assert.equal(shell.SHELL,os.userInfo().shell||'/bin/zsh');
  assert.ok(shell.PATH.startsWith('/opt/example/bin:'));
  assert.ok(!shell.PATH.includes('node_modules'));
  assert.ok(shell.PATH.split(':').every(path.isAbsolute));
  assert.equal(shell.TERM,'xterm-256color');
  assert.equal(shell.COLORTERM,'truecolor');
});
test('reject command arguments, invalid folders and invalid grids',()=>{
  const session=new Session(()=>assert.fail('unexpected event'));
  for(const args of [[80,0],[39,24],[80.5,24],[80,121],[301,24],[NaN,24],['80',24]]){
    assert.equal(validGrid(...args),false);
    assert.throws(()=>session.start(__dirname,...args));
  }
  assert.throws(()=>session.start(__filename,80,24));
  for(const command of ['bash','codex --help','constructor','/bin/sh'])assert.throws(()=>session.start(command,__dirname,80,24));
});
test('stopping a PTY is idempotent and rejects later input',()=>{
  const session=new Session(()=>{}),signals=[],writes=[];
  session.child={kill:s=>signals.push(s),write:s=>writes.push(s),resume(){}};
  session.serial=1;
  session.stop();session.stop();session.input(1,'ignored');
  assert.deepEqual(signals,['SIGHUP']);
  assert.deepEqual(writes,[]);
  clearTimeout(session.timer);
});
test('TTY, UTF-8, resize, backpressure, stale input and exit', {timeout:18000},async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'afterlight-'));
  const home=process.env.HOME;
  process.env.HOME=dir;
  let output='',exit,started;
  const session=new Session(event=>{
    if(event.kind==='started')started=event.id;
    if(event.kind==='data')output+=event.data;
    if(event.kind==='exited')exit=event;
  });
  t.after(()=>{
    session.stop();
    process.env.HOME=home;
    fs.rmSync(dir,{recursive:true,force:true});
  });
  async function until(fn){
    const limit=Date.now()+5000;
    while(!fn()){
      assert.ok(Date.now()<limit,'PTY timed out');
      await delay(15);
    }
  }
  session.start(dir,80,24);
  assert.throws(()=>session.start(dir,80,24));
  session.input(started,'test -t 0 && test -t 1 && printf "TTY-%s " ääkköset && stty size\r');
  await until(()=>output.includes('TTY-ääkköset 24 80'));
  session.resize(started,96,30);
  session.resize(started-1,40,12);
  session.input(started-1,'exit 42\r');
  session.input(started,'stty size; printf "%0320000d" 1; printf "DONE-%s\\n" here\r');
  await until(()=>session.paused);
  assert.ok(output.includes('30 96'));
  session.ack(started-1,session.pending);
  session.ack(started,session.pending+1);
  assert.equal(session.paused,true);
  session.ack(started,session.pending);
  assert.equal(session.paused,false);
  await until(()=>output.includes('DONE-here'));
  assert.ok(output.includes('0'.repeat(319999)+'1'));
  session.input(started,'exit 7\r');
  await until(()=>exit);
  assert.equal(exit.exitCode,7);
  exit=null;
  session.start(dir,80,24);
  assert.equal(started,2);
  session.stop();
  await until(()=>exit);
  assert.equal(session.child,null);
});
