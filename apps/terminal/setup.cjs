// Some node-pty tarballs lose the executable bit on macOS. Replace the local
// copy to avoid changing permissions on a package manager's shared hard link.
const fs = require('node:fs');
const path = require('node:path');
if (process.platform === 'darwin') {
  const root = path.dirname(require.resolve('node-pty/package.json'));
  const helper = path.join(root, 'prebuilds', 'darwin-' + process.arch, 'spawn-helper');
  if (fs.existsSync(helper) && !(fs.statSync(helper).mode & 0o100)) {
    const local = helper + '.local-' + process.pid;
    fs.copyFileSync(helper, local, fs.constants.COPYFILE_EXCL);
    fs.chmodSync(local, 0o755);
    fs.renameSync(local, helper);
  }
}
