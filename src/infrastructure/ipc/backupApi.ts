import type { GameData } from '../../domain/Game'
import type { Result } from '../../domain/Result'
import type { ShelfData } from '../../domain/Shelf'

// Wie bei Spielen und Regalen (siehe gameStorageApi.ts): Die Oberfläche schickt Nachrichten
// an den Hintergrundteil, um Backups anzulegen und wiederherzustellen.
// Die Fenster zum Auswählen der Datei öffnet der Hintergrundteil, die Oberfläche darf das nicht.
export interface BackupApi {
  // Fragt, wo das Backup hin soll, und legt es dort an. null = im Fenster auf "Abbrechen" geklickt.
  create(): Promise<Result<BackupCreated | null>>

  // Fragt nach einer Backup-Datei und liest sie, ändert aber noch nichts.
  // So kann die Oberfläche erst zeigen, was drinsteht, und nachfragen. null = abgebrochen.
  open(): Promise<Result<BackupContent | null>>

  // Ersetzt alle Spiele und Regale durch die aus dem Backup.
  // Vorher wird der bisherige Stand noch in einen Ordner gesichert.
  restore(backup: BackupContent): Promise<Result<BackupRestored>>
}

// Was in einer Backup-Datei steht, als einfache Daten
export interface BackupContent {
  // Wann das Backup angelegt wurde (ISO-Zeitpunkt, z. B. "2026-12-31T14:03:00.000Z")
  createdAt: string
  games: GameData[]
  shelves: ShelfData[]
}

export interface BackupCreated {
  path: string
  gameCount: number
  shelfCount: number
}

export interface BackupRestored {
  // Der Ordner, in dem der Stand vor dem Wiederherstellen liegt
  safetyFolder: string
}

// Namen der Nachrichten
export const createBackupChannel = 'backup:create'
export const openBackupChannel = 'backup:open'
export const restoreBackupChannel = 'backup:restore'
