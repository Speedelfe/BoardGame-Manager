import type { Game } from '../domain/Game'
import { genres, isGenre, type Genre } from '../domain/GameGenres'
import type { GameMode } from '../domain/GameMode'

// Was gerade im Formular (neues Spiel oder Spiel bearbeiten) eingetippt ist.
// Alles bleibt erst einmal Text. Geprüft wird beim Speichern (siehe application/saveGame).
// Nur Name und Spieleranzahl sind Pflicht, alles andere darf leer bleiben.
export interface GameForm {
  nameInput: string
  // Spieleranzahl: "von" allein ist eine einzelne Zahl, mit "bis" ein Bereich
  playerCountMinInput: string
  playerCountMaxInput: string
  // Häkchen "nach oben offen": Es gibt keine feste Höchstzahl, dann gibt es kein "bis"
  playerCountOpenEndedInput: boolean
  // Spieldauer in Minuten: "von" allein ist eine einzelne Zahl, mit "bis" ein Bereich
  playTimeMinInput: string
  playTimeMaxInput: string
  // Häkchen "nach oben offen": Das Spiel kann beliebig lange dauern, dann gibt es kein "bis"
  playTimeOpenEndedInput: boolean
  // Datum in der Form Jahr-Monat-Tag, so liefert es das Datumsfeld. Leer = nie gespielt/unbekannt.
  lastPlayedInput: string
  // Kürzel des Genres, leer = kein Genre
  genreInput: Genre | ''
  // Kürzel der Nebengenres, immer in der Reihenfolge der Auswahlliste
  secondaryGenresInput: readonly Genre[]
  // Kürzel des Spielmodus (kooperativ oder kompetitiv), leer = keine Angabe
  gameModeInput: GameMode | ''
  // Bewertung von 1 bis 10 als Text, leer = keine Bewertung
  ratingInput: string
  // ID des gewählten Regals, leer = kein Regal
  shelfIdInput: string
  // ID des Grundspiels bei "Erweiterung von", leer = keine Erweiterung
  expansionOfInput: string
  // IDs der Spiele bei "Kombinierbar mit", in der Reihenfolge, in der sie gewählt wurden
  combinableWithInput: readonly string[]
  descriptionInput: string
  noteInput: string
  error: string | null
  // Name des Spiels, das gerade mit "Speichern & nächstes Spiel" gespeichert wurde.
  // Steht als Bestätigung über dem neuen, leeren Formular. null = keine Meldung.
  savedBefore: string | null
  // null = neues Spiel anlegen, sonst das Spiel, das bearbeitet wird (so wie es vorher war)
  editing: Game | null
}

// Leeres Formular für ein neues Spiel
export function emptyForm(): GameForm {
  return {
    nameInput: '',
    playerCountMinInput: '',
    playerCountMaxInput: '',
    playerCountOpenEndedInput: false,
    playTimeMinInput: '',
    playTimeMaxInput: '',
    playTimeOpenEndedInput: false,
    lastPlayedInput: '',
    genreInput: '',
    secondaryGenresInput: [],
    gameModeInput: '',
    ratingInput: '',
    shelfIdInput: '',
    expansionOfInput: '',
    combinableWithInput: [],
    descriptionInput: '',
    noteInput: '',
    error: null,
    savedBefore: null,
    editing: null,
  }
}

// Formular mit den Daten eines vorhandenen Spiels, zum Bearbeiten
export function formFromGame(game: Game): GameForm {
  const { playTime, lastPlayed, genres: gameGenres, mode, rating, shelfId } = game.details
  const { expansionOf, combinableWith, description, note } = game.details

  return {
    nameInput: game.name.text,
    playerCountMinInput: String(game.playerCount.min),
    playerCountMaxInput: game.playerCount.max === null ? '' : String(game.playerCount.max),
    playerCountOpenEndedInput: game.playerCount.openEnded,
    playTimeMinInput: playTime === null ? '' : String(playTime.min),
    playTimeMaxInput: playTime === null || playTime.max === null ? '' : String(playTime.max),
    playTimeOpenEndedInput: playTime?.openEnded ?? false,
    lastPlayedInput: lastPlayed?.isoDate ?? '',
    genreInput: gameGenres.main ?? '',
    secondaryGenresInput: gameGenres.secondary,
    gameModeInput: mode ?? '',
    ratingInput: rating === null ? '' : String(rating.value),
    shelfIdInput: shelfId?.value ?? '',
    expansionOfInput: expansionOf?.value ?? '',
    combinableWithInput: combinableWith.map((id) => id.value),
    descriptionInput: description ?? '',
    noteInput: note ?? '',
    error: null,
    savedBefore: null,
    editing: game,
  }
}

