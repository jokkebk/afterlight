// For development tests only. Never packaged or loaded by an installed app.
const {app}=require('electron');
const {Session}=require('../host.cjs');
const start=Session.prototype.start;
const resize=Session.prototype.resize;
Session.prototype.resize=function(...args){
  app.testResizeCount=(app.testResizeCount||0)+1;
  return resize.apply(this,args);
};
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
