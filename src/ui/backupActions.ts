import type { ShallowRef } from 'vue'

import { errorMessage, type Result } from '../domain/Result'
import type {
  BackupApi,
  BackupContent,
  BackupCreated,
  BackupRestored,
} from '../infrastructure/ipc/backupApi'
import type { State } from './gameManager'
import { whileSaving } from './saving'
import { initialShelfView } from './shelfActions'

// Der Stand der Ansicht "Daten": was nach dem letzten Klick auf einen Backup-Knopf angezeigt wird.
// Er ist ein Teil des gesamten Stands (siehe gameManager.ts).
export type BackupViewState =
  | { kind: 'idle' } // nichts passiert, nur die Knöpfe
  | { kind: 'created'; created: BackupCreated } // Backup wurde angelegt
  | { kind: 'confirmRestore'; backup: BackupContent } // Backup gewählt, "Wirklich ersetzen?"
  | { kind: 'restored'; backup: BackupContent; restored: BackupRestored } // fertig ersetzt
  | { kind: 'failed'; message: string } // etwas hat nicht geklappt

export function initialBackupView(): BackupViewState {
  return { kind: 'idle' }
}

// Der Programmablauf der Ansicht "Daten": Backups anlegen und wiederherstellen.
// reload lädt nach dem Wiederherstellen Spiele und Regale neu aus den Dateien.
export function createBackupActions(
  state: ShallowRef<State>,
  api: BackupApi,
  reload: () => Promise<void>,
) {
  function change(backupView: BackupViewState): void {
    state.value = { ...state.value, backupView }
  }

  // Fragt den Hintergrundteil. Geht dabei etwas Unerwartetes schief (eine Ausnahme),
  // wird daraus eine Fehlermeldung wie bei jedem anderen Fehler.
  async function ask<T>(question: () => Promise<Result<T>>): Promise<Result<T>> {
    try {
      return await question()
    } catch (error) {
      return { ok: false, error: errorMessage(error) }
    }
  }

  // Klick auf "Backup anlegen": Der Hintergrundteil fragt nach dem Speicherort und legt es an
  async function createBackup(): Promise<void> {
    const created = await ask(() => api.create())

    if (!created.ok) {
      change({ kind: 'failed', message: created.error })
    } else if (created.value === null) {
      // Im Speicherfenster auf "Abbrechen" geklickt: nichts passiert
      change(initialBackupView())
    } else {
      change({ kind: 'created', created: created.value })
    }
  }

  // Klick auf "Backup wiederherstellen…": Datei auswählen und lesen, dann erst nachfragen
  async function chooseBackupToRestore(): Promise<void> {
    const opened = await ask(() => api.open())

    if (!opened.ok) {
      change({ kind: 'failed', message: opened.error })
    } else if (opened.value === null) {
      change(initialBackupView())
    } else {
      change({ kind: 'confirmRestore', backup: opened.value })
    }
  }

  // "Abbrechen" bei der Nachfrage: nichts wird geändert
  function cancelRestore(): void {
    change(initialBackupView())
  }

  // "Ja, ersetzen": Sammlung durch das Backup ersetzen und neu laden
  async function confirmRestore(): Promise<void> {
    const view = state.value.backupView
    if (view.kind !== 'confirmRestore') return

    const restored = await ask(() => api.restore(view.backup))
    if (!restored.ok) {
      change({ kind: 'failed', message: restored.error })
      return
    }

    // Was ausgewählt war, gibt es nach dem Ersetzen vielleicht nicht mehr
    state.value = { ...state.value, chosenGame: null, shelfView: initialShelfView() }
    await reload()
    change({ kind: 'restored', backup: view.backup, restored: restored.value })
  }

  return {
    // Mit der Sperre wie beim Speichern: Ein Doppelklick öffnet das Fenster nicht zweimal
    createBackup: () => whileSaving(state, createBackup),
    chooseBackupToRestore: () => whileSaving(state, chooseBackupToRestore),
    cancelRestore,
    confirmRestore: () => whileSaving(state, confirmRestore),
  }
}