// Wurde im Formular etwas eingetippt, das noch nicht gespeichert ist?
// Verglichen wird mit dem Stand, mit dem das Formular geöffnet wurde.
export function formHasChanges(form: GameForm): boolean {
  const original = form.editing === null ? emptyForm() : formFromGame(form.editing)

  return (
    form.nameInput !== original.nameInput ||
    form.playerCountMinInput !== original.playerCountMinInput ||
    form.playerCountMaxInput !== original.playerCountMaxInput ||
    form.playerCountOpenEndedInput !== original.playerCountOpenEndedInput ||
    form.playTimeMinInput !== original.playTimeMinInput ||
    form.playTimeMaxInput !== original.playTimeMaxInput ||
    form.playTimeOpenEndedInput !== original.playTimeOpenEndedInput ||
    form.lastPlayedInput !== original.lastPlayedInput ||
    form.genreInput !== original.genreInput ||
    form.secondaryGenresInput.join() !== original.secondaryGenresInput.join() ||
    form.gameModeInput !== original.gameModeInput ||
    form.ratingInput !== original.ratingInput ||
    form.shelfIdInput !== original.shelfIdInput ||
    form.expansionOfInput !== original.expansionOfInput ||
    form.combinableWithInput.join() !== original.combinableWithInput.join() ||
    form.descriptionInput !== original.descriptionInput ||
    form.noteInput !== original.noteInput
  )
}

// ----- Eingaben, die andere Felder mit verändern -----

// Spieleranzahl "von" eintippen. "bis" und "nach oben offen" gibt es nur zusammen mit "von":
// Wird "von" geleert, werden auch sie geleert.
export function withPlayerCountMin(form: GameForm, text: string): GameForm {
  if (text.trim() === '') {
    return {
      ...form,
      playerCountMinInput: text,
      playerCountMaxInput: '',
      playerCountOpenEndedInput: false,
    }
  }
  return { ...form, playerCountMinInput: text }
}

// Kann man das Häkchen "nach oben offen" gerade setzen? Nur wenn "von" schon ausgefüllt ist.
export function canTogglePlayerCountOpenEnded(form: GameForm): boolean {
  return form.playerCountMinInput.trim() !== ''
}

// Kann man "bis" gerade ausfüllen? Nur wenn "von" ausgefüllt und die Spieleranzahl nicht nach oben offen ist.
export function canEditPlayerCountMax(form: GameForm): boolean {
  return canTogglePlayerCountOpenEnded(form) && !form.playerCountOpenEndedInput
}

// Häkchen "nach oben offen" setzen oder wegnehmen. Mit Häkchen gibt es kein "bis", es wird geleert.
export function withPlayerCountOpenEnded(form: GameForm, openEnded: boolean): GameForm {
  if (!canTogglePlayerCountOpenEnded(form)) return form

  return {
    ...form,
    playerCountOpenEndedInput: openEnded,
    playerCountMaxInput: openEnded ? '' : form.playerCountMaxInput,
  }
}

// Spieldauer "von" eintippen. "bis" und "nach oben offen" gibt es nur zusammen mit "von":
// Wird "von" geleert, werden auch sie geleert.
export function withPlayTimeMin(form: GameForm, text: string): GameForm {
  if (text.trim() === '') {
    return { ...form, playTimeMinInput: text, playTimeMaxInput: '', playTimeOpenEndedInput: false }
  }
  return { ...form, playTimeMinInput: text }
}

// Kann man das Häkchen "nach oben offen" gerade setzen? Nur wenn "von" schon ausgefüllt ist.
export function canTogglePlayTimeOpenEnded(form: GameForm): boolean {
  return form.playTimeMinInput.trim() !== ''
}

