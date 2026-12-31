// Tests für die Rückfrage vor dem Löschen eines Spiels
import { describe, expect, test } from 'vitest'

import { deleteQuestion } from '../../src/ui/deleteQuestion'
import { azul, dixit } from '../testData'

describe('Rückfrage vor dem Löschen', () => {
  test('Ohne Erweiterungen wird nur nachgefragt', () => {
    expect(deleteQuestion([])).toBe('Wirklich löschen?')
  })

  test('Eine Erweiterung wird mit Namen genannt', () => {
    expect(deleteQuestion([dixit])).toBe(
      'Wirklich löschen? Die Erweiterung Dixit wird mitgelöscht.',
    )
  })

  test('Mehrere Erweiterungen werden gezählt und mit Namen genannt', () => {
    expect(deleteQuestion([azul, dixit])).toBe(
      'Wirklich löschen? Die 2 Erweiterungen (Azul, Dixit) werden mitgelöscht.',
    )
  })
})
