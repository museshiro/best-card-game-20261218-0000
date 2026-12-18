// Sigilfall — Duel of the Ember Court: make.fun entry program.
// Copies the static game and its screenshots into the output directory and
// writes the dossier describing them. Deterministic: no timestamps, no random.
import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

mkdirSync(outputDir, { recursive: true });

// Copy game/ and screenshots/ recursively, overwriting files in place.
// The output directory itself is never removed (the grader mounts it).
for (const part of ["game", "screenshots"]) {
  cpSync(join(repoDir, part), join(outputDir, part), {
    recursive: true,
    force: true,
  });
}

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});

// buildDossier returns the dossier already serialized (JSON bytes/text).
if (typeof dossier === "string" || dossier instanceof Uint8Array) {
  writeFileSync(join(outputDir, "dossier.json"), dossier);
} else {
  writeFileSync(join(outputDir, "dossier.json"), JSON.stringify(dossier, null, 2) + "\n");
}
console.log("Sigilfall entry written to", outputDir);
