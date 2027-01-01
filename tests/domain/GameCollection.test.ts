// Tests für die Sammlung: hinzufügen, ändern, löschen, sortieren und gespeicherte Daten prüfen
import { describe, expect, test } from 'vitest'

import { noDetails, type GameData } from '../../src/domain/Game'
import { GameCollection } from '../../src/domain/GameCollection'
import { GameId } from '../../src/domain/GameId'
import { GameName } from '../../src/domain/GameName'
import { PlayerCount } from '../../src/domain/PlayerCount'
import {
  azul,
  azulData,
  bueroShelf,
  sofaShelf,
  collectionOf,
  dixit,
  dixitData,
  expectError,
  expectOk,
  fluegelschlag,
  fluegelschlagData,
  games,
  gamesData,
  names,
  noDetailsData,
} from '../testData'

const name = (text: string) => expectOk(GameName.create(text))
const count = (value: number) => expectOk(PlayerCount.fromNumbers(value, null))

describe('Hinzufügen', () => {
  test('Neues Spiel wird hinten an die Sammlung angehängt', () => {
    const { collection, game } = expectOk(games.add(name('Monopoly'), count(4)))
    expect(names(collection.games)).toEqual(['Dixit', 'Azul', 'Flügelschlag', 'Monopoly'])
    expect(game.playerCount.min).toBe(4)
  })

  test('Neues Spiel bekommt eine neue ID', () => {
    const { game } = expectOk(games.add(name('Monopoly'), count(4)))
    expect(games.findById(game.id)).toBeNull()
  })

  test.each(['Dixit', 'dixit', 'DIXIT'])('Vorhandener Name "%s" wird abgelehnt', (text) => {
    expect(expectError(games.add(name(text), count(3)))).toBe(`Das Spiel "${text}" gibt es schon.`)
  })

  test('Hinzufügen ändert die ursprüngliche Sammlung nicht', () => {
    games.add(name('Monopoly'), count(4))
    expect(names(games.games)).toEqual(['Dixit', 'Azul', 'Flügelschlag'])
  })
})

describe('Ändern', () => {
  test('Geändertes Spiel ersetzt das alte an derselben Stelle und behält die ID', () => {
    const { collection, game } = expectOk(
      games.change(azul.id, name('Azul Sommerpavillon'), count(2)),
    )
    expect(names(collection.games)).toEqual(['Dixit', 'Azul Sommerpavillon', 'Flügelschlag'])
    expect(collection.games[1]?.playerCount.min).toBe(2)
    expect(game.id.equals(azul.id)).toBe(true)
  })

  test('Die freiwilligen Angaben werden beim Hinzufügen und Ändern übernommen', () => {
    const details = fluegelschlag.details
    expect(expectOk(games.add(name('Monopoly'), count(4), details)).game.details).toEqual(details)
    expect(expectOk(games.change(dixit.id, name('Dixit'), count(3), details)).game.details).toEqual(
      details,
    )
  })

  test('Ändern ändert die Anzahl der Spiele nicht', () => {
    const { collection } = expectOk(games.change(dixit.id, name('Dixit'), count(8)))
    expect(collection.games).toHaveLength(games.games.length)
  })

  test('Ein Spiel darf seinen eigenen Namen behalten', () => {
    const { game } = expectOk(games.change(dixit.id, name('Dixit'), count(3)))
    expect(game.name.text).toBe('Dixit')
  })

  test('Ein Spiel darf nicht den Namen eines anderen Spiels bekommen', () => {
    const message = expectError(games.change(dixit.id, name('azul'), count(3)))
    expect(message).toBe('Das Spiel "azul" gibt es schon.')
  })

  test('Ein unbekanntes Spiel kann nicht geändert werden', () => {
    expect(games.change(GameId.create(), name('Monopoly'), count(4)).ok).toBe(false)
  })
})

