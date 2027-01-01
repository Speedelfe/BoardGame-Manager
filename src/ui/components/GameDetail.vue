<script setup lang="ts">
import { computed } from 'vue'

import type { Game } from '../../domain/Game'
import { genreNames } from '../../domain/GameGenres'
import { gameModeNames } from '../../domain/GameMode'
import { todayIsoDate } from '../../domain/LastPlayed'
import { deleteQuestion } from '../deleteQuestion'
import type { DeleteState } from '../gameManager'

// shelfName: der Name des Regals, in dem das Spiel steht. Das Spiel selbst kennt nur die ID des Regals.
// baseGame: das Grundspiel, wenn das Spiel eine Erweiterung ist (sonst null)
// expansions: die Erweiterungen des Spiels, alphabetisch (leer, wenn es keine gibt)
// combinableGames: die Spiele, mit denen es kombinierbar ist, alphabetisch (leer, wenn es keine gibt)
// saving = true: Es wird gerade gespeichert, "Heute gespielt" und "Ja, löschen" sind so lange ausgegraut
const props = defineProps<{
  game: Game
  shelfName: string | null
  baseGame: Game | null
  expansions: Game[]
  combinableGames: Game[]
  deleteState: DeleteState
  saving: boolean
}>()

// Das steht bei Angaben, die nicht ausgefüllt wurden
const empty = '–'

// Die freiwilligen Angaben als Text für die Anzeige
const info = computed(() => {
  const { playTime, lastPlayed, genres, mode, rating, description, note } = props.game.details

  return {
    playTime: playTime?.text ?? empty,
    genre: genres.main === null ? empty : genreNames[genres.main],
    secondaryGenres: genres.secondary.map((genre) => genreNames[genre]).join(', ') || empty,
    mode: mode === null ? empty : gameModeNames[mode],
    rating: rating?.text ?? empty,
    shelf: props.shelfName ?? empty,
    lastPlayed: lastPlayed?.text ?? empty,
    description: description ?? empty,
    note: note ?? empty,
  }
})

// Steht bei "zuletzt gespielt" schon der heutige Tag? Dann ist "Heute gespielt" ausgegraut.
const playedToday = computed(() => props.game.details.lastPlayed?.isoDate === todayIsoDate())

// Die Knöpfe schicken nur Ereignisse, nicht das Spiel selbst:
// Der Programmablauf weiß, welches Spiel gerade ausgewählt ist.
// "choose" ist der Klick auf Grundspiel, Erweiterung oder kombinierbares Spiel:
// Dann wird dieses Spiel angezeigt.
defineEmits<{
  choose: [game: Game]
  playedToday: []
  edit: []
  askDelete: []
  confirmDelete: []
  cancelDelete: []
}>()
</script>

<template>
  <section class="detail">
    <div class="detail-info">
      <h1>{{ game.name.text }}</h1>
      <!-- Die Verbindung zwischen Grundspiel und Erweiterungen, nur wenn es eine gibt.
           Ein Klick auf einen Namen zeigt dieses Spiel an. -->
      <p v-if="baseGame !== null">
        Erweiterung von:
        <button class="link-button" @click="$emit('choose', baseGame)">
          {{ baseGame.name.text }}
        </button>
      </p>
      <p v-if="expansions.length > 0">
        Erweiterungen:
        <template v-for="(expansion, index) in expansions" :key="expansion.id.value">
          <button class="link-button" @click="$emit('choose', expansion)">
            {{ expansion.name.text }}</button
          ><template v-if="index < expansions.length - 1">, </template>
        </template>
      </p>
      <!-- Eigenständige Spiele, die man auch zusammen mit diesem spielen kann -->
      <p v-if="combinableGames.length > 0">
        Kombinierbar mit:
        <template v-for="(partner, index) in combinableGames" :key="partner.id.value">
          <button class="link-button" @click="$emit('choose', partner)">
            {{ partner.name.text }}</button
          ><template v-if="index < combinableGames.length - 1">, </template>
        </template>
      </p>
      <p>Spieleranzahl: {{ game.playerCount.text }}</p>
      <p>Spieldauer: {{ info.playTime }}</p>
      <p>Genre: {{ info.genre }}</p>
      <p>Nebengenres: {{ info.secondaryGenres }}</p>
      <p>Spielmodus: {{ info.mode }}</p>
      <p>Bewertung: {{ info.rating }}</p>
      <p>Regal: {{ info.shelf }}</p>
      <p>Zuletzt gespielt: {{ info.lastPlayed }}</p>
      <!-- Zeilenumbrüche von Beschreibung und Notiz bleiben erhalten (siehe style.css) -->
      <p class="multiline">Beschreibung: {{ info.description }}</p>
      <p class="multiline">Notiz: {{ info.note }}</p>
    </div>

    <div class="buttons">
      <!-- Löschen in zwei Schritten: erst nachfragen -->
      <template v-if="deleteState.kind === 'confirming'">
        <span>{{ deleteQuestion(expansions) }}</span>
        <button :disabled="saving" @click="$emit('confirmDelete')">Ja, löschen</button>
        <button @click="$emit('cancelDelete')">Abbrechen</button>
      </template>
      <template v-else>
        <span v-if="deleteState.kind === 'failed'" class="error">{{ deleteState.message }}</span>
        <!-- Setzt "zuletzt gespielt" auf heute und speichert sofort -->
        <button :disabled="playedToday || saving" @click="$emit('playedToday')">
          Heute gespielt
        </button>
        <button @click="$emit('edit')">Bearbeiten</button>
        <button @click="$emit('askDelete')">Löschen</button>
      </template>
    </div>
  </section>
</template>
