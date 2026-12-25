import { fail, ok, type Result } from './Result'

// Eigene Bewertung eines Spiels (Value Object): eine ganze Zahl von 1 (gar nicht mein Fall)
// bis 10 (Lieblingsspiel). Dieselbe Skala wie bei BoardGameGeek.
export class Rating {
  static readonly min = 1
  static readonly max = 10

  // Alle möglichen Bewertungen, für die Auswahlliste im Formular
  static readonly allValues: readonly number[] = Array.from(
    { length: Rating.max - Rating.min + 1 },
    (_, index) => Rating.min + index,
  )

  private constructor(readonly value: number) {}

  // Bewertung aus einer gespeicherten Zahl, z.B. aus der Datei
  static fromNumber(value: number): Result<Rating> {
    if (!Number.isInteger(value) || value < Rating.min || value > Rating.max) {
      return fail(`Die Bewertung muss eine ganze Zahl von ${Rating.min} bis ${Rating.max} sein.`)
    }
    return ok(new Rating(value))
  }

  // Bewertung aus dem Formular. Die Bewertung ist freiwillig: Leerer Text ergibt null.
  static fromInput(input: string): Result<Rating | null> {
    const text = input.trim()
    if (text === '') {
      return ok(null)
    }
    // Nur Ziffern, also kein "7,5" oder "sieben"
    if (!/^\d{1,2}$/.test(text)) {
      return fail(`Die Bewertung muss eine ganze Zahl von ${Rating.min} bis ${Rating.max} sein.`)
    }
    return Rating.fromNumber(Number(text))
  }

  // Für die Anzeige: "8 von 10"
  get text(): string {
    return `${this.value} von ${Rating.max}`
  }
}