describe('Spiele in einem Regal', () => {
  test('Nur die Spiele dieses Regals, alphabetisch sortiert', () => {
    const collection = collectionOf([
      fluegelschlagData,
      { ...dixitData, shelfId: bueroShelf.id.value },
      { ...azulData, shelfId: sofaShelf.id.value },
    ])
    expect(names(collection.gamesOnShelf(sofaShelf.id))).toEqual(['Azul', 'Flügelschlag'])
    expect(names(collection.gamesOnShelf(bueroShelf.id))).toEqual(['Dixit'])
  })

  test('Ein Regal ohne Spiele ergibt eine leere Liste', () => {
    expect(games.gamesOnShelf(bueroShelf.id)).toEqual([])
  })
})

describe('Löschen', () => {
  test('Gelöschtes Spiel ist nicht mehr in der Sammlung', () => {
    expect(names(games.remove(azul.id).games)).toEqual(['Dixit', 'Flügelschlag'])
  })

  test('Löschen eines unbekannten Spiels ändert nichts', () => {
    expect(names(games.remove(GameId.create()).games)).toEqual(names(games.games))
  })
})

describe('Erweiterungen', () => {
  // Hier sind Dixit und Azul Erweiterungen von Flügelschlag
  const withExpansions = collectionOf([
    fluegelschlagData,
    { ...dixitData, expansionOf: fluegelschlagData.id },
    { ...azulData, expansionOf: fluegelschlagData.id },
  ])
  const details = (baseId: GameId | null) => ({ ...noDetails, expansionOf: baseId })

  test('Die Erweiterungen eines Grundspiels, alphabetisch sortiert', () => {
    expect(names(withExpansions.expansionsOf(fluegelschlag.id))).toEqual(['Azul', 'Dixit'])
  })

  test('In der Hauptliste stehen Erweiterungen direkt unter ihrem Grundspiel', () => {
    // "Al Cabohne" gehört zu "Bohnanza" und steht deshalb nicht alphabetisch ganz oben
    const bohnanzaId = '44444444-4444-4444-4444-444444444444'
    const collection = collectionOf([
      { ...dixitData, name: 'Zug um Zug' },
      { ...azulData, name: 'Zug um Zug Europa', expansionOf: dixitData.id },
      { ...fluegelschlagData, name: 'Bohnanza', id: bohnanzaId },
      {
        ...dixitData,
        id: '55555555-5555-5555-5555-555555555555',
        name: 'Al Cabohne',
        expansionOf: bohnanzaId,
      },
      { ...dixitData, id: '66666666-6666-6666-6666-666666666666', name: 'Carcassonne' },
    ])
    expect(names(collection.sortedForList())).toEqual([
      'Bohnanza',
      'Al Cabohne',
      'Carcassonne',
      'Zug um Zug',
      'Zug um Zug Europa',
    ])
  })

  test('Ohne Erweiterungen ist die Hauptliste einfach alphabetisch', () => {
    expect(names(games.sortedForList())).toEqual(names(games.sortedByName()))
  })

  test('Ein Spiel ohne Erweiterungen ergibt eine leere Liste', () => {
    expect(games.expansionsOf(fluegelschlag.id)).toEqual([])
  })

  test('Als Grundspiel kommen nur Spiele in Frage, die selbst keine Erweiterung sind', () => {
    expect(names(withExpansions.possibleBaseGames())).toEqual(['Flügelschlag'])
    expect(names(games.possibleBaseGames())).toEqual(['Azul', 'Dixit', 'Flügelschlag'])
  })

  test('Das bearbeitete Spiel kommt nicht als sein eigenes Grundspiel in Frage', () => {
    expect(names(games.possibleBaseGames(azul.id))).toEqual(['Dixit', 'Flügelschlag'])
  })

  test('Ein neues Spiel kann eine Erweiterung sein', () => {
    const { game } = expectOk(
      games.add(name('Flügelschlag Europa'), count(5), details(fluegelschlag.id)),
    )
    expect(game.details.expansionOf?.equals(fluegelschlag.id)).toBe(true)
  })

  test('Ein vorhandenes Spiel kann zur Erweiterung werden und wieder aufhören, eine zu sein', () => {
    const { collection } = expectOk(
      games.change(dixit.id, name('Dixit'), count(3), details(fluegelschlag.id)),
    )
    expect(names(collection.expansionsOf(fluegelschlag.id))).toEqual(['Dixit'])

    const back = expectOk(collection.change(dixit.id, name('Dixit'), count(3), details(null)))
    expect(back.collection.expansionsOf(fluegelschlag.id)).toEqual([])
  })

  test('Das Grundspiel muss es in der Sammlung geben', () => {
    const message = expectError(games.add(name('Monopoly'), count(4), details(GameId.create())))
    expect(message).toBe('Das Grundspiel gibt es in der Sammlung nicht.')
  })

  test('Ein Spiel kann keine Erweiterung von sich selbst sein', () => {
    const message = expectError(games.change(dixit.id, name('Dixit'), count(3), details(dixit.id)))
    expect(message).toBe('Ein Spiel kann keine Erweiterung von sich selbst sein.')
  })

  test('Eine Erweiterung kann kein Grundspiel sein (nur eine Ebene)', () => {
    const message = expectError(withExpansions.add(name('Monopoly'), count(4), details(dixit.id)))
    expect(message).toBe(
      '"Dixit" ist selbst eine Erweiterung und kann deshalb kein Grundspiel sein.',
    )
  })

  test('Ein Spiel mit Erweiterungen kann selbst keine Erweiterung werden', () => {
    const { collection } = expectOk(withExpansions.add(name('Monopoly'), count(4)))
    const monopoly = collection.games.at(-1)?.id ?? null
    const message = expectError(
      collection.change(fluegelschlag.id, name('Flügelschlag'), count(1), details(monopoly)),
    )
    expect(message).toBe(
      'Das Spiel hat selbst Erweiterungen und kann deshalb keine Erweiterung sein.',
    )
  })

  test('Beim Löschen des Grundspiels werden seine Erweiterungen mit gelöscht', () => {
    const collection = collectionOf([
      { ...dixitData, expansionOf: fluegelschlagData.id },
      fluegelschlagData,
      azulData,
    ])
    expect(names(collection.remove(fluegelschlag.id).games)).toEqual(['Azul'])
  })

  test('Beim Löschen einer Erweiterung bleiben Grundspiel und andere Erweiterungen', () => {
    expect(names(withExpansions.remove(dixit.id).games)).toEqual(['Flügelschlag', 'Azul'])
  })

  test('"Erweiterung von" bleibt beim Wiederherstellen erhalten', () => {
    const data = [{ ...dixitData, expansionOf: fluegelschlagData.id }, fluegelschlagData]
    expect(collectionOf(data).toData()).toEqual(data)
  })

  test.each<[GameData[], string]>([
    [
      [{ ...dixitData, expansionOf: azulData.id }],
      'Spiel "Dixit": Das Grundspiel gibt es in der Sammlung nicht.',
    ],
    [
      [{ ...dixitData, expansionOf: dixitData.id }],
      'Spiel "Dixit": Ein Spiel kann keine Erweiterung von sich selbst sein.',
    ],
    [
      [
        { ...dixitData, expansionOf: azulData.id },
        { ...azulData, expansionOf: fluegelschlagData.id },
        fluegelschlagData,
      ],
      'Spiel "Dixit": "Azul" ist selbst eine Erweiterung und kann deshalb kein Grundspiel sein.',
    ],
    [
      [{ ...dixitData, expansionOf: 'abc' }],
      'Spiel "Dixit": Das Grundspiel hat keine gültige ID (abc).',
    ],
  ])('Ungültiges "Erweiterung von" in gespeicherten Daten wird erkannt (%#)', (data, expected) => {
    expect(expectError(GameCollection.restore(data))).toBe(expected)
  })
})

