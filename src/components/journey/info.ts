import type { StationId } from "@/lib/nav";

/** Station names and the real process happening there, shown as a small HUD. */
export const STATION_INFO: Record<StationId, { name: string; steps: { it: string; en: string }[] }> = {
  screen: { name: "MONITOR · LCD", steps: [{ it: "subpixel RGB → cristalli liquidi → matrice TFT → retroilluminazione LED → scaler → porta HDMI", en: "RGB subpixels → liquid crystal → TFT matrix → LED backlight → scaler → HDMI port" }] },
  hdmi: { name: "HDMI · TMDS", steps: [{ it: "calza in rame · 4 coppie schermate (3 dati + clock) · segnale differenziale 8b/10b", en: "copper braid · 4 shielded pairs (3 data + clock) · 8b/10b differential signal" }] },
  ram: { name: "DDR5", steps: [{ it: "piste a lunghezza bilanciata → chip DRAM → ACTIVATE riga 0x1A4 → READ colonna 0x30 → BURST 16", en: "length-matched traces → DRAM chip → ACTIVATE row 0x1A4 → READ column 0x30 → BURST 16" }] },
  cpu: { name: "CPU", steps: [{ it: "die · L3 → L2 → L1 hit · VAESDEC: fetch → decode → execute → write-back", en: "die · L3 → L2 → L1 hit · VAESDEC: fetch → decode → execute → write-back" }] },
  aes: { name: "AES-NI · AES-256-GCM", steps: [{ it: "decifratura del record TLS · InvShiftRows → InvSubBytes → AddRoundKey → InvMixColumns", en: "TLS record decryption · InvShiftRows → InvSubBytes → AddRoundKey → InvMixColumns" }] },
  return: { name: "FRAMEBUFFER → HDMI → MONITOR", steps: [{ it: "il frame torna sullo schermo", en: "the frame goes back to the screen" }] },
};

