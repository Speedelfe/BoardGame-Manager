import { contextBridge, ipcRenderer } from 'electron'

import {
  createBackupChannel,
  openBackupChannel,
  restoreBackupChannel,
  type BackupApi,
} from '../infrastructure/ipc/backupApi'
import {
  loadChannel,
  saveChannel,
  type GameStorageApi,
} from '../infrastructure/ipc/gameStorageApi'
import {
  loadShelvesChannel,
  saveShelvesChannel,
  type ShelfStorageApi,
} from '../infrastructure/ipc/shelfStorageApi'

// Die Brücke: Sie stellt der Oberfläche je zwei Funktionen für Spiele (window.gameStorage)
// und Regale (window.shelfStorage) bereit, dazu die Backups (window.backup).
// Mehr vom Rechner bekommt die Oberfläche nicht zu sehen.
const gameStorage: GameStorageApi = {
  load: () => ipcRenderer.invoke(loadChannel),
  save: (games) => ipcRenderer.invoke(saveChannel, games),
}

const shelfStorage: ShelfStorageApi = {
  load: () => ipcRenderer.invoke(loadShelvesChannel),
  save: (shelves) => ipcRenderer.invoke(saveShelvesChannel, shelves),
}

const backup: BackupApi = {
  create: () => ipcRenderer.invoke(createBackupChannel),
  open: () => ipcRenderer.invoke(openBackupChannel),
  restore: (content) => ipcRenderer.invoke(restoreBackupChannel, content),
}

contextBridge.exposeInMainWorld('gameStorage', gameStorage)
contextBridge.exposeInMainWorld('shelfStorage', shelfStorage)
contextBridge.exposeInMainWorld('backup', backup)