describe('Kombinierbare Spiele', () => {
  // Hier ist Dixit mit Azul und mit Flügelschlag kombinierbar (Azul und Flügelschlag nicht miteinander)
  const withLinks = collectionOf([
    { ...dixitData, combinableWith: [fluegelschlagData.id, azulData.id] },
    { ...azulData, combinableWith: [dixitData.id] },
    { ...fluegelschlagData, combinableWith: [dixitData.id] },
  ])
  const details = (...partners: GameId[]) => ({ ...noDetails, combinableWith: partners })
  // Die Namen der kombinierbaren Spiele eines Spiels in einer Sammlung
  const partnersOf = (collection: GameCollection, id: GameId) =>
    names(collection.combinableWith(id))

  test('Die kombinierbaren Spiele eines Spiels, alphabetisch sortiert', () => {
    expect(partnersOf(withLinks, dixit.id)).toEqual(['Azul', 'Flügelschlag'])
    expect(partnersOf(withLinks, azul.id)).toEqual(['Dixit'])
  })

  test('Ein Spiel ohne kombinierbare Spiele ergibt eine leere Liste', () => {
    expect(games.combinableWith(dixit.id)).toEqual([])
  })

  test('Als kombinierbar kommen alle eigenständigen Spiele außer dem bearbeiteten in Frage', () => {
    const withExpansion = collectionOf([
      fluegelschlagData,
      { ...dixitData, expansionOf: fluegelschlagData.id },
      azulData,
    ])
    expect(names(withExpansion.possibleCombinableGames())).toEqual(['Azul', 'Flügelschlag'])
    expect(names(games.possibleCombinableGames(azul.id))).toEqual(['Dixit', 'Flügelschlag'])
  })

  test('Ein neues Spiel wird auch beim anderen Spiel als kombinierbar eingetragen', () => {
    const { collection, game } = expectOk(
      games.add(name('Dixit Odyssey'), count(3), details(dixit.id)),
    )
    expect(partnersOf(collection, game.id)).toEqual(['Dixit'])
    expect(partnersOf(collection, dixit.id)).toEqual(['Dixit Odyssey'])
  })

  test('Beim Ändern wird die Verbindung bei beiden Spielen eingetragen', () => {
    const { collection } = expectOk(
      games.change(azul.id, name('Azul'), count(4), details(fluegelschlag.id)),
    )
    expect(partnersOf(collection, azul.id)).toEqual(['Flügelschlag'])
    expect(partnersOf(collection, fluegelschlag.id)).toEqual(['Azul'])
  })

  test('Wird die Verbindung bei einem Spiel entfernt, ist sie bei beiden weg', () => {
    // Bei Azul wird Dixit ausgetragen, Dixit behält nur Flügelschlag
    const { collection } = expectOk(withLinks.change(azul.id, name('Azul'), count(4), details()))
    expect(partnersOf(collection, azul.id)).toEqual([])
    expect(partnersOf(collection, dixit.id)).toEqual(['Flügelschlag'])
  })

  test('Andere Änderungen lassen die Verbindungen, wie sie sind', () => {
    const azulDetails = withLinks.findById(azul.id)?.details
    const { collection } = expectOk(
      withLinks.change(azul.id, name('Azul Sommerpavillon'), count(2), azulDetails),
    )
    expect(collection.toData().map((game) => game.combinableWith)).toEqual(
      withLinks.toData().map((game) => game.combinableWith),
    )
  })

  test('Ein Spiel doppelt gewählt steht nur einmal da', () => {
    const { game } = expectOk(
      games.change(azul.id, name('Azul'), count(4), details(dixit.id, dixit.id)),
    )
    expect(game.details.combinableWith).toHaveLength(1)
  })

  test('Ein Spiel kann nicht mit sich selbst kombinierbar sein', () => {
    const message = expectError(games.change(dixit.id, name('Dixit'), count(3), details(dixit.id)))
    expect(message).toBe('Ein Spiel kann nicht mit sich selbst kombinierbar sein.')
  })

  test('Das kombinierbare Spiel muss es in der Sammlung geben', () => {
    const message = expectError(games.add(name('Monopoly'), count(4), details(GameId.create())))
    expect(message).toBe('Ein kombinierbares Spiel gibt es in der Sammlung nicht.')
  })

  test('Eine Erweiterung kann nicht als kombinierbar gewählt werden', () => {
    const withExpansion = collectionOf([
      fluegelschlagData,
      { ...dixitData, expansionOf: fluegelschlagData.id },
    ])
    const message = expectError(withExpansion.add(name('Monopoly'), count(4), details(dixit.id)))
    expect(message).toBe('"Dixit" ist eine Erweiterung und kann deshalb nicht kombinierbar sein.')
  })

  test('Eine Erweiterung kann selbst keine kombinierbaren Spiele haben', () => {
    const message = expectError(
      games.add(name('Dixit Odyssey'), count(3), {
        ...details(azul.id),
        expansionOf: dixit.id,
      }),
    )
    expect(message).toBe('Eine Erweiterung kann nicht mit anderen Spielen kombinierbar sein.')
  })

  test('Beim Löschen verschwindet das Spiel bei den anderen aus "Kombinierbar mit"', () => {
    const collection = withLinks.remove(dixit.id)
    expect(partnersOf(collection, azul.id)).toEqual([])
    expect(partnersOf(collection, fluegelschlag.id)).toEqual([])
  })

  test('"Kombinierbar mit" bleibt beim Wiederherstellen erhalten', () => {
    const data = [
      { ...dixitData, combinableWith: [azulData.id] },
      { ...azulData, combinableWith: [dixitData.id] },
    ]
    expect(collectionOf(data).toData()).toEqual(data)
  })

  test.each<[GameData[], string]>([
    [
      [{ ...dixitData, combinableWith: [azulData.id] }],
      'Spiel "Dixit": Ein kombinierbares Spiel gibt es in der Sammlung nicht.',
    ],
    [
      [{ ...dixitData, combinableWith: [dixitData.id] }],
      'Spiel "Dixit": Ein Spiel kann nicht mit sich selbst kombinierbar sein.',
    ],
    [
      [{ ...dixitData, combinableWith: [azulData.id] }, azulData],
      'Spiel "Dixit" ist mit "Azul" kombinierbar, aber bei "Azul" fehlt umgekehrt "Dixit".',
    ],
    [
      [
        { ...dixitData, combinableWith: [azulData.id] },
        { ...azulData, combinableWith: [dixitData.id], expansionOf: fluegelschlagData.id },
        fluegelschlagData,
      ],
      'Spiel "Dixit": "Azul" ist eine Erweiterung und kann deshalb nicht kombinierbar sein.',
    ],
    [
      [{ ...dixitData, combinableWith: ['abc'] }],
      'Spiel "Dixit": Ein kombinierbares Spiel hat keine gültige ID (abc).',
    ],
  ])('Ungültiges "Kombinierbar mit" in gespeicherten Daten wird erkannt (%#)', (data, expected) => {
    expect(expectError(GameCollection.restore(data))).toBe(expected)
  })
})

