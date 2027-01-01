import { shallowRef, type ShallowRef } from 'vue'

import { loadLibrary } from '../application/loadLibrary'
import { markGamePlayed } from '../application/markGamePlayed'
import { removeGame } from '../application/removeGame'
import { saveGame } from '../application/saveGame'
import type { Game } from '../domain/Game'
import { GameCollection } from '../domain/GameCollection'
import type { Genre } from '../domain/GameGenres'
import type { GameMode } from '../domain/GameMode'
import type { GameRepository } from '../domain/GameRepository'
import { ShelfCollection } from '../domain/ShelfCollection'
import type { ShelfRepository } from '../domain/ShelfRepository'
import type { BackupApi } from '../infrastructure/ipc/backupApi'
import { createBackupActions, initialBackupView, type BackupViewState } from './backupActions'
import { createFindActions, initialFindView, type FindViewState } from './findActions'
import {
  emptyForm,
  formFromGame,
  formHasChanges,
  withCombinableAdded,
  withCombinableRemoved,
  withExpansionOf,
  withGameModeToggled,
  withGenre,
  withPlayerCountMin,
  withPlayerCountOpenEnded,
  withPlayTimeMin,
  withPlayTimeOpenEnded,
  withSecondaryGenreToggled,
  type GameForm,
} from './gameForm'
import { whileSaving } from './saving'
import { createShelfActions, initialShelfView, type ShelfViewState } from './shelfActions'

// Wo wir beim Löschen des ausgewählten Spiels gerade stehen.
// Die Fehlermeldung wird auch benutzt, wenn "Heute gespielt" nicht geklappt hat:
// Sie steht in der Detailansicht an derselben Stelle.
export type DeleteState =
  | { kind: 'notAsked' } // nichts passiert, normale Detailansicht
  | { kind: 'confirming' } // "Wirklich löschen?" wird angezeigt
  | { kind: 'failed'; message: string } // Löschen oder "Heute gespielt" hat nicht geklappt

// Ein Klick, der das offene Formular mit ungespeicherten Eingaben schließen würde.
// Er wartet auf die Antwort zu "Änderungen verwerfen?".
export type PendingAction =
  | { kind: 'showDetail'; game: Game }
  | { kind: 'showNewGame' }
  | { kind: 'showShelves' }
  | { kind: 'showFind' }
  | { kind: 'showData' }

// Der gesamte Stand der Oberfläche
export interface State {
  // Welche Ansicht gerade zu sehen ist: die Spiele, die Regale, die Suche "Spiel finden"
  // oder den Bereich "Daten" mit den Backups
  view: 'games' | 'shelves' | 'find' | 'data'
  // Der Stand der Ansicht "Regale" (siehe shelfActions.ts)
  shelfView: ShelfViewState
  // Der Stand der Ansicht "Spiel finden" (siehe findActions.ts)
  findView: FindViewState
  // Der Stand der Ansicht "Daten" (siehe backupActions.ts)
  backupView: BackupViewState
  collection: GameCollection
  // Die Regale, in denen Spiele stehen können
  shelves: ShelfCollection
  chosenGame: Game | null
  formOpen: boolean
  form: GameForm
  // Fehler beim Laden der Datei. Solange es einen gibt, ist Speichern gesperrt,
  // damit die (vielleicht nur kaputte) Datei nicht überschrieben wird.
  loadError: string | null
  // Gerade wird gespeichert oder gelöscht. Solange sind die Knöpfe dafür gesperrt (siehe saving.ts).
  saving: boolean
  deleteState: DeleteState
  pending: PendingAction | null
}

export function initialState(): State {
  return {
    view: 'games',
    shelfView: initialShelfView(),
    findView: initialFindView(),
    backupView: initialBackupView(),
    collection: GameCollection.empty(),
    shelves: ShelfCollection.empty(),
    chosenGame: null,
    formOpen: false,
    form: emptyForm(),
    loadError: null,
    saving: false,
    deleteState: { kind: 'notAsked' },
    pending: null,
  }
}

// Wo Spiele und Regale geladen und gespeichert werden
export interface Repositories {
  games: GameRepository
  shelves: ShelfRepository
  // Backups anlegen und wiederherstellen (das macht der Hintergrundteil)
  backup: BackupApi
}

