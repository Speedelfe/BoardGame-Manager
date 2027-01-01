import { cleanText, Game, noDetails, type GameData, type GameDetails } from './Game'
import { GameGenres } from './GameGenres'
import { GameId } from './GameId'
import { gameModeFromText } from './GameMode'
import { GameName } from './GameName'
import type { GameSearch } from './GameSearch'
import { LastPlayed } from './LastPlayed'
import { PlayerCount } from './PlayerCount'
import { PlayTime } from './PlayTime'
import { Rating } from './Rating'
import { fail, ok, type Result } from './Result'
import { ShelfId } from './ShelfId'

// Deutsche Sortierregeln, unabhängig von der Spracheinstellung des Rechners:
// Groß-/Kleinschreibung egal, Umlaute wie im Wörterbuch (Ä bei A).
const germanOrder = new Intl.Collator('de-DE')

// Ergebnis von "Spiel hinzufügen" und "Spiel ändern": die neue Sammlung und das betroffene Spiel
export interface ChangedCollection {
  collection: GameCollection
  game: Game
}

// Die Spielesammlung (Aggregate).
// Sie achtet auf die Regeln, die mehrere Spiele betreffen: keine ID und kein Name doppelt.
// Eine Sammlung wird nie verändert: Jede Änderung ergibt eine neue Sammlung.
export class GameCollection {
  // Spiele in der Reihenfolge, in der sie angelegt wurden
  private constructor(readonly games: readonly Game[]) {}

  static empty(): GameCollection {
    return new GameCollection([])
  }

  // Sammlung aus gespeicherten Daten wieder aufbauen und dabei alles prüfen.
  // Beim ersten Fehler wird nicht weitergeprüft.
  static restore(data: readonly GameData[]): Result<GameCollection> {
    const problem = findProblem(data)
    if (problem !== null) {
      return fail(problem)
    }

    const games: Game[] = []
    for (const entry of data) {
      const id = GameId.fromString(entry.id)
      if (!id.ok) return id
      const name = GameName.create(entry.name)
      if (!name.ok) return name
      const playerCount = playerCountFromData(entry)
      if (!playerCount.ok) return playerCount
      const details = detailsFromData(entry)
      if (!details.ok) return fail(`Spiel "${entry.name}": ${details.error}`)

      games.push(new Game(id.value, name.value, playerCount.value, details.value))
    }

    // Ob es das Grundspiel gibt, lässt sich erst prüfen, wenn alle Spiele da sind
    const collection = new GameCollection(games)
    for (const game of games) {
      const problem = collection.expansionProblem(game.id, game.details.expansionOf)
      if (problem !== null) return fail(`Spiel "${game.name.text}": ${problem}`)
    }
    // "Kombinierbar mit" erst danach: Dafür muss feststehen, welche Spiele Erweiterungen sind
    for (const game of games) {
      const problem = collection.combinableProblem(
        game.id,
        game.details.expansionOf,
        game.details.combinableWith,
      )
      if (problem !== null) return fail(`Spiel "${game.name.text}": ${problem}`)

      // Die Verbindung muss bei beiden Spielen stehen
      for (const partner of collection.combinableWith(game.id)) {
        if (!partner.details.combinableWith.some((id) => id.equals(game.id))) {
          return fail(
            `Spiel "${game.name.text}" ist mit "${partner.name.text}" kombinierbar, ` +
              `aber bei "${partner.name.text}" fehlt umgekehrt "${game.name.text}".`,
          )
        }
      }
    }
    return ok(collection)
  }

  // Die Sammlung als einfache Daten, zum Speichern
  toData(): GameData[] {
    return this.games.map((game) => ({
      id: game.id.value,
      name: game.name.text,
      playerCountMin: game.playerCount.min,
      playerCountMax: game.playerCount.max,
      playerCountOpenEnded: game.playerCount.openEnded,
      playTimeMin: game.details.playTime?.min ?? null,
      playTimeMax: game.details.playTime?.max ?? null,
      playTimeOpenEnded: game.details.playTime?.openEnded ?? false,
      lastPlayed: game.details.lastPlayed?.isoDate ?? null,
      genre: game.details.genres.main,
      secondaryGenres: [...game.details.genres.secondary],
      gameMode: game.details.mode,
      rating: game.details.rating?.value ?? null,
      shelfId: game.details.shelfId?.value ?? null,
      expansionOf: game.details.expansionOf?.value ?? null,
      combinableWith: game.details.combinableWith.map((id) => id.value),
      description: game.details.description,
      note: game.details.note,
    }))
  }

