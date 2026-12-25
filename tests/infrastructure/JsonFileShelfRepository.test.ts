// Tests für Laden und Speichern der Regale. Sie liegen in einer eigenen Datei, getrennt von den Spielen.
// Alle Dateien landen in einem eigenen Ordner unter tests/.tmp, nie in der echten Spielesammlung.
import { existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { describe, expect, test } from 'vitest'

import type { ShelfData } from '../../src/domain/Shelf'
import { ShelfCollection } from '../../src/domain/ShelfCollection'
import { JsonFileGameRepository } from '../../src/infrastructure/JsonFileGameRepository'
import { JsonFileShelfRepository } from '../../src/infrastructure/JsonFileShelfRepository'
import { expectError, expectOk, games, gamesData, withTestFolder } from '../testData'

const sofaData: ShelfData = { id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', name: 'Sofaschrank' }
const bueroData: ShelfData = { id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', name: 'Büroregal' }
const shelvesData = [sofaData, bueroData]
const shelves = expectOk(ShelfCollection.restore(shelvesData))

// Lädt die Regale aus der Datei und gibt sie als einfache Daten zurück
async function loadShelves(path: string): Promise<ShelfData[]> {
  return expectOk(await new JsonFileShelfRepository(path).load()).toData()
}

// Lädt die Spiele aus der Datei und gibt sie als einfache Daten zurück
async function loadGames(path: string) {
  return expectOk(await new JsonFileGameRepository(path).load()).toData()
}

async function loadError(path: string): Promise<string> {
  return expectError(await new JsonFileShelfRepository(path).load())
}

describe('Regale laden und speichern', () => {
  test('Fehlende Datei ergibt keine Regale', () =>
    withTestFolder(async (folder) => {
      expect(await loadShelves(join(folder, 'gibtsnicht.json'))).toEqual([])
    }))

  test('Gespeicherte Regale werden genauso wieder geladen', () =>
    withTestFolder(async (folder) => {
      const path = join(folder, 'shelves.json')
      await new JsonFileShelfRepository(path).save(shelves)
      expect(await loadShelves(path)).toEqual(shelvesData)
    }))

  test('Die Sicherungskopie enthält den Stand vor dem letzten Speichern', () =>
    withTestFolder(async (folder) => {
      const path = join(folder, 'shelves.json')
      const repository = new JsonFileShelfRepository(path)
      await repository.save(expectOk(ShelfCollection.restore([sofaData])))
      await repository.save(shelves)

      expect(await loadShelves(path)).toEqual(shelvesData)
      expect(await loadShelves(path + '.bak')).toEqual([sofaData])
    }))

  test('Eine kaputte Datei bleibt beim Speichern als Sicherungskopie erhalten', () =>
    withTestFolder(async (folder) => {
      const path = join(folder, 'shelves.json')
      await writeFile(path, 'kein json', 'utf8')
      await new JsonFileShelfRepository(path).save(shelves)

      expect(await loadShelves(path)).toEqual(shelvesData)
      expect(await readFile(path + '.bak', 'utf8')).toBe('kein json')
    }))
})

describe('Spiele und Regale in getrennten Dateien', () => {
  test('Regale speichern legt nur die Regal-Datei an', () =>
    withTestFolder(async (folder) => {
      await new JsonFileShelfRepository(join(folder, 'shelves.json')).save(shelves)

      expect(existsSync(join(folder, 'shelves.json'))).toBe(true)
      expect(existsSync(join(folder, 'games.json'))).toBe(false)
    }))

  test('Spiele und Regale nebeneinander speichern: beide bleiben, wie sie sind', () =>
    withTestFolder(async (folder) => {
      const gamesPath = join(folder, 'games.json')
      const shelvesPath = join(folder, 'shelves.json')
      await new JsonFileGameRepository(gamesPath).save(games)
      await new JsonFileShelfRepository(shelvesPath).save(shelves)
      await new JsonFileGameRepository(gamesPath).save(games)

      expect(await loadGames(gamesPath)).toEqual(gamesData)
      expect(await loadShelves(shelvesPath)).toEqual(shelvesData)
    }))
})

describe('Fehler beim Laden der Regale', () => {
  // Schreibt eine Datei mit dieser Regal-Liste, auch mit ungültigen Regalen
  async function writeShelfList(path: string, shelfList: unknown): Promise<void> {
    await writeFile(path, JSON.stringify({ shelfList }), 'utf8')
  }

  test('Kaputte Datei ergibt einen Fehler mit dem Dateipfad', () =>
    withTestFolder(async (folder) => {
      const path = join(folder, 'shelves.json')
      await writeFile(path, 'kein json', 'utf8')
      const message = await loadError(path)
      expect(message).toMatch(/^Die Regale/)
      expect(message).toContain(resolve(path))
    }))

  test.each([['[]'], ['{ "gameList": [] }']])('Datei %s ohne Regal-Liste ergibt einen Fehler', (content) =>
    withTestFolder(async (folder) => {
      const path = join(folder, 'shelves.json')
      await writeFile(path, content, 'utf8')
      expect(await loadError(path)).toContain('Das Feld "shelfList" mit der Liste der Regale fehlt.')
    }))

  test.each<[unknown, string]>([
    ['Sofaschrank', 'Das Feld "shelfList" ist keine Liste.'],
    [['Sofaschrank'], 'Regal Nr. 1 ist kein gültiger Eintrag.'],
    [[sofaData, { name: 'Büroregal' }], 'Regal Nr. 2: Das Feld "id" fehlt oder ist kein Text.'],
    [[{ id: sofaData.id, name: 7 }], 'Regal Nr. 1: Das Feld "name" fehlt oder ist kein Text.'],
    [[sofaData, { ...bueroData, name: 'sofaschrank' }], 'Den Regalnamen "sofaschrank" gibt es mehrfach.'],
  ])('Ungültige Regal-Liste %j ergibt einen Fehler', (shelfList, expected) =>
    withTestFolder(async (folder) => {
      const path = join(folder, 'shelves.json')
      await writeShelfList(path, shelfList)
      expect(await loadError(path)).toContain(`konnten nicht gelesen werden: ${expected}`)
    }))
})
