const { app, BrowserWindow, shell, session, systemPreferences } = require('electron');
const path = require('path');
function createWindow() {
  const win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 380, minHeight: 600,
    icon: path.join(__dirname, 'app-client', 'icon-512.png'), backgroundColor: '#2b1c14', title: 'Poker tra Amici', autoHideMenuBar: true,
    webPreferences: { contextIsolation: true },
  });
  win.loadFile(path.join(__dirname, 'app-client', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
}
app.whenReady().then(async () => {
  // videochat: consenti videocamera e microfono a questa app
  const ok = p => ['media', 'audioCapture', 'videoCapture', 'mediaKeySystem'].includes(p);
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => cb(ok(permission) || permission === 'fullscreen' || permission === 'clipboard-sanitized-write'));
  session.defaultSession.setPermissionCheckHandler((wc, permission) => ok(permission));
  if (process.platform === 'darwin' && systemPreferences.askForMediaAccess) {
    try { await systemPreferences.askForMediaAccess('camera'); await systemPreferences.askForMediaAccess('microphone'); } catch (e) {}
  }
  createWindow();
});
app.on('window-all-closed', () => app.quit());