  // Für die Anzeige: alphabetisch nach Namen. Die Sammlung selbst behält ihre Reihenfolge.
  sortedByName(): Game[] {
    return [...this.games].sort((a, b) => germanOrder.compare(a.name.text, b.name.text))
  }

  // Für die Hauptliste: die eigenständigen Spiele alphabetisch, jedes direkt gefolgt von
  // seinen Erweiterungen (ebenfalls alphabetisch). Ein Grundspiel gibt es immer, dafür sorgt die Sammlung.
  sortedForList(): Game[] {
    return this.standaloneGames().flatMap((game) => [game, ...this.expansionsOf(game.id)])
  }

  findById(id: GameId): Game | null {
    return this.games.find((game) => game.id.equals(id)) ?? null
  }

  // Alle Spiele, die in diesem Regal stehen, alphabetisch nach Namen
  gamesOnShelf(shelfId: ShelfId): Game[] {
    return this.sortedByName().filter((game) => game.details.shelfId?.equals(shelfId) ?? false)
  }

  // Alle Erweiterungen dieses Grundspiels, alphabetisch nach Namen
  expansionsOf(baseId: GameId): Game[] {
    return this.sortedByName().filter((game) => game.details.expansionOf?.equals(baseId) ?? false)
  }

  // Alle eigenständigen Spiele (die keine Erweiterung sind), alphabetisch nach Namen
  standaloneGames(): Game[] {
    return this.sortedByName().filter((game) => game.details.expansionOf === null)
  }

  // Die Spiele, die als Grundspiel für "Erweiterung von" in Frage kommen: alle eigenständigen.
  // Das Spiel, das gerade bearbeitet wird ("except"), ist nicht dabei,
  // denn es kann keine Erweiterung von sich selbst sein.
  possibleBaseGames(except: GameId | null = null): Game[] {
    return this.standaloneGames().filter((game) => !(except !== null && game.id.equals(except)))
  }

  // Alle Spiele, mit denen dieses Spiel kombinierbar ist, alphabetisch nach Namen
  combinableWith(id: GameId): Game[] {
    const partnerIds = this.findById(id)?.details.combinableWith ?? []
    return this.sortedByName().filter((game) => partnerIds.some((other) => other.equals(game.id)))
  }

  // Die Spiele, die für "Kombinierbar mit" in Frage kommen: wie beim Grundspiel alle
  // eigenständigen Spiele außer dem, das gerade bearbeitet wird ("except")
  possibleCombinableGames(except: GameId | null = null): Game[] {
    return this.possibleBaseGames(except)
  }

  // Alle Spiele, die zu dieser Suche passen.
  // Reihenfolge: zuerst die Spiele ohne Datum bei "zuletzt gespielt", dann das am längsten
  // nicht gespielte zuerst. Bei Gleichstand alphabetisch nach Namen.
  // Erweiterungen sind nie dabei: Man spielt sie nur zusammen mit dem Grundspiel,
  // also wird das Grundspiel gefunden.
  find(search: GameSearch): Game[] {
    // Bei der Form Jahr-Monat-Tag stimmt die Reihenfolge der Texte mit der der Tage überein.
    // Ein leerer Text steht vor jedem Datum.
    const lastPlayed = (game: Game) => game.details.lastPlayed?.isoDate ?? ''

    // "sort" behält bei Gleichstand die bisherige (alphabetische) Reihenfolge
    return this.standaloneGames()
      .filter((game) => search.matches(game))
      .sort((a, b) => {
        if (lastPlayed(a) === lastPlayed(b)) return 0
        return lastPlayed(a) < lastPlayed(b) ? -1 : 1
      })
  }

  // Gibt es den Namen schon bei einem anderen Spiel?
  // Beim Bearbeiten darf ein Spiel seinen eigenen Namen behalten, deshalb lässt man es mit "except" weg.
  isNameTaken(name: GameName, except: GameId | null = null): boolean {
    return this.games.some(
      (game) => game.name.equals(name) && !(except !== null && game.id.equals(except)),
    )
  }

