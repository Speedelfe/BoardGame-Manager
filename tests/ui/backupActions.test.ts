// Tests für den Programmablauf der Ansicht "Daten" (ui/backupActions)
// und für den Wechsel in diese Ansicht. Statt echter Fenster und Dateien gibt es feste Antworten.
import { describe, expect, test } from 'vitest'

import { fail, ok } from '../../src/domain/Result'
import { ShelfCollection } from '../../src/domain/ShelfCollection'
import type { BackupContent } from '../../src/infrastructure/ipc/backupApi'
import { createGameManager, initialState, type State } from '../../src/ui/gameManager'
import {
  collectionOf,
  dixit,
  dixitData,
  FakeBackupApi,
  games,
  MemoryGameRepository,
  MemoryShelfRepository,
  shelves,
  sofaShelf,
} from '../testData'

// Ein Backup mit nur einem Spiel (Dixit) und ohne Regale
const backup: BackupContent = {
  createdAt: '2026-12-31T14:03:00.000Z',
  games: [dixitData],
  shelves: [],
}

// Programmablauf mit den drei Beispielspielen und den zwei Beispielregalen.
// Die Repositorys geben beim Laden dasselbe zurück wie die gespeicherten Dateien.
function managerWith(
  backupApi: FakeBackupApi,
  changes: Partial<State> = {},
  gameRepository = new MemoryGameRepository(games),
  shelfRepository = new MemoryShelfRepository(shelves),
) {
  return createGameManager(
    { games: gameRepository, shelves: shelfRepository, backup: backupApi },
    { ...initialState(), collection: games, shelves, ...changes },
  )
}

describe('Wechsel in die Ansicht "Daten"', () => {
  test('Klick auf "Daten" zeigt die Ansicht ohne alte Meldung', () => {
    const manager = managerWith(new FakeBackupApi(), {
      backupView: { kind: 'failed', message: 'Alter Fehler' },
    })
    manager.showData()
    expect(manager.state.value.view).toBe('data')
    expect(manager.state.value.backupView).toEqual({ kind: 'idle' })
  })

  test('Mit ungespeicherten Eingaben wird erst nachgefragt', () => {
    const manager = managerWith(new FakeBackupApi())
    manager.showDetail(dixit)
    manager.editChosenGame()
    manager.changeName('Dixit Odyssey')

    manager.showData()
    expect(manager.state.value.view).toBe('games')
    expect(manager.state.value.pending).toEqual({ kind: 'showData' })

    manager.confirmDiscard()
    expect(manager.state.value.view).toBe('data')
    expect(manager.state.value.formOpen).toBe(false)
  })
})

describe('Backup anlegen', () => {
  test('Nach dem Anlegen steht da, wo es liegt', async () => {
    const created = { path: 'D:\\Backup.json', gameCount: 3, shelfCount: 2 }
    const manager = managerWith(new FakeBackupApi({ create: ok(created) }))
    await manager.createBackup()
    expect(manager.state.value.backupView).toEqual({ kind: 'created', created })
  })

  test('Abbrechen im Speicherfenster: keine Meldung', async () => {
    const manager = managerWith(new FakeBackupApi({ create: ok(null) }))
    await manager.createBackup()
    expect(manager.state.value.backupView).toEqual({ kind: 'idle' })
  })

  test('Fehler beim Anlegen wird angezeigt', async () => {
    const manager = managerWith(new FakeBackupApi({ create: fail('Kein Platz') }))
    await manager.createBackup()
    expect(manager.state.value.backupView).toEqual({ kind: 'failed', message: 'Kein Platz' })
  })

  test('Eine Ausnahme wird zur Fehlermeldung', async () => {
    const api = new FakeBackupApi()
    api.create = async () => {
      throw new Error('Kaputt')
    }
    const manager = managerWith(api)
    await manager.createBackup()
    expect(manager.state.value.backupView).toEqual({ kind: 'failed', message: 'Kaputt' })
    expect(manager.state.value.saving).toBe(false)
  })
})

describe('Backup wiederherstellen', () => {
  test('Nach dem Auswählen wird erst nachgefragt, noch nichts ersetzt', async () => {
    const api = new FakeBackupApi({ open: ok(backup) })
    const manager = managerWith(api)
    await manager.chooseBackupToRestore()
    expect(manager.state.value.backupView).toEqual({ kind: 'confirmRestore', backup })
    expect(api.restoredBackup).toBeNull()
  })

  test('"Abbrechen" bei der Nachfrage ändert nichts', async () => {
    const api = new FakeBackupApi({ open: ok(backup) })
    const manager = managerWith(api)
    await manager.chooseBackupToRestore()
    manager.cancelRestore()
    expect(manager.state.value.backupView).toEqual({ kind: 'idle' })
    expect(api.restoredBackup).toBeNull()
    expect(manager.state.value.collection).toBe(games)
  })

  test('Eine Datei, die kein Backup ist, ergibt eine Fehlermeldung', async () => {
    const manager = managerWith(new FakeBackupApi({ open: fail('Kein Backup') }))
    await manager.chooseBackupToRestore()
    expect(manager.state.value.backupView).toEqual({ kind: 'failed', message: 'Kein Backup' })
  })

  test('"Ja, ersetzen": Backup wird wiederhergestellt und die Sammlung neu geladen', async () => {
    const api = new FakeBackupApi({ open: ok(backup) })
    // Nach dem Wiederherstellen steht in den "Dateien" nur noch Dixit
    const gameRepository = new MemoryGameRepository(games)
    const shelfRepository = new MemoryShelfRepository(shelves)
    const manager = managerWith(
      api,
      { chosenGame: dixit, loadError: 'Alter Ladefehler' },
      gameRepository,
      shelfRepository,
    )
    manager.showShelfDetail(sofaShelf)

    await manager.chooseBackupToRestore()
    gameRepository.saved = collectionOf([dixitData])
    shelfRepository.saved = ShelfCollection.empty()
    await manager.confirmRestore()

    const state = manager.state.value
    expect(api.restoredBackup).toEqual(backup)
    expect(state.collection.games.map((game) => game.name.text)).toEqual(['Dixit'])
    expect(state.shelves.shelves).toEqual([])
    expect(state.loadError).toBeNull()
    expect(state.chosenGame).toBeNull()
    expect(state.shelfView.chosenShelf).toBeNull()
    expect(state.backupView).toEqual({
      kind: 'restored',
      backup,
      restored: { safetyFolder: 'Sicherungen/vor-Wiederherstellung' },
    })
  })

  test('Klappt das Wiederherstellen nicht, bleibt die Sammlung, wie sie war', async () => {
    const api = new FakeBackupApi({ open: ok(backup), restore: fail('Platte voll') })
    const manager = managerWith(api, { chosenGame: dixit })
    await manager.chooseBackupToRestore()
    await manager.confirmRestore()

    expect(manager.state.value.backupView).toEqual({ kind: 'failed', message: 'Platte voll' })
    expect(manager.state.value.collection).toBe(games)
    expect(manager.state.value.chosenGame).toBe(dixit)
  })
})
