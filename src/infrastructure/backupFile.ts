import { existsSync } from 'node:fs'
import { copyFile, mkdir } from 'node:fs/promises'
import { basename, join } from 'node:path'

import { checkLibrary, type Library } from '../application/loadLibrary'
import { GameCollection } from '../domain/GameCollection'
import { errorMessage, fail, ok, type Result } from '../domain/Result'
import { ShelfCollection } from '../domain/ShelfCollection'
import type { BackupContent, BackupRestored } from './ipc/backupApi'
import { JsonFileGameRepository, readGameList, toStoredGameList } from './JsonFileGameRepository'
import { JsonFileShelfRepository, readShelfList } from './JsonFileShelfRepository'
import { isObject, readJson, writeJsonFile } from './jsonFile'

// Backups: Spiele und Regale zusammen in einer einzigen Datei, die man selbst irgendwo ablegt
// (USB-Stick, Cloud-Ordner, ...). So sieht die Datei aus:
//
//   {
//     "format": "BoardGame-Manager-Backup",
//     "version": 1,
//     "createdAt": "2026-12-31T14:03:00.000Z",
//     "gameList": [ ... wie in games.json ... ],
//     "shelfList": [ ... wie in shelves.json ... ]
//   }
//
// "format" zeigt, dass es wirklich ein Backup ist (und nicht z. B. eine games.json).
// "version" wird hochgezählt, falls sich der Aufbau der Datei einmal grundlegend ändert.
const backupFormat = 'BoardGame-Manager-Backup'
const backupVersion = 1

// Schreibt Spiele und Regale als Backup in die Datei. Eine Datei, die schon da ist, wird ersetzt.
export async function writeBackupFile(
  path: string,
  library: Library,
  createdAt: Date,
): Promise<void> {
  await writeJsonFile(
    path,
    {
      format: backupFormat,
      version: backupVersion,
      createdAt: createdAt.toISOString(),
      gameList: toStoredGameList(library.games.toData()),
      shelfList: library.shelves.toData(),
    },
    // Neben der eigenen Backup-Datei soll keine .bak-Datei auftauchen
    { keepBackup: false },
  )
}

// Liest eine Backup-Datei und prüft alles, was auch beim Start geprüft wird.
// Ändert nichts an der Sammlung.
export async function readBackupFile(path: string): Promise<Result<BackupContent>> {
  let result: Result<BackupContent>
  try {
    result = readBackupContent(await readJson(path))
  } catch (error) {
    result = fail(errorMessage(error))
  }

  if (result.ok) return result
  return fail(`Das Backup „${basename(path)}“ konnte nicht gelesen werden: ${result.error}`)
}

function readBackupContent(content: unknown): Result<BackupContent> {
  if (!isObject(content) || content['format'] !== backupFormat) {
    return fail('Die Datei ist kein Backup des BoardGame-Managers.')
  }
  const { version, createdAt } = content
  if (typeof version !== 'number' || version > backupVersion) {
    return fail('Das Backup stammt von einer neueren Version der App und kann nicht gelesen werden.')
  }
  if (typeof createdAt !== 'string') {
    return fail('Das Feld "createdAt" fehlt oder ist kein Text.')
  }

  const games = readGameList(content)
  if (!games.ok) return games
  const shelves = readShelfList(content)
  if (!shelves.ok) return shelves

  const backup = { createdAt, games: games.value, shelves: shelves.value }
  const checked = checkBackupContent(backup)
  return checked.ok ? ok(backup) : checked
}

// Prüft Spiele und Regale aus einem Backup mit denselben Regeln wie beim Start
export function checkBackupContent(backup: BackupContent): Result<Library> {
  const games = GameCollection.restore(backup.games)
  if (!games.ok) return games
  const shelves = ShelfCollection.restore(backup.shelves)
  if (!shelves.ok) return shelves

  return checkLibrary(games.value, shelves.value)
}

// Wo die Sammlung liegt und wohin der Stand vor dem Wiederherstellen gesichert wird
export interface LibraryFiles {
  gamesPath: string
  shelvesPath: string
  // In diesem Ordner bekommt jedes Wiederherstellen einen eigenen Unterordner
  safetyFolder: string
}

// Ersetzt alle Spiele und Regale durch die aus dem Backup.
//
// Vorher werden games.json und shelves.json, so wie sie gerade sind, in einen eigenen Ordner
// kopiert (z. B. "Sicherungen/vor-Wiederherstellung-2026-12-31_14-03-05").
// Kopiert wird die Datei selbst, ohne sie zu lesen: So klappt das auch, wenn sie kaputt ist.
export async function restoreBackup(
  backup: BackupContent,
  files: LibraryFiles,
  now: Date,
): Promise<Result<BackupRestored>> {
  // Was von der Oberfläche kommt, wird noch einmal geprüft, bevor es in den Dateien landet
  const library = checkBackupContent(backup)
  if (!library.ok) return library

  const safetyFolder = join(files.safetyFolder, `vor-Wiederherstellung-${timestamp(now)}`)
  try {
    await mkdir(safetyFolder, { recursive: true })
    for (const path of [files.gamesPath, files.shelvesPath]) {
      if (existsSync(path)) {
        await copyFile(path, join(safetyFolder, basename(path)))
      }
    }
  } catch (error) {
    // Ohne Sicherung des bisherigen Stands wird nichts überschrieben
    return fail(
      `Der bisherige Stand konnte nicht gesichert werden, deshalb wurde nichts geändert: ${errorMessage(error)}`,
    )
  }

  try {
    await new JsonFileShelfRepository(files.shelvesPath).save(library.value.shelves)
    await new JsonFileGameRepository(files.gamesPath).save(library.value.games)
  } catch (error) {
    return fail(
      `Das Wiederherstellen hat nicht geklappt: ${errorMessage(error)} ` +
        `Der vorherige Stand liegt in ${safetyFolder}.`,
    )
  }
  return ok({ safetyFolder })
}

// Zeitpunkt für Ordnernamen, in der Zeit des Rechners: 2026-12-31_14-03-05
function timestamp(date: Date): string {
  const twoDigits = (value: number) => String(value).padStart(2, '0')
  const day = `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`
  const time = [date.getHours(), date.getMinutes(), date.getSeconds()].map(twoDigits).join('-')
  return `${day}_${time}`
}