  // Neues Spiel hinten anhängen. Es bekommt eine neue ID.
  add(
    name: GameName,
    playerCount: PlayerCount,
    details: GameDetails = noDetails,
  ): Result<ChangedCollection> {
    if (this.isNameTaken(name)) {
      return fail(nameTakenMessage(name))
    }
    const expansionProblem = this.expansionProblem(null, details.expansionOf)
    if (expansionProblem !== null) {
      return fail(expansionProblem)
    }
    const combinableProblem = this.combinableProblem(
      null,
      details.expansionOf,
      details.combinableWith,
    )
    if (combinableProblem !== null) {
      return fail(combinableProblem)
    }

    const game = new Game(GameId.create(), name, playerCount, withoutDuplicateLinks(details))
    const games = withLinksOf(game, [...this.games, game])
    return ok({ collection: new GameCollection(games), game })
  }

  // Vorhandenes Spiel ändern. Es behält seine ID und seinen Platz in der Sammlung.
  change(
    id: GameId,
    name: GameName,
    playerCount: PlayerCount,
    details: GameDetails = noDetails,
  ): Result<ChangedCollection> {
    if (this.findById(id) === null) {
      return fail('Dieses Spiel gibt es in der Sammlung nicht mehr.')
    }
    if (this.isNameTaken(name, id)) {
      return fail(nameTakenMessage(name))
    }
    const expansionProblem = this.expansionProblem(id, details.expansionOf)
    if (expansionProblem !== null) {
      return fail(expansionProblem)
    }
    const combinableProblem = this.combinableProblem(id, details.expansionOf, details.combinableWith)
    if (combinableProblem !== null) {
      return fail(combinableProblem)
    }

    const game = new Game(id, name, playerCount, withoutDuplicateLinks(details))
    const games = withLinksOf(
      game,
      this.games.map((existing) => (existing.id.equals(id) ? game : existing)),
    )
    return ok({ collection: new GameCollection(games), game })
  }

  // Spiel mit dieser ID entfernen. Ist es ein Grundspiel, werden seine Erweiterungen mit entfernt,
  // denn ohne Grundspiel kann man sie nicht spielen. Bei den Spielen, die mit ihm kombinierbar
  // waren, verschwindet es aus "Kombinierbar mit". Gibt es das Spiel nicht, bleibt alles, wie es ist.
  remove(id: GameId): GameCollection {
    const isGone = (game: Game) =>
      game.id.equals(id) || (game.details.expansionOf?.equals(id) ?? false)
    const games = this.games
      .filter((game) => !isGone(game))
      .map((game) => withLink(game, id, false))
    return new GameCollection(games)
  }

  // Prüft "Erweiterung von" bei einem Spiel. Ohne Fehler ist das Ergebnis null.
  // id ist die ID des Spiels, bei einem neuen Spiel null. baseId ist die ID des Grundspiels.
  // Es gibt nur eine Ebene: Eine Erweiterung kann selbst keine Erweiterungen haben.
  private expansionProblem(id: GameId | null, baseId: GameId | null): string | null {
    if (baseId === null) {
      return null
    }
    if (id !== null && baseId.equals(id)) {
      return 'Ein Spiel kann keine Erweiterung von sich selbst sein.'
    }
    const base = this.findById(baseId)
    if (base === null) {
      return 'Das Grundspiel gibt es in der Sammlung nicht.'
    }
    if (base.details.expansionOf !== null) {
      return `"${base.name.text}" ist selbst eine Erweiterung und kann deshalb kein Grundspiel sein.`
    }
    if (id !== null && this.expansionsOf(id).length > 0) {
      return 'Das Spiel hat selbst Erweiterungen und kann deshalb keine Erweiterung sein.'
    }
    return null
  }

  // Prüft "Kombinierbar mit" bei einem Spiel. Ohne Fehler ist das Ergebnis null.
  // id ist die ID des Spiels, bei einem neuen Spiel null. expansionOf ist sein Grundspiel,
  // partnerIds sind die Spiele, mit denen es kombinierbar sein soll.
  // Kombinierbar sind nur eigenständige Spiele: Erweiterungen spielt man ja mit ihrem Grundspiel.
  private combinableProblem(
    id: GameId | null,
    expansionOf: GameId | null,
    partnerIds: readonly GameId[],
  ): string | null {
    if (partnerIds.length === 0) {
      return null
    }
    if (expansionOf !== null) {
      return 'Eine Erweiterung kann nicht mit anderen Spielen kombinierbar sein.'
    }
    for (const partnerId of partnerIds) {
      if (id !== null && partnerId.equals(id)) {
        return 'Ein Spiel kann nicht mit sich selbst kombinierbar sein.'
      }
      const partner = this.findById(partnerId)
      if (partner === null) {
        return 'Ein kombinierbares Spiel gibt es in der Sammlung nicht.'
      }
      if (partner.details.expansionOf !== null) {
        return `"${partner.name.text}" ist eine Erweiterung und kann deshalb nicht kombinierbar sein.`
      }
    }
    return null
  }
}

