import type { ShallowRef } from 'vue'

import type { State } from './gameManager'

// Sperre während des Speicherns: Es läuft immer nur ein Speichervorgang auf einmal.
// Ein zweiter Klick (etwa ein Doppelklick auf "Speichern"), während noch gespeichert wird,
// wird einfach übergangen. Solange gesperrt ist, sind die Knöpfe zum Speichern und Löschen ausgegraut.
// Die Sperre wird danach immer aufgehoben, auch wenn das Speichern nicht geklappt hat.
export async function whileSaving(
  state: ShallowRef<State>,
  action: () => Promise<void>,
): Promise<void> {
  if (state.value.saving) return

  state.value = { ...state.value, saving: true }
  try {
    await action()
  } finally {
    state.value = { ...state.value, saving: false }
  }
}
