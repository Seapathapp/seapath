import sharp from "sharp";
import { mkdirSync } from "fs";
import { join } from "path";

const SRC = "attached_assets/AF42611C-5677-4B38-8D7F-A612E2452ADE_1774214192808.png";
const OUT = "client/public/portraits";
mkdirSync(OUT, { recursive: true });

const COLS = 5;
const ROWS = 2;
const PAD_X = 22;
const PAD_Y = 22;
const GAP_X = 14;
const GAP_Y = 14;
const CARD_W = Math.floor((1024 - PAD_X * 2 - GAP_X * (COLS - 1)) / COLS);
const CARD_H = Math.floor((1024 - PAD_Y * 2 - GAP_Y * (ROWS - 1)) / ROWS);
const PORTRAIT_H = Math.floor(CARD_H * 0.73);

const CHARACTERS = [
  { col: 0, row: 0, id: "aiden_carter",   name: "Aiden Carter",   role: "The Captain" },
  { col: 1, row: 0, id: "rafael_quiroz",  name: "Rafael Quiroz",  role: "The Chief Mate" },
  { col: 2, row: 0, id: "darius_nwosu",   name: "Darius Nwosu",   role: "Yacht Officer" },
  { col: 3, row: 0, id: "eleanor_vaughn", name: "Eleanor Vaughn", role: "The Deck Officer" },
  { col: 4, row: 0, id: "sofia_el_masri", name: "Sofia El-Masri", role: "Chief Stewardess" },
  { col: 0, row: 1, id: "nya_okafor",     name: "Nya Okafor",     role: "Radar Specialist" },
  { col: 1, row: 1, id: "kai_rivers",     name: "Kai Rivers",     role: "Tactical Officer" },
  { col: 2, row: 1, id: "sage_marin",     name: "Sage Marin",     role: "Signals Expert" },
  { col: 3, row: 1, id: "tidewraith",     name: "Tidewraith",     role: "The Deep" },
  { col: 4, row: 1, id: "orion_vael",     name: "Orion Vael",     role: "Deck Officer" },
];

for (const char of CHARACTERS) {
  const left = PAD_X + char.col * (CARD_W + GAP_X);
  const top  = PAD_Y + char.row * (CARD_H + GAP_Y);

  // Face-only crop (top 73%) — used in avatar display
  await sharp(SRC)
    .extract({ left, top, width: CARD_W, height: PORTRAIT_H })
    .resize(360, Math.floor(360 * PORTRAIT_H / CARD_W))
    .toFile(join(OUT, `${char.id}.png`));

  // Full card crop (100%) — used in gallery selector
  await sharp(SRC)
    .extract({ left, top, width: CARD_W, height: CARD_H })
    .resize(280, Math.floor(280 * CARD_H / CARD_W))
    .toFile(join(OUT, `${char.id}_card.png`));

  console.log(`✓ ${char.id}`);
}
console.log("Done.");