function nameTakenMessage(name: GameName): string {
  return `Das Spiel "${name.text}" gibt es schon.`
}

// ----- Kombinierbare Spiele in beiden Richtungen -----

// Jede ID nur einmal, in der Reihenfolge des ersten Auftretens
function uniqueIds(ids: readonly GameId[]): GameId[] {
  return ids.filter((id, index) => ids.findIndex((other) => other.equals(id)) === index)
}

// Die Angaben, bei "Kombinierbar mit" ohne doppelte Spiele
function withoutDuplicateLinks(details: GameDetails): GameDetails {
  return { ...details, combinableWith: uniqueIds(details.combinableWith) }
}

// Das Spiel mit (linked = true) oder ohne (false) partnerId bei "Kombinierbar mit".
// Ist es schon so, bleibt das Spiel, wie es ist.
function withLink(game: Game, partnerId: GameId, linked: boolean): Game {
  const partnerIds = game.details.combinableWith
  const isLinked = partnerIds.some((id) => id.equals(partnerId))
  if (isLinked === linked) {
    return game
  }

  const combinableWith = linked
    ? [...partnerIds, partnerId]
    : partnerIds.filter((id) => !id.equals(partnerId))
  return new Game(game.id, game.name, game.playerCount, { ...game.details, combinableWith })
}

// Überträgt "Kombinierbar mit" von einem gerade gespeicherten Spiel auf die anderen Spiele:
// Wer bei ihm steht, bekommt es ebenfalls eingetragen, bei allen anderen wird es ausgetragen.
// So steht jede Verbindung immer bei beiden Spielen.
function withLinksOf(changed: Game, games: readonly Game[]): Game[] {
  const partnerIds = changed.details.combinableWith
  return games.map((game) =>
    game.id.equals(changed.id)
      ? game
      : withLink(game, changed.id, partnerIds.some((id) => id.equals(game.id))),
  )
}

// ----- Prüfen gespeicherter Daten -----

// Sucht den ersten Fehler in gespeicherten Daten. Ohne Fehler ist das Ergebnis null.
// Die Meldungen nennen alle betroffenen Spiele, damit man die Datei leichter reparieren kann.
function findProblem(data: readonly GameData[]): string | null {
  const names = (entries: readonly GameData[]) =>
    entries.map((entry) => `"${entry.name}"`).join(', ')
  const normalizedId = (entry: GameData) => entry.id.trim().toLowerCase()

  const emptyIds = data.filter((entry) => normalizedId(entry) === GameId.emptyValue)
  if (emptyIds.length > 0) {
    return `Diese Spiele haben eine leere ID: ${names(emptyIds)}`
  }

  const invalidIds = data.filter((entry) => !GameId.fromString(entry.id).ok)
  if (invalidIds.length > 0) {
    const details = invalidIds.map((entry) => `"${entry.name}" (${entry.id})`).join(', ')
    return `Diese Spiele haben eine ungültige ID: ${details}`
  }

  const duplicateIds = groupsWithSeveral(data, normalizedId)
  if (duplicateIds.length > 0) {
    const details = duplicateIds
      .map((group) => `${names(group)} (ID ${group[0] ? normalizedId(group[0]) : ''})`)
      .join('; ')
    return `Diese Spiele haben die gleiche ID: ${details}`
  }

  const nameless = data.filter((entry) => entry.name.trim() === '')
  if (nameless.length > 0) {
    return `Diese Spiele haben keinen Namen (ID): ${nameless.map(normalizedId).join(', ')}`
  }

  const wrongPlayerCounts = data.filter((entry) => !playerCountFromData(entry).ok)
  if (wrongPlayerCounts.length > 0) {
    const details = wrongPlayerCounts
      .map((entry) => `"${entry.name}" (${storedPlayerCountText(entry)})`)
      .join(', ')
    return `Diese Spiele haben eine ungültige Spieleranzahl: ${details}`
  }

  // Groß-/Kleinschreibung und Leerzeichen am Rand sind egal, wie im Formular
  const duplicateNames = groupsWithSeveral(data, (entry) => entry.name.trim().toUpperCase())
  if (duplicateNames.length > 0) {
    const details = duplicateNames.map((group) => `"${group[0]?.name.trim()}"`).join(', ')
    return `Diese Spielnamen gibt es mehrfach: ${details}`
  }

  return null
}

