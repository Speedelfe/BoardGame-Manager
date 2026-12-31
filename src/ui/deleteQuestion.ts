import type { Game } from '../domain/Game'

// Die Rückfrage vor dem Löschen eines Spiels.
// Hat das Spiel Erweiterungen, werden sie mitgelöscht (siehe GameCollection.remove).
// Das soll man vorher wissen, deshalb werden sie mit Namen genannt.
export function deleteQuestion(expansions: readonly Game[]): string {
  if (expansions.length === 0) {
    return 'Wirklich löschen?'
  }

  const expansionNames = expansions.map((game) => game.name.text).join(', ')
  const which =
    expansions.length === 1
      ? `Die Erweiterung ${expansionNames} wird`
      : `Die ${expansions.length} Erweiterungen (${expansionNames}) werden`
  return `Wirklich löschen? ${which} mitgelöscht.`
}
