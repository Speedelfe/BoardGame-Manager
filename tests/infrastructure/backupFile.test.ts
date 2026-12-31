// Tests für Backups: Spiele und Regale zusammen in einer Datei sichern und wiederherstellen.
// Alle Dateien landen in einem eigenen Ordner unter tests/.tmp, nie in der echten Spielesammlung.
import { existsSync } from 'node:fs'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'

import {
  readBackupFile,
  restoreBackup,
  writeBackupFile,
  type LibraryFiles,
} from '../../src/infrastructure/backupFile'
import type { BackupContent } from '../../src/infrastructure/ipc/backupApi'
import { JsonFileGameRepository } from '../../src/infrastructure/JsonFileGameRepository'
import { JsonFileShelfRepository } from '../../src/infrastructure/JsonFileShelfRepository'
import {
  azulData,
  bueroShelfData,
  dixitData,
  expectError,
  expectOk,
  games,
  gamesData,
  shelves,
  sofaShelfData,
  withTestFolder,
} from '../testData'

const createdAt = new Date('2026-12-31T14:03:00.000Z')

// Das Backup mit den drei Beispielspielen und den zwei Beispielregalen
const backup: BackupContent = {
  createdAt: createdAt.toISOString(),
  games: gamesData,
  shelves: [sofaShelfData, bueroShelfData],
}

// Wo die Sammlung im Testordner liegt
function libraryFiles(folder: string): LibraryFiles {
  return {
    gamesPath: join(folder, 'games.json'),
    shelvesPath: join(folder, 'shelves.json'),
    safetyFolder: join(folder, 'Sicherungen'),
  }
}

describe('Backup anlegen und lesen', () => {
  test('Ein angelegtes Backup enthält alle Spiele und Regale', () =>
    withTestFolder(async (folder) => {
      const path = join(folder, 'backup.json')
      await writeBackupFile(path, { games, shelves }, createdAt)

      expect(expectOk(await readBackupFile(path))).toEqual(backup)
    }))

  test('Die Datei ist als Backup gekennzeichnet', () =>
    withTestFolder(async (folder) => {
      const path = join(folder, 'backup.json')
      await writeBackupFile(path, { games, shelves }, createdAt)

      const content = JSON.parse(await readFile(path, 'utf8'))
      expect(content.format).toBe('BoardGame-Manager-Backup')
      expect(content.version).toBe(1)
      expect(content.createdAt).toBe('2026-12-31T14:03:00.000Z')
    }))

  test('Ein Backup überschreibt eine alte Datei ohne .bak-Kopie daneben', () =>
    withTestFolder(async (folder) => {
      const path = join(folder, 'backup.json')
      await writeFile(path, 'alt', 'utf8')
      await writeBackupFile(path, { games, shelves }, createdAt)

      expect(await readdir(folder)).toEqual(['backup.json'])
    }))

  test('Eine games.json ist kein Backup', () =>
    withTestFolder(async (folder) => {
      const path = join(folder, 'games.json')
      await new JsonFileGameRepository(path).save(games)

      expect(expectError(await readBackupFile(path))).toBe(
        'Das Backup „games.json“ konnte nicht gelesen werden: ' +
          'Die Datei ist kein Backup des BoardGame-Managers.',
      )
    }))

  test.each<[string, unknown, string]>([
    ['kein JSON', 'kein json', ''],
    [
      'neuere Version',
      { format: 'BoardGame-Manager-Backup', version: 2, createdAt: '', gameList: [], shelfList: [] },
      'Das Backup stammt von einer neueren Version der App',
    ],
    [
      'ohne Regale',
      { format: 'BoardGame-Manager-Backup', version: 1, createdAt: '', gameList: [] },
      'Das Feld "shelfList" mit der Liste der Regale fehlt.',
    ],
    [
      'Spiel in einem Regal, das es nicht gibt',
      {
        format: 'BoardGame-Manager-Backup',
        version: 1,
        createdAt: '',
        gameList: gamesData,
        shelfList: [bueroShelfData],
      },
      'Das Spiel "Flügelschlag" steht in einem Regal, das es nicht gibt.',
    ],
  ])('Backup %s ergibt einen Fehler', (_name, content, expected) =>
    withTestFolder(async (folder) => {
      const path = join(folder, 'backup.json')
      const text = typeof content === 'string' ? content : JSON.stringify(content)
      await writeFile(path, text, 'utf8')

      const message = expectError(await readBackupFile(path))
      expect(message).toMatch(/^Das Backup „backup.json“ konnte nicht gelesen werden: /)
      expect(message).toContain(expected)
    }))
})

describe('Backup wiederherstellen', () => {
  test('Spiele und Regale werden durch die aus dem Backup ersetzt', () =>
    withTestFolder(async (folder) => {
      const files = libraryFiles(folder)
      await new JsonFileGameRepository(files.gamesPath).save(games)

      const small: BackupContent = { ...backup, games: [dixitData], shelves: [bueroShelfData] }
      expectOk(await restoreBackup(small, files, createdAt))

      const loadedGames = expectOk(await new JsonFileGameRepository(files.gamesPath).load())
      const loadedShelves = expectOk(await new JsonFileShelfRepository(files.shelvesPath).load())
      expect(loadedGames.toData()).toEqual([dixitData])
      expect(loadedShelves.toData()).toEqual([bueroShelfData])
    }))

  test('Der Stand davor liegt unverändert im Ordner "Sicherungen"', () =>
    withTestFolder(async (folder) => {
      const files = libraryFiles(folder)
      await writeFile(files.gamesPath, 'kaputte Spieleliste', 'utf8')
      await writeFile(files.shelvesPath, 'kaputte Regale', 'utf8')

      const restored = expectOk(await restoreBackup(backup, files, createdAt))

      expect(restored.safetyFolder).toMatch(
        /Sicherungen[\\/]vor-Wiederherstellung-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}$/,
      )
      expect(await readFile(join(restored.safetyFolder, 'games.json'), 'utf8')).toBe(
        'kaputte Spieleliste',
      )
      expect(await readFile(join(restored.safetyFolder, 'shelves.json'), 'utf8')).toBe(
        'kaputte Regale',
      )
    }))

  test('Gibt es noch keine Sammlung, wird das Backup trotzdem wiederhergestellt', () =>
    withTestFolder(async (folder) => {
      const files = libraryFiles(folder)
      const restored = expectOk(await restoreBackup(backup, files, createdAt))

      expect(await readdir(restored.safetyFolder)).toEqual([])
      expect(existsSync(files.gamesPath)).toBe(true)
      expect(existsSync(files.shelvesPath)).toBe(true)
    }))

  test('Ein ungültiges Backup wird abgelehnt und nichts angefasst', () =>
    withTestFolder(async (folder) => {
      const files = libraryFiles(folder)
      await new JsonFileGameRepository(files.gamesPath).save(games)
      const invalid: BackupContent = { ...backup, games: [dixitData, { ...azulData, name: '' }] }

      expectError(await restoreBackup(invalid, files, createdAt))

      expect(expectOk(await new JsonFileGameRepository(files.gamesPath).load())).toEqual(games)
      expect(existsSync(files.safetyFolder)).toBe(false)
    }))
})
