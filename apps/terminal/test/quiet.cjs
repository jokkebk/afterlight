// For development tests only. Never packaged or loaded by an installed app.
const {app}=require('electron');
const {Session}=require('../host.cjs');
const start=Session.prototype.start;
Session.prototype.start=function(cwd,cols,rows){
  app.testLaunch={cwd,cols,rows};
  return start.call(this,cwd,cols,rows);
};
app.dock?.hide();
app.on('browser-window-created',(_,win)=>{
  win.webContents.setBackgroundThrottling(false);
  win.show=()=>{};
});
require('../main.cjs');
