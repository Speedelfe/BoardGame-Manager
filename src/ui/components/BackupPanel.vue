<script setup lang="ts">
import type { BackupViewState } from '../backupActions'

// view: was nach dem letzten Klick angezeigt wird (siehe backupActions.ts)
// gameCount, shelfCount: so viele Spiele und Regale hat die Sammlung gerade
// loadFailed = true: Die Sammlung konnte beim Start nicht gelesen werden.
//   Ein Backup anlegen geht dann nicht, wiederherstellen schon (so lässt sich das reparieren).
// saving = true: Es läuft gerade etwas, die Knöpfe sind so lange ausgegraut
defineProps<{
  view: BackupViewState
  gameCount: number
  shelfCount: number
  loadFailed: boolean
  saving: boolean
}>()

defineEmits<{
  create: []
  chooseRestore: []
  confirmRestore: []
  cancelRestore: []
}>()

// "1 Spiel", "3 Spiele", "1 Regal", "0 Regale"
function games(count: number): string {
  return count === 1 ? '1 Spiel' : `${count} Spiele`
}

function shelves(count: number): string {
  return count === 1 ? '1 Regal' : `${count} Regale`
}

// Wann das Backup angelegt wurde, z. B. "31.12.2026, 14:03"
function backupDate(createdAt: string): string {
  const date = new Date(createdAt)
  if (Number.isNaN(date.getTime())) return createdAt
  return date.toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })
}
</script>

<template>
  <section class="detail backup">
    <div class="detail-info">
      <h1>Daten</h1>

      <h2>Backup anlegen</h2>
      <p>
        Ein Backup ist eine einzelne Datei mit allen Spielen und Regalen. Lege sie am besten an
        einem anderen Ort ab, zum Beispiel auf einem USB-Stick oder in einem Cloud-Ordner. Dann ist
        die Sammlung auch sicher, wenn mit dem Rechner etwas passiert.
      </p>
      <div class="buttons">
        <button :disabled="saving || loadFailed" @click="$emit('create')">Backup anlegen …</button>
      </div>

      <h2>Backup wiederherstellen</h2>
      <p>
        Ersetzt alle Spiele und Regale durch die aus einem Backup. Vorher fragt die App noch einmal
        nach. Der bisherige Stand wird automatisch gesichert, bevor er ersetzt wird.
      </p>
      <div class="buttons">
        <button :disabled="saving || view.kind === 'confirmRestore'" @click="$emit('chooseRestore')">
          Backup wiederherstellen …
        </button>
      </div>

      <!-- Meldung zum letzten Klick -->
      <div v-if="view.kind === 'created'" class="backup-message">
        Backup angelegt mit {{ games(view.created.gameCount) }} und
        {{ shelves(view.created.shelfCount) }}:
        <div class="backup-path">{{ view.created.path }}</div>
      </div>

      <div v-else-if="view.kind === 'confirmRestore'" class="backup-message">
        <p>
          Backup vom {{ backupDate(view.backup.createdAt) }} mit
          {{ games(view.backup.games.length) }} und {{ shelves(view.backup.shelves.length) }}.
        </p>
        <p v-if="loadFailed">
          Die jetzige Sammlung konnte beim Start nicht gelesen werden. Sie wird durch das Backup
          ersetzt.
        </p>
        <p v-else>
          Die jetzige Sammlung mit {{ games(gameCount) }} und {{ shelves(shelfCount) }} wird
          dadurch ersetzt.
        </p>
        <div class="buttons">
          <span>Wirklich ersetzen?</span>
          <button :disabled="saving" @click="$emit('confirmRestore')">Ja, ersetzen</button>
          <button :disabled="saving" @click="$emit('cancelRestore')">Abbrechen</button>
        </div>
      </div>

      <div v-else-if="view.kind === 'restored'" class="backup-message">
        Backup vom {{ backupDate(view.backup.createdAt) }} wiederhergestellt:
        {{ games(view.backup.games.length) }} und {{ shelves(view.backup.shelves.length) }}.
        Der Stand davor liegt hier:
        <div class="backup-path">{{ view.restored.safetyFolder }}</div>
      </div>

      <p v-else-if="view.kind === 'failed'" class="error backup-message">{{ view.message }}</p>
    </div>
  </section>
</template>
