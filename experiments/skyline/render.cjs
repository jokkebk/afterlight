// Run only against a locally built web bundle. Operate on a temporary copy.
const {app,BrowserWindow}=require('electron')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const root=fs.mkdtempSync(path.join(os.tmpdir(),'skyline-'))
const web=path.join(root,'web'),term=path.join(web,'apps/terminal')
const input=process.argv[2]
if(!input||!fs.existsSync(path.join(input,'apps/terminal/card.mjs')))throw Error('Pass the web build directory')
fs.cpSync(input,web,{recursive:true})
fs.copyFileSync(path.join(__dirname,"skyline.mjs"),path.join(term,"fixtures.mjs"))
fs.writeFileSync(path.join(web,'experiment.html'),'<title>Machine card test</title>')
app.setPath('userData',root)
app.whenReady().then(async()=>{
 app.dock?.hide()
 const w=new BrowserWindow({show:false,webPreferences:{backgroundThrottling:false}})
 try{
  await w.loadFile(path.join(web,'experiment.html'))
  const names=await w.webContents.executeJavaScript("import('./apps/terminal/fixtures.mjs').then(m=>{window.lab=m;return m.testCases()})")
  for(const key of names){
   const {png,info}=await w.webContents.executeJavaScript('lab.test('+JSON.stringify(key)+')')
   fs.writeFileSync(key+'.png',Buffer.from(png,'base64'),{flag:'wx'})
   fs.writeFileSync(key+'.json',JSON.stringify(info),{flag:'wx'})
   console.log(key)
  }
 }catch(e){console.error(e);app.exit(1)}finally{app.quit()}
})
