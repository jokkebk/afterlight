// For development tests only. Never packaged or loaded by an installed app.
const {app}=require('electron');
app.dock?.hide();
app.on('browser-window-created',(_,win)=>{
  win.webContents.setBackgroundThrottling(false);
  win.show=()=>{};
});
require('../main.cjs');