describe('Sortieren', () => {
  // Sammlung nur aus Namen, für die Sortier-Tests
  const sortedNames = (gameNames: string[]) => {
    const data = gameNames.map((text) => ({
      ...noDetailsData,
      id: GameId.create().value,
      name: text,
      playerCountMin: 2,
      playerCountMax: null,
      playerCountOpenEnded: false,
    }))
    return names(collectionOf(data).sortedByName())
  }

  test('Spiele werden alphabetisch sortiert', () => {
    expect(names(games.sortedByName())).toEqual(['Azul', 'Dixit', 'Flügelschlag'])
  })

  test('Beim Sortieren ist Groß- und Kleinschreibung egal', () => {
    expect(sortedNames(['dixit', 'Azul', 'carcassonne', 'Brass'])).toEqual([
      'Azul',
      'Brass',
      'carcassonne',
      'dixit',
    ])
  })

  test('Umlaute werden wie im Wörterbuch einsortiert', () => {
    // Ä zählt wie A, Ü wie U. Danach wird Buchstabe für Buchstabe verglichen:
    // "Ärger" (Ä-r) vor "Azul" (A-z), und "Überleben" (Ü-b-e) vor "Ubongo" (U-b-o).
    expect(sortedNames(['Zug um Zug', 'Azul', 'Ubongo', 'Ärger', 'Überleben'])).toEqual([
      'Ärger',
      'Azul',
      'Überleben',
      'Ubongo',
      'Zug um Zug',
    ])
  })

  test('Sortieren ändert die Reihenfolge in der Sammlung nicht', () => {
    games.sortedByName()
    expect(names(games.games)).toEqual(['Dixit', 'Azul', 'Flügelschlag'])
  })

  test('Leere Sammlung sortieren ergibt eine leere Liste', () => {
    expect(GameCollection.empty().sortedByName()).toEqual([])
  })
})

