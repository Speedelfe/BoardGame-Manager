<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'

import type { Game } from '../../domain/Game'
import { genreNames, genres, type Genre } from '../../domain/GameGenres'
import { gameModeNames, gameModes, type GameMode } from '../../domain/GameMode'
import { todayIsoDate } from '../../domain/LastPlayed'
import { Rating } from '../../domain/Rating'
import type { Shelf } from '../../domain/Shelf'
import {
  canEditCombinable,
  canEditPlayerCountMax,
  canEditPlayTimeMax,
  canTogglePlayerCountOpenEnded,
  canTogglePlayTimeOpenEnded,
  canToggleSecondaryGenre,
  type GameForm,
} from '../gameForm'

// askDiscard = true: statt Speichern/Abbrechen wird "Änderungen verwerfen?" gefragt
// shelves: die Regale für die Auswahlliste, schon in der Reihenfolge der Anzeige
// baseGames: die Spiele, die als Grundspiel für "Erweiterung von" in Frage kommen, schon sortiert
// expansions: die Erweiterungen des Spiels, das bearbeitet wird (bei einem neuen Spiel leer).
//   Hat das Spiel welche, kann es selbst keine Erweiterung sein, die Auswahl ist dann gesperrt.
// combinableGames: die Spiele, die für "Kombinierbar mit" in Frage kommen, schon sortiert
// saving = true: Es wird gerade gespeichert, "Speichern" ist so lange ausgegraut
const props = defineProps<{
  form: GameForm
  shelves: Shelf[]
  baseGames: Game[]
  expansions: Game[]
  combinableGames: Game[]
  askDiscard: boolean
  saving: boolean
}>()

const emit = defineEmits<{
  changeName: [text: string]
  changePlayerCountMin: [text: string]
  changePlayerCountMax: [text: string]
  changePlayerCountOpenEnded: [openEnded: boolean]
  changePlayTimeMin: [text: string]
  changePlayTimeMax: [text: string]
  changePlayTimeOpenEnded: [openEnded: boolean]
  changeLastPlayed: [text: string]
  changeGenre: [text: string]
  toggleSecondaryGenre: [genre: Genre]
  toggleGameMode: [mode: GameMode]
  changeRating: [text: string]
  changeShelf: [shelfId: string]
  changeExpansionOf: [baseId: string]
  addCombinable: [gameId: string]
  removeCombinable: [gameId: string]
  changeDescription: [text: string]
  changeNote: [text: string]
  save: []
  saveAndNext: []
  cancel: []
  confirmDiscard: []
  cancelDiscard: []
}>()

// Der Kalender bietet keine Tage in der Zukunft an
const today = todayIsoDate()

// Nach "Speichern & nächstes Spiel" steht der Cursor gleich wieder im Feld "Spielname",
// damit man ohne Klick weitertippen kann
const nameInput = ref<HTMLInputElement | null>(null)
watch(
  () => props.form.savedBefore,
  async (savedBefore) => {
    if (savedBefore === null) return
    await nextTick()
    nameInput.value?.focus()
  },
)

// "Kombinierbar mit": die schon gewählten Spiele (alphabetisch)
// und die, die man noch hinzufügen kann
const chosenCombinable = computed(() =>
  props.combinableGames.filter((game) => props.form.combinableWithInput.includes(game.id.value)),
)
const addableCombinable = computed(() =>
  props.combinableGames.filter((game) => !props.form.combinableWithInput.includes(game.id.value)),
)

// Ein Spiel aus der Auswahlliste "Spiel hinzufügen …" wurde gewählt.
// Danach zeigt die Liste wieder "Spiel hinzufügen …", damit man gleich das nächste wählen kann.
function addCombinable(event: Event): void {
  const select = event.target as HTMLSelectElement
  emit('addCombinable', select.value)
  select.value = ''
}

// Der eingetippte Text aus einem Eingabefeld (auch Auswahlliste und mehrzeiliges Textfeld)
function textOf(event: Event): string {
  return (event.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement).value
}

// Ist das Häkchen eines Ankreuzfelds gesetzt?
function isChecked(event: Event): boolean {
  return (event.target as HTMLInputElement).checked
}
</script>