// Kann man "bis" gerade ausfüllen? Nur wenn "von" ausgefüllt und die Spieldauer nicht nach oben offen ist.
export function canEditPlayTimeMax(form: GameForm): boolean {
  return canTogglePlayTimeOpenEnded(form) && !form.playTimeOpenEndedInput
}

// Häkchen "nach oben offen" setzen oder wegnehmen. Mit Häkchen gibt es kein "bis", es wird geleert.
export function withPlayTimeOpenEnded(form: GameForm, openEnded: boolean): GameForm {
  if (!canTogglePlayTimeOpenEnded(form)) return form

  return {
    ...form,
    playTimeOpenEndedInput: openEnded,
    playTimeMaxInput: openEnded ? '' : form.playTimeMaxInput,
  }
}

// Genre auswählen (leerer Text = kein Genre).
// Ohne Genre gibt es keine Nebengenres, und das Genre selbst kann kein Nebengenre sein.
export function withGenre(form: GameForm, text: string): GameForm {
  const genreInput = isGenre(text) ? text : ''
  const secondaryGenresInput =
    genreInput === '' ? [] : form.secondaryGenresInput.filter((genre) => genre !== genreInput)

  return { ...form, genreInput, secondaryGenresInput }
}

// Kann man dieses Nebengenre gerade an- oder abwählen?
export function canToggleSecondaryGenre(form: GameForm, genre: Genre): boolean {
  return form.genreInput !== '' && form.genreInput !== genre
}

// Häkchen bei einem Nebengenre setzen oder wegnehmen
export function withSecondaryGenreToggled(form: GameForm, genre: Genre): GameForm {
  if (!canToggleSecondaryGenre(form, genre)) return form

  const chosen = form.secondaryGenresInput.includes(genre)
    ? form.secondaryGenresInput.filter((other) => other !== genre)
    : [...form.secondaryGenresInput, genre]

  // In die Reihenfolge der Auswahlliste bringen, egal in welcher Reihenfolge geklickt wurde
  return { ...form, secondaryGenresInput: genres.filter((other) => chosen.includes(other)) }
}

// Häkchen bei einem Spielmodus setzen oder wegnehmen.
// Ein Spiel hat höchstens einen Spielmodus: Wird einer angekreuzt, verschwindet das Häkchen
// beim anderen. Ein Klick auf den angekreuzten nimmt das Häkchen weg (keine Angabe).
export function withGameModeToggled(form: GameForm, mode: GameMode): GameForm {
  return { ...form, gameModeInput: form.gameModeInput === mode ? '' : mode }
}

// Grundspiel bei "Erweiterung von" wählen (leerer Text = keine Erweiterung).
// Eine Erweiterung kann nicht mit anderen Spielen kombinierbar sein:
// Wird ein Grundspiel gewählt, wird "Kombinierbar mit" geleert.
export function withExpansionOf(form: GameForm, baseId: string): GameForm {
  return {
    ...form,
    expansionOfInput: baseId,
    combinableWithInput: baseId === '' ? form.combinableWithInput : [],
  }
}

// Kann man "Kombinierbar mit" gerade ändern? Nur bei einem eigenständigen Spiel.
export function canEditCombinable(form: GameForm): boolean {
  return form.expansionOfInput === ''
}

// Ein Spiel bei "Kombinierbar mit" hinzufügen (der Text ist seine ID).
// Leerer Text oder ein Spiel, das schon dasteht, ändert nichts.
export function withCombinableAdded(form: GameForm, gameId: string): GameForm {
  if (!canEditCombinable(form) || gameId === '' || form.combinableWithInput.includes(gameId)) {
    return form
  }
  return { ...form, combinableWithInput: [...form.combinableWithInput, gameId] }
}

// Ein Spiel bei "Kombinierbar mit" entfernen (der Text ist seine ID)
export function withCombinableRemoved(form: GameForm, gameId: string): GameForm {
  return {
    ...form,
    combinableWithInput: form.combinableWithInput.filter((id) => id !== gameId),
  }
}
