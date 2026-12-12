import { asset } from "@/lib/asset";
import { KEEPER_START, type HeroId } from "@/game/engine";
export { keeperPortrait } from "./keeperPortrait";

/**
 * Setup-screen faces for the seven keepers. Each gets one line: the thing you feel on wave one.
 * Stacks, seeds and the rest live in the guide. Portraits are shown in their own colours.
 */
export const KEEPERS: Array<{
  id: HeroId;
  name: string;
  /** Shown after the name: "Vaelithra the Schemer". */
  title: string;
  role: string;
  flavor: string;
  /** The one line on the card. */
  line: string;
  toneHz: number;
  portrait: string;
  /** Shown instead of `portrait` once the keeper reaches the top level (docs/art/PROMPTS.md section 4). Set it when the painting is in. */
  portraitTop?: string;
}> = [
  {
    id: "mynxi",
    name: "Mynxi",
    title: "the Hushbringer",
    role: "Head librarian",
    flavor: "“I'll file it under incidents once it stops moving.”",
    line: "Her first cannon costs 40, and every cannon she builds sees farther down the carpet.",
    toneHz: 300,
    portrait: asset("sprites/portrait-mynxi.webp"),
    portraitTop: asset("sprites/portrait-mynxi-top.webp"),
  },
  {
    id: "vael",
    name: "Vaelithra",
    title: "the Schemer",
    role: "Potions division",
    flavor: "“Sign here. The side effects are the fruit's problem.”",
    line: "Her shots make fruit drowsy, then asleep. Fully upgrade her towers and three more of her own open during the night.",
    toneHz: 250,
    portrait: asset("sprites/portrait-vael.webp"),
    portraitTop: asset("sprites/portrait-vael-top.webp"),
  },
  {
    id: "michael",
    name: "Sir Michael",
    title: "the Dragonsworn",
    role: "Dragon Knight",
    flavor: "“I'll tell you where I stand. Then I'll stand there.”",
    line: "Chooses his armour, then builds big: a Hoard for giant towers, Great merges, and a dragon that grows all night.",
    toneHz: 220,
    portrait: asset("sprites/portrait-michael.webp"),
    portraitTop: asset("sprites/portrait-michael-top.webp"),
  },
  {
    id: "elf",
    name: "Legal Elf",
    title: "the Unappealable",
    role: "Legal advisor",
    flavor: "“Objection. You're a pumpkin.”",
    line: "Objection! throws back what's at the door. Honey, stomp, then the Scales pass sentence.",
    toneHz: 330,
    portrait: asset("sprites/portrait-elf.webp"),
    portraitTop: asset("sprites/portrait-elf-top.webp"),
  },
  {
    id: "ooze",
    name: "Ooze Clues",
    title: "the Starlost",
    role: "Astral adventurer",
    flavor: "“This room has a secret. I can feel it.”",
    line: "The first fruit that gets past each wave doesn't count, and her Copycat costs nothing.",
    toneHz: 360,
    portrait: asset("sprites/portrait-ooze.webp"),
    portraitTop: asset("sprites/portrait-ooze-top.webp"),
  },
  {
    id: "scholar",
    name: "Dr. Samodovol",
    title: "the Well-Read",
    role: "The Scholar",
    flavor: "“All of this has happened before. I wrote down how it ended.”",
    line: "Every upgrade shelf has one extra card on it: the Doctor's pick.",
    toneHz: 200,
    portrait: asset("sprites/portrait-scholar.webp"),
    portraitTop: asset("sprites/portrait-scholar-top.webp"),
  },
  {
    id: "quack",
    name: "Quackarot",
    title: "the Foretold",
    role: "Duck of Destiny",
    flavor: "“Small duck. Big hair. Posts first, plans later.”",
    line: "His aura powers up every tower beside him, and his ki blasts daze the carpet.",
    toneHz: 280,
    portrait: asset("sprites/portrait-quack.webp"),
    portraitTop: asset("sprites/portrait-quack-top.webp"),
  },
  {
    id: "asser",
    name: "Asser Mälkki",
    title: "the Unbowed",
    role: "Author-Knight",
    flavor: "“You lose a few. You write them down. You keep going.”",
    line: `He starts with ${KEEPER_START.asser?.lives ?? 20} stacks. Every one he loses pays seeds and makes his towers hit harder.`,
    toneHz: 240,
    portrait: asset("sprites/portrait-asser.webp"),
    portraitTop: asset("sprites/portrait-asser-top.webp"),
  },
];