<template>
  <!-- Enter in einem Eingabefeld speichert, außer während der Nachfrage -->
  <form class="game-form game-form-wide" @submit.prevent="askDiscard || emit('save')">
    <h2>
      {{
        form.editing === null
          ? 'Trage ein neues Spiel ein'
          : `"${form.editing.name.text}" bearbeiten`
      }}
    </h2>

    <!-- Bestätigung nach "Speichern & nächstes Spiel" -->
    <p v-if="form.savedBefore !== null" class="saved-notice">
      „{{ form.savedBefore }}“ wurde gespeichert. Weiter mit dem nächsten Spiel.
    </p>

    <!-- Zwei Spalten: links Name, Beschreibung, Notiz, Regal und Datum,
         rechts Spieleranzahl, Spieldauer, Genres, Spielmodus und Bewertung -->
    <div class="form-columns">
      <div class="form-column form-column-left">
        <label for="game-name">Spielname</label>
        <input
          id="game-name"
          ref="nameInput"
          type="text"
          placeholder="Spielname"
          :value="form.nameInput"
          @input="emit('changeName', textOf($event))"
        />

        <!-- Grundspiel wählen, z.B. bei Smart 10 Nature das Spiel Smart 10.
             Es gibt nur eine Ebene: Ein Spiel mit eigenen Erweiterungen kann keine Erweiterung sein. -->
        <label for="expansion-of">Erweiterung von (freiwillig)</label>
        <select
          id="expansion-of"
          :value="form.expansionOfInput"
          :disabled="expansions.length > 0"
          @change="emit('changeExpansionOf', textOf($event))"
        >
          <option value="">keine Erweiterung (eigenständiges Spiel)</option>
          <option v-for="game in baseGames" :key="game.id.value" :value="game.id.value">
            {{ game.name.text }}
          </option>
        </select>
        <p v-if="expansions.length > 0" class="field-hint">
          Das Spiel hat selbst Erweiterungen und kann deshalb keine Erweiterung sein.
        </p>

        <!-- Eigenständige Spiele, die man auch zusammen spielen kann (z.B. Kakerlakensalat + -suppe).
             Die Verbindung wird beim Speichern automatisch auch beim anderen Spiel eingetragen.
             Bei einer Erweiterung gesperrt. -->
        <label for="combinable-with">Kombinierbar mit (freiwillig)</label>
        <select
          id="combinable-with"
          value=""
          :disabled="!canEditCombinable(form) || addableCombinable.length === 0"
          @change="addCombinable($event)"
        >
          <option value="">Spiel hinzufügen …</option>
          <option v-for="game in addableCombinable" :key="game.id.value" :value="game.id.value">
            {{ game.name.text }}
          </option>
        </select>
        <p v-if="!canEditCombinable(form)" class="field-hint">
          Eine Erweiterung kann nicht mit anderen Spielen kombinierbar sein.
        </p>
        <ul v-if="chosenCombinable.length > 0" class="chosen-list">
          <li v-for="game in chosenCombinable" :key="game.id.value">
            <span>{{ game.name.text }}</span>
            <button
              type="button"
              class="remove-button"
              :aria-label="`${game.name.text} entfernen`"
              @click="emit('removeCombinable', game.id.value)"
            >
              ×
            </button>
          </li>
        </ul>

        <!-- Die Höhe steht in style.css. Das Feld lässt sich an der Ecke größer ziehen. -->
        <label for="description">Beschreibung (freiwillig)</label>
        <textarea
          id="description"
          placeholder="Beschreibung"
          :value="form.descriptionInput"
          @input="emit('changeDescription', textOf($event))"
        ></textarea>

        <!-- Eigene Erfahrungen, getrennt vom Text der Verpackung. Etwas kleiner als die Beschreibung. -->
        <label for="note">Notiz (freiwillig)</label>
        <textarea
          id="note"
          placeholder="z.B. macht ab 5 Spielern am meisten Spaß"
          :value="form.noteInput"
          @input="emit('changeNote', textOf($event))"
        ></textarea>

        <!-- Die Regale selbst pflegt man in der Ansicht "Regale" -->
        <label for="shelf">Regal (freiwillig)</label>
        <select id="shelf" :value="form.shelfIdInput" @change="emit('changeShelf', textOf($event))">
          <option value="">kein Regal</option>
          <option v-for="shelf in shelves" :key="shelf.id.value" :value="shelf.id.value">
            {{ shelf.name.text }}
          </option>
        </select>

        <label for="last-played">Zuletzt gespielt (freiwillig)</label>
        <input
          id="last-played"
          type="date"
          :max="today"
          :value="form.lastPlayedInput"
          @input="emit('changeLastPlayed', textOf($event))"
        />
      </div>

      <div class="form-column form-column-right">
        <!-- "von" ist Pflicht. "von" allein ist eine einzelne Zahl, mit "bis" ein Bereich. -->
        <label for="player-count-min">Spieleranzahl</label>
        <div class="from-to">
          <input
            id="player-count-min"
            type="text"
            placeholder="von"
            :value="form.playerCountMinInput"
            @input="emit('changePlayerCountMin', textOf($event))"
          />
          <span>bis</span>
          <!-- "bis" lässt sich erst ausfüllen, wenn "von" ausgefüllt ist -->
          <input
            type="text"
            placeholder="bis"
            aria-label="Spieleranzahl bis"
            :disabled="!canEditPlayerCountMax(form)"
            :value="form.playerCountMaxInput"
            @input="emit('changePlayerCountMax', textOf($event))"
          />
        </div>
        <!-- Für Spiele ohne feste Höchstzahl. Mit Häkchen gibt es kein "bis". -->
        <label class="checkbox-line">
          <input
            type="checkbox"
            :checked="form.playerCountOpenEndedInput"
            :disabled="!canTogglePlayerCountOpenEnded(form)"
            @change="emit('changePlayerCountOpenEnded', isChecked($event))"
          />
          nach oben offen (ab "von")
        </label>

        <!-- Ab hier ist alles freiwillig -->
        <label for="play-time-min">Spieldauer in Minuten (freiwillig)</label>
        <div class="from-to">
          <input
            id="play-time-min"
            type="text"
            placeholder="von"
            :value="form.playTimeMinInput"
            @input="emit('changePlayTimeMin', textOf($event))"
          />
          <span>bis</span>
          <!-- "bis" lässt sich erst ausfüllen, wenn "von" ausgefüllt ist -->
          <input
            type="text"
            placeholder="bis"
            aria-label="Spieldauer bis"
            :disabled="!canEditPlayTimeMax(form)"
            :value="form.playTimeMaxInput"
            @input="emit('changePlayTimeMax', textOf($event))"
          />
        </div>
        <!-- Für Spiele, die beliebig lange dauern können. Mit Häkchen gibt es kein "bis". -->
        <label class="checkbox-line">
          <input
            type="checkbox"
            :checked="form.playTimeOpenEndedInput"
            :disabled="!canTogglePlayTimeOpenEnded(form)"
            @change="emit('changePlayTimeOpenEnded', isChecked($event))"
          />
          nach oben offen (ab "von")
        </label>

        <label for="genre">Genre (freiwillig)</label>
        <select id="genre" :value="form.genreInput" @change="emit('changeGenre', textOf($event))">
          <option value="">kein Genre</option>
          <option v-for="genre in genres" :key="genre" :value="genre">{{ genreNames[genre] }}</option>
        </select>

        <!-- Nebengenres gehen nur mit einem Genre, und das Genre selbst ist ausgegraut -->
        <fieldset class="secondary-genres">
          <legend>Nebengenres (freiwillig)</legend>
          <label v-for="genre in genres" :key="genre">
            <input
              type="checkbox"
              :checked="form.secondaryGenresInput.includes(genre)"
              :disabled="!canToggleSecondaryGenre(form, genre)"
              @change="emit('toggleSecondaryGenre', genre)"
            />
            {{ genreNames[genre] }}
          </label>
        </fieldset>

        <!-- Ein Spiel hat höchstens einen Spielmodus:
             Wird einer angekreuzt, verschwindet das Häkchen beim anderen. -->
        <fieldset class="genre-checks">
          <legend>Spielmodus (freiwillig)</legend>
          <label v-for="mode in gameModes" :key="mode">
            <input
              type="checkbox"
              :checked="form.gameModeInput === mode"
              @change="emit('toggleGameMode', mode)"
            />
            {{ gameModeNames[mode] }}
          </label>
        </fieldset>

        <!-- Eigene Bewertung: 1 = gar nicht mein Fall, 10 = Lieblingsspiel -->
        <label for="rating">Bewertung (freiwillig)</label>
        <select id="rating" :value="form.ratingInput" @change="emit('changeRating', textOf($event))">
          <option value="">keine Bewertung</option>
          <option v-for="value in Rating.allValues" :key="value" :value="String(value)">
            {{ value }} von {{ Rating.max }}
          </option>
        </select>
      </div>
    </div>

    <!-- Fehlermeldung nur anzeigen, wenn es eine gibt -->
    <p v-if="form.error !== null" class="error">{{ form.error }}</p>

    <template v-if="askDiscard">
      <p>Du hast ungespeicherte Eingaben. Änderungen verwerfen?</p>
      <div class="buttons">
        <button type="button" @click="emit('confirmDiscard')">Ja, verwerfen</button>
        <button type="button" @click="emit('cancelDiscard')">Nein, weiter bearbeiten</button>
      </div>
    </template>
    <div v-else class="buttons">
      <button type="submit" :disabled="saving">Speichern</button>
      <!-- Nur bei einem neuen Spiel: speichern und gleich das nächste eintragen -->
      <button
        v-if="form.editing === null"
        type="button"
        :disabled="saving"
        @click="emit('saveAndNext')"
      >
        Speichern &amp; nächstes Spiel
      </button>
      <button type="button" @click="emit('cancel')">Abbrechen</button>
    </div>
  </form>
</template>
