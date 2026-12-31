import { app, BrowserWindow, ipcMain, screen } from 'electron'
import { join, resolve } from 'node:path'

import { registerBackupHandlers } from '../infrastructure/ipc/registerBackupHandlers'
import { registerGameStorageHandlers } from '../infrastructure/ipc/registerGameStorageHandlers'
import { registerShelfStorageHandlers } from '../infrastructure/ipc/registerShelfStorageHandlers'
import { JsonFileGameRepository } from '../infrastructure/JsonFileGameRepository'
import { JsonFileShelfRepository } from '../infrastructure/JsonFileShelfRepository'

// Der Hintergrundteil von Electron: öffnet das Fenster und kümmert sich um die Datei.

// Fester Speicherort der Spiele (games.json) und Regale (shelves.json) im Benutzerordner,
// derselbe Ordner wie in der alten F#-App.
// Windows: C:\Users\<Name>\AppData\Roaming\BoardGame-Manager\
// Linux:   ~/.config/BoardGame-Manager/
//
// Zum Ausprobieren kann man einen anderen Ordner angeben, damit die echte Sammlung unberührt bleibt:
// Umgebungsvariable BOARDGAME_MANAGER_DATA (siehe "npm run dev:test" in package.json).
const dataFolder = process.env['BOARDGAME_MANAGER_DATA']
  ? resolve(process.env['BOARDGAME_MANAGER_DATA'])
  : join(app.getPath('appData'), 'BoardGame-Manager')

// Electron legt eigene Hilfsdateien an (Zwischenspeicher usw.). Die kommen in einen Unterordner,
// damit sie nicht zwischen der Spieleliste herumliegen.
app.setPath('userData', join(dataFolder, 'electron'))

// Spiele und Regale liegen in getrennten Dateien im selben Ordner
const gamesPath = join(dataFolder, 'games.json')
const shelvesPath = join(dataFolder, 'shelves.json')
const gameRepository = new JsonFileGameRepository(gamesPath)
const shelfRepository = new JsonFileShelfRepository(shelvesPath)
registerGameStorageHandlers(ipcMain, gameRepository)
registerShelfStorageHandlers(ipcMain, shelfRepository)

// Backups: Wird eines wiederhergestellt, kommt der Stand davor in den Unterordner "Sicherungen"
registerBackupHandlers(ipcMain, {
  gameRepository,
  shelfRepository,
  files: { gamesPath, shelvesPath, safetyFolder: join(dataFolder, 'Sicherungen') },
  suggestedFolder: app.getPath('documents'),
})

function createWindow(): void {
  // So groß, dass das ganze Spiel-Formular samt Knöpfen ohne Rollbalken hineinpasst.
  // Auf kleinen Bildschirmen höchstens so groß wie der freie Platz (ohne Taskleiste).
  const freeSpace = screen.getPrimaryDisplay().workAreaSize

  const window = new BrowserWindow({
    title: 'Boardgame Manager',
    width: Math.min(1100, freeSpace.width),
    height: Math.min(940, freeSpace.height),
    backgroundColor: '#1e1e1e',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      // Die Oberfläche läuft abgeschottet wie eine Webseite im Browser: kein Zugriff auf Dateien
      // oder Programme des Rechners. Sie bekommt nur, was die Brücke (preload) ihr gibt.
      // Electron macht das schon von sich aus so. Hier steht es ausdrücklich,
      // damit es nicht aus Versehen abgeschaltet wird.
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  // Das Fenster zeigt immer nur unsere eigene Oberfläche.
  // Keine neuen Fenster öffnen (z. B. durch einen Link mit target="_blank") ...
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  // ... und nicht zu einer anderen Seite wechseln, etwa einer aus dem Internet.
  window.webContents.on('will-navigate', (event) => {
    event.preventDefault()
  })

  // Beim Entwickeln kommt die Oberfläche von einem Entwicklungsserver (Änderungen erscheinen sofort),
  // im fertigen Programm aus den gebauten Dateien.
  const devServerUrl = process.env['ELECTRON_RENDERER_URL']
  if (!app.isPackaged && devServerUrl) {
    void window.loadURL(devServerUrl)
  } else {
    void window.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

void app.whenReady().then(createWindow)

app.on('window-all-closed', () => {
  app.quit()
})