describe('Gespeicherte Daten prüfen', () => {
  const restoreError = (data: GameData[]) => expectError(GameCollection.restore(data))

  test('Gültige Daten ergeben die Sammlung und lassen sich wieder in Daten umwandeln', () => {
    expect(expectOk(GameCollection.restore(gamesData)).toData()).toEqual(gamesData)
  })

  test('Leere Liste ist in Ordnung', () => {
    expect(expectOk(GameCollection.restore([])).games).toEqual([])
  })

  test('Spiel mit leerer ID wird erkannt', () => {
    const message = restoreError([dixitData, { ...azulData, id: GameId.emptyValue }])
    expect(message).toBe('Diese Spiele haben eine leere ID: "Azul"')
  })

  test('Spiel mit ungültiger ID wird erkannt', () => {
    const message = restoreError([dixitData, { ...azulData, id: 'abc' }])
    expect(message).toBe('Diese Spiele haben eine ungültige ID: "Azul" (abc)')
  })

  test('Spiele mit gleicher ID werden erkannt', () => {
    const copy = { ...dixitData, name: 'Kopie von Dixit' }
    const message = restoreError([dixitData, azulData, copy])
    expect(message).toMatch(/^Diese Spiele haben die gleiche ID:/)
    expect(message).toContain('"Dixit"')
    expect(message).toContain('"Kopie von Dixit"')
    expect(message).toContain(dixitData.id)
    expect(message).not.toContain('Azul')
  })

  test.each(['', '   '])('Spiel ohne Namen ("%s") wird erkannt', (text) => {
    const message = restoreError([dixitData, { ...azulData, name: text }])
    expect(message).toBe(`Diese Spiele haben keinen Namen (ID): ${azulData.id}`)
  })

  test.each([0, -3, 101])('Spiel mit ungültiger Spieleranzahl %d wird erkannt', (players) => {
    const message = restoreError([dixitData, { ...azulData, playerCountMin: players }])
    expect(message).toBe(`Diese Spiele haben eine ungültige Spieleranzahl: "Azul" (${players})`)
  })

  test.each<[Partial<GameData>, string]>([
    [{ playerCountMin: 5, playerCountMax: 2 }, '5–2'],
    [{ playerCountMin: 2, playerCountMax: 101 }, '2–101'],
    [
      { playerCountMin: 2, playerCountMax: 5, playerCountOpenEnded: true },
      '2–5, nach oben offen',
    ],
  ])('Spiel mit ungültiger Spieleranzahl von-bis %j wird erkannt', (playerCount, shown) => {
    const message = restoreError([dixitData, { ...azulData, ...playerCount }])
    expect(message).toBe(`Diese Spiele haben eine ungültige Spieleranzahl: "Azul" (${shown})`)
  })

  test('Der Spielmodus bleibt erhalten, auch wenn er fehlt', () => {
    const data = [
      { ...dixitData, gameMode: 'cooperative' },
      { ...azulData, gameMode: 'competitive' },
      { ...fluegelschlagData, gameMode: null },
    ]
    const restored = expectOk(GameCollection.restore(data))

    expect(restored.games.map((game) => game.details.mode)).toEqual([
      'cooperative',
      'competitive',
      null,
    ])
    expect(restored.toData()).toEqual(data)
  })

  test('Spieleranzahl von-bis und nach oben offen bleiben erhalten', () => {
    const data = [
      { ...dixitData, playerCountMin: 2, playerCountMax: 5 },
      { ...azulData, playerCountMin: 4, playerCountOpenEnded: true },
    ]
    const restored = expectOk(GameCollection.restore(data))

    expect(restored.games.map((game) => game.playerCount.text)).toEqual([
      '2–5 Spieler',
      'ab 4 Spieler',
    ])
    expect(restored.toData()).toEqual(data)
  })

  test.each(['Dixit', 'dixit', ' DIXIT '])('Doppelter Spielname "%s" wird erkannt', (text) => {
    const message = restoreError([dixitData, azulData, { ...fluegelschlagData, name: text }])
    expect(message).toBe('Diese Spielnamen gibt es mehrfach: "Dixit"')
  })

  test('IDs werden vor dem Inhalt geprüft', () => {
    const message = restoreError([{ ...dixitData, id: GameId.emptyValue, name: '' }])
    expect(message).toContain('leere ID')
  })

  test.each<[Partial<GameData>, string]>([
    [{ playTimeMin: 0 }, 'Die Spieldauer muss mindestens 1 Minute sein.'],
    [{ playTimeMin: 60, playTimeMax: 30 }, 'Bei der Spieldauer darf "von" nicht größer als "bis" sein.'],
    [{ playTimeMin: null, playTimeMax: 30 }, 'Die Spieldauer hat ein "bis", aber kein "von".'],
    [
      { playTimeMin: null, playTimeOpenEnded: true },
      'Die Spieldauer ist nach oben offen, hat aber kein "von".',
    ],
    [
      { playTimeMin: 30, playTimeMax: 60, playTimeOpenEnded: true },
      'Eine Spieldauer, die nach oben offen ist, kann kein "bis" haben.',
    ],
    [{ lastPlayed: '2026-02-30' }, '"2026-02-30" ist kein gültiges Datum.'],
    [{ genre: 'quatsch' }, '"quatsch" ist kein bekanntes Genre.'],
    [{ gameMode: 'quatsch' }, '"quatsch" ist kein bekannter Spielmodus.'],
    [{ rating: 0 }, 'Die Bewertung muss eine ganze Zahl von 1 bis 10 sein.'],
    [{ rating: 7.5 }, 'Die Bewertung muss eine ganze Zahl von 1 bis 10 sein.'],
    [{ shelfId: 'abc' }, 'Das Regal hat keine gültige ID (abc).'],
    [{ genre: null, secondaryGenres: ['card'] }, 'Nebengenres gehen nur zusammen mit einem Genre.'],
    [{ genre: 'card', secondaryGenres: ['card'] }, 'Das Genre kann nicht zugleich Nebengenre sein.'],
  ])('Ungültige freiwillige Angabe %j wird mit dem Spielnamen gemeldet', (changes, expected) => {
    const message = restoreError([dixitData, { ...azulData, ...changes }])
    expect(message).toBe(`Spiel "Azul": ${expected}`)
  })

  test('Eine Spieldauer nach oben offen bleibt beim Wiederherstellen erhalten', () => {
    const data = [{ ...dixitData, playTimeMin: 60, playTimeOpenEnded: true }]
    const collection = expectOk(GameCollection.restore(data))
    expect(collection.games[0]?.details.playTime?.text).toBe('ab 60 Minuten')
    expect(collection.toData()).toEqual(data)
  })

  test('Eine Beschreibung nur aus Leerzeichen gilt als nicht ausgefüllt', () => {
    const collection = expectOk(GameCollection.restore([{ ...dixitData, description: '   ' }]))
    expect(collection.games[0]?.details.description).toBeNull()
  })

  test('Eine Notiz nur aus Leerzeichen gilt als nicht ausgefüllt', () => {
    const collection = expectOk(GameCollection.restore([{ ...dixitData, note: ' \n ' }]))
    expect(collection.games[0]?.details.note).toBeNull()
  })

  test('Beschreibung und Notiz bleiben getrennt erhalten', () => {
    const data = [{ ...dixitData, description: 'Bilder deuten.', note: 'Ab 5 am besten.' }]
    const collection = expectOk(GameCollection.restore(data))
    expect(collection.games[0]?.details.description).toBe('Bilder deuten.')
    expect(collection.games[0]?.details.note).toBe('Ab 5 am besten.')
    expect(collection.toData()).toEqual(data)
  })
})