// Prüft die Spieleranzahl eines gespeicherten Spiels
function playerCountFromData(entry: GameData): Result<PlayerCount> {
  return PlayerCount.fromNumbers(
    entry.playerCountMin,
    entry.playerCountMax,
    entry.playerCountOpenEnded,
  )
}

// Die gespeicherte Spieleranzahl so, wie sie in der Datei steht, für Fehlermeldungen:
// "4", "5–2" oder "2–5, nach oben offen"
function storedPlayerCountText(entry: GameData): string {
  const range =
    entry.playerCountMax === null
      ? String(entry.playerCountMin)
      : `${entry.playerCountMin}–${entry.playerCountMax}`
  return entry.playerCountOpenEnded ? `${range}, nach oben offen` : range
}

// Prüft die freiwilligen Angaben eines gespeicherten Spiels
function detailsFromData(entry: GameData): Result<GameDetails> {
  let playTime: PlayTime | null = null
  if (entry.playTimeMin !== null) {
    const result = PlayTime.fromNumbers(
      entry.playTimeMin,
      entry.playTimeMax,
      entry.playTimeOpenEnded,
    )
    if (!result.ok) return result
    playTime = result.value
  } else if (entry.playTimeMax !== null) {
    return fail('Die Spieldauer hat ein "bis", aber kein "von".')
  } else if (entry.playTimeOpenEnded) {
    return fail('Die Spieldauer ist nach oben offen, hat aber kein "von".')
  }

  let lastPlayed: LastPlayed | null = null
  if (entry.lastPlayed !== null) {
    const result = LastPlayed.fromString(entry.lastPlayed)
    if (!result.ok) return result
    lastPlayed = result.value
  }

  const genres = GameGenres.create(entry.genre, entry.secondaryGenres)
  if (!genres.ok) return genres

  const mode = gameModeFromText(entry.gameMode)
  if (!mode.ok) return mode

  let rating: Rating | null = null
  if (entry.rating !== null) {
    const result = Rating.fromNumber(entry.rating)
    if (!result.ok) return result
    rating = result.value
  }

  // Hier wird nur geprüft, ob die ID gültig aussieht. Ob es das Regal gibt, weiß die Sammlung nicht.
  let shelfId: ShelfId | null = null
  if (entry.shelfId !== null) {
    const result = ShelfId.fromString(entry.shelfId)
    if (!result.ok) return fail(`Das Regal hat keine gültige ID (${entry.shelfId}).`)
    shelfId = result.value
  }

  // Auch hier nur die Form der ID. Ob es das Grundspiel gibt, prüft "restore" danach.
  let expansionOf: GameId | null = null
  if (entry.expansionOf !== null) {
    const result = GameId.fromString(entry.expansionOf)
    if (!result.ok) return fail(`Das Grundspiel hat keine gültige ID (${entry.expansionOf}).`)
    expansionOf = result.value
  }

  // Auch hier nur die Form der IDs. Die Regeln (beide Richtungen usw.) prüft "restore" danach.
  const combinableWith: GameId[] = []
  for (const text of entry.combinableWith) {
    const result = GameId.fromString(text)
    if (!result.ok) return fail(`Ein kombinierbares Spiel hat keine gültige ID (${text}).`)
    combinableWith.push(result.value)
  }

  return ok({
    playTime,
    lastPlayed,
    genres: genres.value,
    mode: mode.value,
    rating,
    shelfId,
    expansionOf,
    combinableWith: uniqueIds(combinableWith),
    description: cleanText(entry.description),
    note: cleanText(entry.note),
  })
}

// Sortiert Einträge nach einem Merkmal in Gruppen und gibt nur die Gruppen mit mehreren Einträgen zurück
function groupsWithSeveral<T>(entries: readonly T[], key: (entry: T) => string): T[][] {
  const groups = new Map<string, T[]>()

  for (const entry of entries) {
    const group = groups.get(key(entry))
    if (group) {
      group.push(entry)
    } else {
      groups.set(key(entry), [entry])
    }
  }
  return [...groups.values()].filter((group) => group.length > 1)
}
