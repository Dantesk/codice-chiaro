import type { StationId } from "@/lib/nav";

/** Station names and the real process happening there, shown as a small HUD. */
export const STATION_INFO: Record<StationId, { name: string; steps: { it: string; en: string }[] }> = {
  screen: { name: "MONITOR", steps: [{ it: "pixel RGB → filtro colore → cristalli liquidi → retroilluminazione", en: "RGB pixels → color filter → liquid crystal → backlight" }] },
  hdmi: { name: "HDMI · TMDS", steps: [{ it: "3 coppie dati + clock · simboli 8b/10b", en: "3 data pairs + clock · 8b/10b symbols" }] },
  ram: { name: "DDR5", steps: [{ it: "ACTIVATE riga 0x1A4 → READ colonna 0x30 → BURST", en: "ACTIVATE row 0x1A4 → READ column 0x30 → BURST" }] },
  cpu: { name: "CPU", steps: [{ it: "L3 → L2 → L1 hit · fetch → decode → execute → memory → write-back", en: "L3 → L2 → L1 hit · fetch → decode → execute → memory → write-back" }] },
  aes: { name: "AES-256-GCM", steps: [{ it: "round 1/14 · SubBytes → ShiftRows → MixColumns → AddRoundKey", en: "round 1/14 · SubBytes → ShiftRows → MixColumns → AddRoundKey" }] },
  return: { name: "FRAMEBUFFER → HDMI → MONITOR", steps: [{ it: "il frame torna sullo schermo", en: "the frame goes back to the screen" }] },
};

