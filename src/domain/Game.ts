import { GameGenres } from './GameGenres'
import type { GameId } from './GameId'
import type { GameMode } from './GameMode'
import type { GameName } from './GameName'
import type { LastPlayed } from './LastPlayed'
import type { PlayerCount } from './PlayerCount'
import type { PlayTime } from './PlayTime'
import type { Rating } from './Rating'
import type { ShelfId } from './ShelfId'

// Die freiwilligen Angaben zu einem Spiel. null bedeutet: nicht ausgefüllt.
export interface GameDetails {
  playTime: PlayTime | null
  lastPlayed: LastPlayed | null
  genres: GameGenres
  // Kooperativ oder kompetitiv
  mode: GameMode | null
  // Eigene Bewertung von 1 bis 10
  rating: Rating | null
  // Das Regal, in dem das Spiel steht. Gemerkt wird die ID des Regals, nicht sein Name:
  // So muss das Spiel nicht angefasst werden, wenn das Regal umbenannt wird.
  shelfId: ShelfId | null
  // Ist das Spiel eine Erweiterung, steht hier die ID des Grundspiels
  // (z.B. bei Smart 10 Nature die von Smart 10). Wie beim Regal wird die ID gemerkt, nicht der Name.
  expansionOf: GameId | null
  // Eigenständige Spiele, die man auch zusammen mit diesem spielen kann
  // (z.B. Kakerlakensalat und Kakerlakensuppe). Die Verbindung gilt in beide Richtungen:
  // Sie steht immer bei beiden Spielen, dafür sorgt die Sammlung. Leere Liste = keine.
  combinableWith: readonly GameId[]
  // Was auf der Verpackung steht
  description: string | null
  // Eigene Erfahrungen und Tipps, z.B. "macht ab 5 Spielern am meisten Spaß"
  note: string | null
}

// Ein Spiel, bei dem keine der freiwilligen Angaben ausgefüllt ist
export const noDetails: GameDetails = {
  playTime: null,
  lastPlayed: null,
  genres: GameGenres.none,
  mode: null,
  rating: null,
  shelfId: null,
  expansionOf: null,
  combinableWith: [],
  description: null,
  note: null,
}

// Ein Spiel der Sammlung (Entity).
// Zwei Spiele sind dasselbe Spiel, wenn ihre ID gleich ist, egal wie sie heißen.
// Ein Spiel wird nie verändert: Beim Bearbeiten entsteht ein neues mit derselben ID.
export class Game {
  constructor(
    readonly id: GameId,
    readonly name: GameName,
    readonly playerCount: PlayerCount,
    readonly details: GameDetails = noDetails,
  ) {}
}

// Freien Text (Beschreibung, Notiz) aufräumen: Leerzeichen am Rand weg.
// Bleibt nichts übrig, gibt es keinen Text (null).
export function cleanText(input: string | null): string | null {
  const text = (input ?? '').trim()
  return text === '' ? null : text
}

// Ein Spiel als einfache Daten ohne Regeln, zum Speichern und Weiterreichen.
// null bedeutet bei den freiwilligen Angaben: nicht ausgefüllt.
export interface GameData {
  id: string
  name: string
  // Spieleranzahl. Ist nur "playerCountMin" gesetzt, ist es eine einzelne Zahl, sonst von-bis.
  playerCountMin: number
  playerCountMax: number | null
  // true = nach oben offen ("ab ... Spieler"). Geht nur ohne "playerCountMax".
  playerCountOpenEnded: boolean
  // Spieldauer in Minuten. Ist nur "playTimeMin" gesetzt, ist es eine einzelne Zahl, sonst von-bis.
  playTimeMin: number | null
  playTimeMax: number | null
  // true = nach oben offen ("ab ... Minuten"). Geht nur mit "playTimeMin" und ohne "playTimeMax".
  playTimeOpenEnded: boolean
  // Datum in der Form Jahr-Monat-Tag, z.B. "2026-11-12"
  lastPlayed: string | null
  // Kürzel der Genres, siehe GameGenres
  genre: string | null
  secondaryGenres: string[]
  // Kürzel des Spielmodus, siehe GameMode
  gameMode: string | null
  // Eigene Bewertung, ganze Zahl von 1 bis 10
  rating: number | null
  // ID des Regals, in dem das Spiel steht
  shelfId: string | null
  // ID des Grundspiels, wenn das Spiel eine Erweiterung ist
  expansionOf: string | null
  // IDs der Spiele, mit denen das Spiel kombinierbar ist
  combinableWith: string[]
  description: string | null
  // Eigene Notiz zum Spiel
  note: string | null
}
