const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const {files,root}=require('../host.cjs');

test('each stack size has a packaged plate and ordered projected targets',async()=>{
  const {default:plates}=await import('../media/projection.mjs');
  const {artwork,fitMedia}=await import('../media.mjs');
  assert.equal(Object.keys(plates).length,7);
  for(const [id,sizes] of Object.entries(plates)){
    assert.equal(sizes.length,6);
    const space=fitMedia(id,240,600);
    assert.equal(space.max,6);
    for(let n=1;n<=sizes.length;n++){
      const path='apps/terminal/media/'+id+'-'+n+'.webp';
      assert.ok(files.has(path));
      const bytes=fs.readFileSync(root+'/'+path);
      assert.equal(bytes.toString('ascii',8,12),'WEBP');
      const plate=artwork(id,space,n,n-1);
      assert.equal(plate.url.endsWith(path),true);
      assert.equal(plate.labels.length,n);
      assert.equal(!!plate.strip,['dec-vt100','adm-3a'].includes(id));
      let previous=0;
      for(const row of plate.labels){
        assert.ok(row.center-previous>=22&&row.center<plate.height-10,id+' '+n);
        assert.ok(row.left>=0&&row.right>=0&&row.left+row.right<plate.width*.5);
        previous=row.center;
      }
    }
  }
});

test('desk fitting preserves the screen, edge margin and minimum spine height',async()=>{
  const {default:plates}=await import('../media/projection.mjs');
  const {deskSpace,artwork}=await import('../media.mjs');
  for(const id of Object.keys(plates)){
    const m=require('../../../lib/crt/cabinets/assets/'+id+'/manifest.json');
    const ratio=m.camera.viewHeight/m.camera.viewWidth;
    for(let width=380;width<1240;width+=37){
      for(let right=800;right<=2400;right+=55){
        if(width>=right)continue;
        const pad=id==='adm-3a'&&right>=1.49*width;
        const picture={top:10,width,height:ratio*width};
        const fit=deskSpace(m,picture,{top:0,left:0,right},false,pad);
        if(!fit)continue;
        assert.ok(fit.x>=16&&fit.x+fit.width<=right-16);
        const mid=right/2+fit.shift+(pad ? .15*width : 0);
        const face=width*m.frontSize[0]/m.camera.viewWidth/2;
        assert.ok(fit.x+fit.width<=mid-face||fit.x>=mid+face);
        const plate=artwork(id,fit,fit.max,0);
        assert.ok(fit.baseline-plate.height>=64);
        assert.ok(fit.pitch>=23);
        for(let i=1;i<fit.max;i++)assert.ok(plate.labels[i].center-plate.labels[i-1].center>=23);
      }
    }
  }
});