export type GameManager = ReturnType<typeof createGameManager>

// Der Programmablauf: Jede Funktion steht für etwas, das man in der Oberfläche tun kann,
// und macht aus dem alten Stand einen neuen. Der Stand wird nie verändert, sondern immer ersetzt.
// Die Vue-Komponenten zeigen nur den Stand an und rufen diese Funktionen auf.
export function createGameManager(repositories: Repositories, startState: State = initialState()) {
  const { games: repository, shelves: shelfRepository, backup: backupApi } = repositories
  const state: ShallowRef<State> = shallowRef(startState)

  // Ein paar Felder des Stands ersetzen, der Rest bleibt
  function change(changes: Partial<State>): void {
    state.value = { ...state.value, ...changes }
  }

  // Formular ist offen und enthält Eingaben, die noch nicht gespeichert sind
  function hasUnsavedInput(): boolean {
    return state.value.formOpen && formHasChanges(state.value.form)
  }

  function setFormError(message: string): void {
    change({ form: { ...state.value.form, error: message } })
  }

  // Beim Start die gespeicherten Spiele und Regale laden
  async function load(): Promise<void> {
    const loaded = await loadLibrary(repository, shelfRepository)

    if (loaded.ok) {
      change({ collection: loaded.value.games, shelves: loaded.value.shelves, loadError: null })
    } else {
      change({
        collection: GameCollection.empty(),
        shelves: ShelfCollection.empty(),
        loadError: loaded.error,
      })
    }
  }

  // Klick auf ein Spiel in der Liste
  function showDetail(game: Game): void {
    const { formOpen, form } = state.value

    // Klick auf das Spiel, das gerade bearbeitet wird: dort sind wir schon.
    // Das Formular bleibt offen, eine offene Nachfrage ist damit erledigt.
    if (formOpen && form.editing !== null && form.editing.id.equals(game.id)) {
      change({ pending: null })
      return
    }
    // Ungespeicherte Eingaben: nicht einfach schließen, sondern den Klick merken und erst nachfragen
    if (hasUnsavedInput()) {
      change({ pending: { kind: 'showDetail', game } })
      return
    }
    change({ chosenGame: game, formOpen: false, deleteState: { kind: 'notAsked' }, pending: null })
  }

  // Klick auf "Neues Spiel"
  function showNewGame(): void {
    // Nach einem Ladefehler kann nichts gespeichert werden, also auch kein Formular öffnen
    if (state.value.loadError !== null) return

    if (hasUnsavedInput()) {
      change({ pending: { kind: 'showNewGame' } })
      return
    }
    change({
      chosenGame: null,
      formOpen: true,
      form: emptyForm(),
      deleteState: { kind: 'notAsked' },
      pending: null,
    })
  }

  // "Ja, verwerfen": Formular schließen und den gemerkten Klick jetzt ausführen
  function confirmDiscard(): void {
    const pending = state.value.pending
    if (pending === null) return

    change({ formOpen: false, pending: null })
    if (pending.kind === 'showDetail') {
      showDetail(pending.game)
    } else if (pending.kind === 'showNewGame') {
      showNewGame()
    } else if (pending.kind === 'showShelves') {
      showShelves()
    } else if (pending.kind === 'showFind') {
      showFind()
    } else {
      showData()
    }
  }

  // Die Ansicht "Regale" in ihren Ruhezustand bringen:
  // Ein offenes Regal-Formular wird geschlossen. Das ausgewählte Regal bleibt ausgewählt.
  function closedShelfView(): ShelfViewState {
    return { ...initialShelfView(), chosenShelf: state.value.shelfView.chosenShelf }
  }

  // Klick auf "Regale" in der Menüleiste: zur Ansicht mit den Regalen wechseln
  function showShelves(): void {
    // Ungespeicherte Eingaben im Spiel-Formular: erst nachfragen
    if (hasUnsavedInput()) {
      change({ pending: { kind: 'showShelves' } })
      return
    }
    // Ein offenes Spiel-Formular wird geschlossen. Das ausgewählte Spiel bleibt ausgewählt.
    change({
      view: 'shelves',
      formOpen: false,
      form: emptyForm(),
      deleteState: { kind: 'notAsked' },
      pending: null,
    })
  }

  // Klick auf "Spiel finden" in der Menüleiste: zur Suche nach passenden Spielen wechseln.
  // Die Eingaben und Ergebnisse der letzten Suche stehen noch da.
  function showFind(): void {
    // Ungespeicherte Eingaben im Spiel-Formular: erst nachfragen
    if (hasUnsavedInput()) {
      change({ pending: { kind: 'showFind' } })
      return
    }
    // Offene Formulare für Spiele und Regale werden geschlossen. Die Auswahl bleibt jeweils.
    change({
      view: 'find',
      shelfView: closedShelfView(),
      formOpen: false,
      form: emptyForm(),
      deleteState: { kind: 'notAsked' },
      pending: null,
    })
  }

  // Klick auf "Daten" in der Menüleiste: zum Bereich mit den Backups wechseln.
  // Eine Meldung vom letzten Besuch (z. B. "Backup angelegt") steht dann nicht mehr da.
  function showData(): void {
    // Ungespeicherte Eingaben im Spiel-Formular: erst nachfragen
    if (hasUnsavedInput()) {
      change({ pending: { kind: 'showData' } })
      return
    }
    // Wie bei "Spiel finden": offene Formulare schließen, die Auswahl bleibt jeweils
    change({
      view: 'data',
      backupView: initialBackupView(),
      shelfView: closedShelfView(),
      formOpen: false,
      form: emptyForm(),
      deleteState: { kind: 'notAsked' },
      pending: null,
    })
  }

  // Klick auf "Spiele" in der Menüleiste: zurück zur Ansicht mit den Spielen.
  // Ein offenes Regal-Formular wird dabei geschlossen. Das ausgewählte Regal bleibt ausgewählt.
  function showGames(): void {
    change({ view: 'games', shelfView: closedShelfView() })
  }

  // Klick auf ein Spiel in der Ansicht "Regale": zu den Spielen wechseln und dieses Spiel anzeigen
  function showGameFromShelf(game: Game): void {
    showGames()
    showDetail(game)
  }

  // "Nein": Formular bleibt offen, wie es ist
  function cancelDiscard(): void {
    change({ pending: null })
  }

  // Das gerade ausgewählte Spiel ins Formular laden.
  // Es bleibt in der Liste markiert, damit man sieht, was man bearbeitet.
  function editChosenGame(): void {
    const game = state.value.chosenGame
    if (game === null) return

    change({ formOpen: true, form: formFromGame(game), deleteState: { kind: 'notAsked' } })
  }

  // Bei jeder Eingabe merken wir uns das geänderte Formular und blenden einen alten Fehler aus
  function changeForm(form: GameForm): void {
    change({ form: { ...form, error: null } })
  }

  function changeName(text: string): void {
    changeForm({ ...state.value.form, nameInput: text })
  }

  // Spieleranzahl "von". Wird sie geleert, wird auch "bis" geleert.
  function changePlayerCountMin(text: string): void {
    changeForm(withPlayerCountMin(state.value.form, text))
  }

  function changePlayerCountMax(text: string): void {
    changeForm({ ...state.value.form, playerCountMaxInput: text })
  }

  // Häkchen "nach oben offen" bei der Spieleranzahl. Mit Häkchen wird "bis" geleert.
  function changePlayerCountOpenEnded(openEnded: boolean): void {
    changeForm(withPlayerCountOpenEnded(state.value.form, openEnded))
  }

  // Spieldauer "von". Wird sie geleert, wird auch "bis" geleert.
  function changePlayTimeMin(text: string): void {
    changeForm(withPlayTimeMin(state.value.form, text))
  }

  function changePlayTimeMax(text: string): void {
    changeForm({ ...state.value.form, playTimeMaxInput: text })
  }

  // Häkchen "nach oben offen" bei der Spieldauer. Mit Häkchen wird "bis" geleert.
  function changePlayTimeOpenEnded(openEnded: boolean): void {
    changeForm(withPlayTimeOpenEnded(state.value.form, openEnded))
  }

  function changeLastPlayed(text: string): void {
    changeForm({ ...state.value.form, lastPlayedInput: text })
  }

  // Genre auswählen. Die Nebengenres werden dabei passend bereinigt.
  function changeGenre(text: string): void {
    changeForm(withGenre(state.value.form, text))
  }

  // Häkchen bei einem Nebengenre setzen oder wegnehmen
  function toggleSecondaryGenre(genre: Genre): void {
    changeForm(withSecondaryGenreToggled(state.value.form, genre))
  }

  // Häkchen bei einem Spielmodus setzen oder wegnehmen. Es ist immer höchstens einer angekreuzt.
  function toggleGameMode(mode: GameMode): void {
    changeForm(withGameModeToggled(state.value.form, mode))
  }

  // Bewertung auswählen. Der Text ist die Zahl von 1 bis 10, leer = keine Bewertung.
  function changeRating(text: string): void {
    changeForm({ ...state.value.form, ratingInput: text })
  }

  // Regal auswählen. Der Text ist die ID des Regals, leer = kein Regal.
  function changeShelf(shelfId: string): void {
    changeForm({ ...state.value.form, shelfIdInput: shelfId })
  }

  // Grundspiel bei "Erweiterung von" auswählen. Der Text ist die ID des Grundspiels,
  // leer = keine Erweiterung. Mit Grundspiel wird "Kombinierbar mit" geleert.
  function changeExpansionOf(baseId: string): void {
    changeForm(withExpansionOf(state.value.form, baseId))
  }

  // Ein Spiel bei "Kombinierbar mit" hinzufügen oder entfernen. Der Text ist die ID des Spiels.
  function addCombinable(gameId: string): void {
    changeForm(withCombinableAdded(state.value.form, gameId))
  }

  function removeCombinable(gameId: string): void {
    changeForm(withCombinableRemoved(state.value.form, gameId))
  }

  function changeDescription(text: string): void {
    changeForm({ ...state.value.form, descriptionInput: text })
  }

  function changeNote(text: string): void {
    changeForm({ ...state.value.form, noteInput: text })
  }

  // Beim Bearbeiten zurück zu den Details des Spiels, sonst einfach Formular schließen
  function cancelForm(): void {
    change({
      chosenGame: state.value.form.editing,
      formOpen: false,
      form: emptyForm(),
      pending: null,
    })
  }

  // Speichert, was im Formular steht. Ergebnis ist die neue Sammlung mit dem gespeicherten Spiel,
  // oder null, wenn es nicht geklappt hat: Dann steht die Fehlermeldung schon im Formular.
  async function saveFormInput(): Promise<{ collection: GameCollection; game: Game } | null> {
    const { loadError, collection, shelves, form } = state.value

    if (loadError !== null) {
      setFormError(
        'Speichern ist gesperrt, weil die Spieleliste beim Start nicht gelesen werden konnte.',
      )
      return null
    }

    const saved = await saveGame(repository, collection, shelves, {
      editing: form.editing,
      name: form.nameInput,
      playerCountMin: form.playerCountMinInput,
      playerCountMax: form.playerCountMaxInput,
      playerCountOpenEnded: form.playerCountOpenEndedInput,
      playTimeMin: form.playTimeMinInput,
      playTimeMax: form.playTimeMaxInput,
      playTimeOpenEnded: form.playTimeOpenEndedInput,
      lastPlayed: form.lastPlayedInput,
      genre: form.genreInput,
      secondaryGenres: form.secondaryGenresInput,
      gameMode: form.gameModeInput,
      rating: form.ratingInput,
      shelfId: form.shelfIdInput,
      expansionOf: form.expansionOfInput,
      combinableWith: form.combinableWithInput,
      description: form.descriptionInput,
      note: form.noteInput,
    })

    if (!saved.ok) {
      setFormError(saved.error)
      return null
    }
    return saved.value
  }

  // Klick auf "Speichern"
  async function saveForm(): Promise<void> {
    const saved = await saveFormInput()
    if (saved === null) return

    // Formular schließen und das gespeicherte Spiel gleich anzeigen
    change({
      collection: saved.collection,
      chosenGame: saved.game,
      formOpen: false,
      form: emptyForm(),
      pending: null,
    })
  }

  // Klick auf "Speichern & nächstes Spiel" (nur bei einem neuen Spiel):
  // speichern und gleich ein leeres Formular für das nächste Spiel zeigen.
  // Darüber steht, welches Spiel gerade gespeichert wurde.
  async function saveFormAndNext(): Promise<void> {
    if (state.value.form.editing !== null) return

    const saved = await saveFormInput()
    if (saved === null) return

    change({
      collection: saved.collection,
      chosenGame: null,
      formOpen: true,
      form: { ...emptyForm(), savedBefore: saved.game.name.text },
      pending: null,
    })
  }

  // Klick auf "Heute gespielt": beim ausgewählten Spiel "zuletzt gespielt" auf heute setzen
  // und gleich speichern, ohne Nachfrage.
  async function markChosenGamePlayedToday(): Promise<void> {
    const { loadError, collection, chosenGame } = state.value

    // Wie beim Speichern: nach einem Ladefehler wird die Datei nicht angefasst
    if (loadError !== null) {
      change({
        deleteState: {
          kind: 'failed',
          message:
            'Speichern ist gesperrt, weil die Spieleliste beim Start nicht gelesen werden konnte.',
        },
      })
      return
    }
    if (chosenGame === null) return

    const marked = await markGamePlayed(repository, collection, chosenGame)

    if (!marked.ok) {
      change({ deleteState: { kind: 'failed', message: marked.error } })
      return
    }
    // Das geänderte Spiel bleibt ausgewählt, die Details zeigen gleich das neue Datum
    change({
      collection: marked.value.collection,
      chosenGame: marked.value.game,
      deleteState: { kind: 'notAsked' },
    })
  }

  // Löschen in zwei Schritten: erst nachfragen, dann wirklich löschen
  function askDeleteChosenGame(): void {
    change({ deleteState: { kind: 'confirming' } })
  }

  function cancelDelete(): void {
    change({ deleteState: { kind: 'notAsked' } })
  }

  async function confirmDelete(): Promise<void> {
    const { loadError, collection, chosenGame } = state.value

    // Wie beim Speichern: nach einem Ladefehler wird die Datei nicht angefasst
    if (loadError !== null) {
      change({
        deleteState: {
          kind: 'failed',
          message:
            'Löschen ist gesperrt, weil die Spieleliste beim Start nicht gelesen werden konnte.',
        },
      })
      return
    }
    if (chosenGame === null) return

    const removed = await removeGame(repository, collection, chosenGame.id)

    if (!removed.ok) {
      change({ deleteState: { kind: 'failed', message: removed.error } })
      return
    }
    change({ collection: removed.value, chosenGame: null, deleteState: { kind: 'notAsked' } })
  }

  return {
    state,
    load,
    showDetail,
    showNewGame,
    confirmDiscard,
    cancelDiscard,
    editChosenGame,
    changeName,
    changePlayerCountMin,
    changePlayerCountMax,
    changePlayerCountOpenEnded,
    changePlayTimeMin,
    changePlayTimeMax,
    changePlayTimeOpenEnded,
    changeLastPlayed,
    changeGenre,
    toggleSecondaryGenre,
    toggleGameMode,
    changeRating,
    changeShelf,
    changeExpansionOf,
    addCombinable,
    removeCombinable,
    changeDescription,
    changeNote,
    cancelForm,
    // Alles, was speichert, läuft mit der Sperre: nie zwei Speichervorgänge auf einmal
    saveForm: () => whileSaving(state, saveForm),
    saveFormAndNext: () => whileSaving(state, saveFormAndNext),
    markChosenGamePlayedToday: () => whileSaving(state, markChosenGamePlayedToday),
    askDeleteChosenGame,
    cancelDelete,
    confirmDelete: () => whileSaving(state, confirmDelete),
    showShelves,
    showGames,
    showFind,
    showGameFromShelf,
    // Alles, was man in der Ansicht "Regale" tun kann
    ...createShelfActions(state, shelfRepository),
    // Alles, was man in der Ansicht "Spiel finden" tun kann
    ...createFindActions(state),
    // Alles, was man in der Ansicht "Daten" tun kann
    showData,
    ...createBackupActions(state, backupApi, load),
  }
}
