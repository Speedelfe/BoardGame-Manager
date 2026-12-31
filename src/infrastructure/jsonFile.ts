import { copyFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

// Helfer für die JSON-Dateien, in denen Spiele (games.json) und Regale (shelves.json) liegen.
// Jede Datei gehört genau einem Repository, das sie immer als Ganzes schreibt.

// Liest die Datei und gibt ihren Inhalt zurück. Was für ein Inhalt es ist, muss der Aufrufer prüfen.
// Ist die Datei kein gültiges JSON, gibt es eine Ausnahme (Error).
export async function readJson(path: string): Promise<unknown> {
  return JSON.parse(await readFile(path, 'utf8'))
}

// Schreibt den Inhalt als JSON in die Datei. Gibt es die Datei noch nicht, wird sie angelegt.
//
// Geschrieben wird erst in eine Hilfsdatei (.tmp), die dann die echte Datei ersetzt.
// So bleibt der alte Stand heil, falls beim Schreiben etwas schiefgeht.
// Der Stand vor dem Speichern bleibt als Sicherungskopie (.bak) liegen,
// außer bei keepBackup = false (z. B. für Backup-Dateien, die man selbst irgendwo ablegt).
export async function writeJsonFile(
  path: string,
  content: object,
  { keepBackup = true }: { keepBackup?: boolean } = {},
): Promise<void> {
  const json = JSON.stringify(content, null, 2)

  // Ordner anlegen, falls es ihn noch nicht gibt
  await mkdir(dirname(resolve(path)), { recursive: true })

  const tempPath = path + '.tmp'
  await writeFile(tempPath, json, 'utf8')

  if (keepBackup && existsSync(path)) {
    await copyFile(path, path + '.bak')
  }
  await rename(tempPath, path)
}

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
