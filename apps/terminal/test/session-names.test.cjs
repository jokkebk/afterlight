const test=require('node:test');
const assert=require('node:assert/strict');

test('activity glyphs, generic titles, folder fallbacks and stable collisions',async()=>{
  const {nameSessions,appTitle}=await import('../session-names.mjs');
  const tabs=['✳ Claude Code','✻ Claude Code','claude','Claude Code'].map((value,i)=>({
    key:i+1,title:appTitle(value),folder:i===3?'docs':'api'
  }));
  nameSessions(tabs);
  assert.deepEqual(tabs.map(t=>t.name),['1 · api','2 · api','3 · api','docs']);
  tabs.shift();tabs[1].alias='Rebuild tests';
  tabs[1].title=appTitle('✻ Fix layout — Claude Code');
  nameSessions(tabs);
  assert.deepEqual(tabs.map(t=>t.name),['api','Rebuild tests','docs']);
  tabs[1].alias='';
  nameSessions(tabs);
  assert.equal(tabs[1].name,'Fix layout');
  tabs[1].title=appTitle('Claude Code · Fix layout');
  nameSessions(tabs);
  assert.equal(tabs[1].name,'Fix layout');
  tabs[1].title=appTitle('zsh');
  nameSessions(tabs);
  assert.deepEqual(tabs.map(t=>t.name),['2 · api','3 · api','docs']);
});

test('title and OSC 7 hints are bounded display text',async()=>{
  const {locationName,appTitle,leaf,cleanName}=await import('../session-names.mjs');
  assert.equal(locationName('file://remote/Users/user/Hello%20World/'),'Hello World');
  assert.equal(locationName('file:///'),'/');
  for(const s of ['file:///private/a%2Fb','file:///a%QQ','https://example.test/a','file:///tmp/'+('b'.repeat(5000))])
    assert.equal(locationName(s),undefined);
  assert.equal(leaf('/Users/name/repo/'),'repo');
  assert.equal(cleanName('  one\n \u202etwo   '),'one two');
  assert.equal(appTitle('❏ Example'),'❏ Example');
  assert.equal(appTitle('x'.repeat(130)).length,120);
  assert.equal(appTitle('x'.repeat(119)+'🧰').length,119);
});
