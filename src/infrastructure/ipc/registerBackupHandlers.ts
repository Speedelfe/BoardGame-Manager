import { BrowserWindow, dialog, type IpcMain, type IpcMainInvokeEvent } from 'electron'
import { join } from 'node:path'

import { loadLibrary } from '../../application/loadLibrary'
import type { GameRepository } from '../../domain/GameRepository'
import { todayIsoDate } from '../../domain/LastPlayed'
import { errorMessage, fail, ok, type Result } from '../../domain/Result'
import type { ShelfRepository } from '../../domain/ShelfRepository'
import { readBackupFile, restoreBackup, writeBackupFile, type LibraryFiles } from '../backupFile'
import {
  createBackupChannel,
  openBackupChannel,
  restoreBackupChannel,
  type BackupContent,
  type BackupCreated,
  type BackupRestored,
} from './backupApi'

export interface BackupSetup {
  gameRepository: GameRepository
  shelfRepository: ShelfRepository
  files: LibraryFiles
  // Hier schlägt das Speicherfenster das Backup zuerst vor (der Ordner "Dokumente")
  suggestedFolder: string
}

// Nur Backup-Dateien in den Fenstern anzeigen
const backupFilters = [{ name: 'Backup (JSON)', extensions: ['json'] }]

// Hintergrundteil: beantwortet die Nachrichten der Oberfläche zu Backups
export function registerBackupHandlers(ipcMain: IpcMain, setup: BackupSetup): void {
  ipcMain.handle(
    createBackupChannel,
    async (event): Promise<Result<BackupCreated | null>> => {
      // Gesichert wird, was in den Dateien steht, also alles, was gespeichert ist
      const library = await loadLibrary(setup.gameRepository, setup.shelfRepository)
      if (!library.ok) {
        return fail(`Das Backup konnte nicht angelegt werden: ${library.error}`)
      }

      const chosen = await dialog.showSaveDialog(windowOf(event), {
        title: 'Backup speichern',
        defaultPath: join(setup.suggestedFolder, `BoardGame-Manager-Backup-${todayIsoDate()}.json`),
        filters: backupFilters,
      })
      if (chosen.canceled || chosen.filePath === undefined) return ok(null)

      try {
        await writeBackupFile(chosen.filePath, library.value, new Date())
      } catch (error) {
        return fail(`Das Backup konnte nicht gespeichert werden: ${errorMessage(error)}`)
      }
      return ok({
        path: chosen.filePath,
        gameCount: library.value.games.games.length,
        shelfCount: library.value.shelves.shelves.length,
      })
    },
  )

  ipcMain.handle(openBackupChannel, async (event): Promise<Result<BackupContent | null>> => {
    const chosen = await dialog.showOpenDialog(windowOf(event), {
      title: 'Backup zum Wiederherstellen auswählen',
      defaultPath: setup.suggestedFolder,
      filters: backupFilters,
      properties: ['openFile'],
    })
    const path = chosen.filePaths[0]
    if (chosen.canceled || path === undefined) return ok(null)

    return readBackupFile(path)
  })

  ipcMain.handle(
    restoreBackupChannel,
    (_event, backup: BackupContent): Promise<Result<BackupRestored>> =>
      restoreBackup(backup, setup.files, new Date()),
  )
}

// Das Fenster, aus dem die Nachricht kam. Die Auswahlfenster gehören zu ihm und liegen davor.
function windowOf(event: IpcMainInvokeEvent): BrowserWindow {
  const window = BrowserWindow.fromWebContents(event.sender)
  if (window === null) throw new Error('Das Fenster der App wurde nicht gefunden.')
  return window
}
