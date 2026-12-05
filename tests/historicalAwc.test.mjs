import test from "node:test";
import assert from "node:assert/strict";
import { parseHistoricalAwcBbcode } from "../src/historicalAwc.js";

function heading(level, text) { return "[size=" + level + "][b]" + text + "[/b][/size]\n"; }
function item(number, malId, name, { start = "Jan 1", finish = "Oct 5", note = "", requirement } = {}) {
  return "[*][color=SEAGREEN][Started: " + start + "] [Finished: " + finish +
    "][/color] (" + number + ") " + (requirement ?? "Watch an anime with a [b]specific[/b] feature") +
    "\n[url=https://myanimelist.net/anime/" + malId + "/slug]" + name +
    "[/url]\n" + note + "\n";
}
const header = "[b]Challenge Start Date:[/b] January 01, 2025\n"+
  "[b]Challenge Finish Date:[/b] October 05, 2025\n"+
  "[b]Challenge List:[/b][list=1]\n";

test("AWC 2025 supports six mini-games and their nested bingo, tier, quest, tarot routes", () => {
  const source = header +
    heading(140, "MINI-GAME #1: DARTS") +
    item(2, 1468, "Baoh Raihousha", { note: "[color=#B22222][Proof: [url=https://myanimelist.net/stacks/59074]Stack[/url]][/color]" }) +
    heading(140, "MINI-GAME #2: BINGO") +
    heading(110, "BINGO CARD 17A") +
    item(8, 36106, "Shingeki no Kyojin: Lost Girls", { start: "Feb 19", finish: "May 29" }) +
    heading(110, "BINGO CARD 21A") +
    item(4, 34599, "Made in Abyss") +
    heading(140, "MINI-GAME #3: PLINKO") +
    heading(110, "TIER #1") +
    item(13, 1034, "Ouritsu Uchuugun: Honneamise no Tsubasa") +
    heading(140, "MINI-GAME #4: WHACK-A-MOLE") +
    heading(110, "QUEST A - Wizard") +
    item(11, 49778, "Kijin Gentoushou") +
    heading(140, "MINI-GAME #5: TAROT CARDS") +
    heading(110, "Tarot Ending : #1") +
    heading(110, "ROUTE 1: INTRODUCTION") +
    item(45, 39651, "Mob Psycho 100", { requirement: "Watch an anime that has an [url=https://example.com]English number[/url]" }) +
    heading(140, "MINI-GAME #6: DUCK POND") +
    item(1, 56055, "Monsters: Ippyaku Sanjou Hiryuu Jigoku") +
    "[/list]";
  const result = parseHistoricalAwcBbcode(source);
  assert.equal(result.year, 2025);
  assert.equal(result.criteria.length, 7);
  assert.equal(result.groups.length, 6);
  assert.equal(result.startDate, "2025-01-01");
  assert.equal(result.endDate, "2025-10-05");
  assert.equal(result.criteria[0].title, "(2) Watch an anime with a specific feature");
  assert.equal(result.criteria[1].group, "MINI-GAME #2: BINGO · BINGO CARD 17A");
  assert.equal(result.criteria[2].group, "MINI-GAME #2: BINGO · BINGO CARD 21A");
  assert.equal(result.criteria[3].group, "MINI-GAME #3: PLINKO · TIER #1");
  assert.equal(result.criteria[4].group, "MINI-GAME #4: WHACK-A-MOLE · QUEST A - Wizard");
  assert.equal(result.criteria[5].group, "MINI-GAME #5: TAROT CARDS · Tarot Ending : #1 · ROUTE 1: INTRODUCTION");
  assert.equal(result.criteria[5].title, "(45) Watch an anime that has an English number");
  assert.match(result.criteria[0].notes, /Stack/);
  assert.match(result.criteria[0].sourceText, /https:\/\/myanimelist.net\/stacks\/59074/);
  assert.equal(result.anime[0].node.title, "Baoh Raihousha");
  assert.equal(result.anime[1].list_status.start_date, "2025-02-19");
  assert.equal(result.criteria[0].assignedAnimeIds[0], 1468);
});

test("multiline MAL titles and older course layout work", () => {
  const source = header.replaceAll("2025", "2026") +
    heading(140, "COURSE #1: DRINK") +
    item(1, 55995, "Your Forma\n") +
    heading(140, "COURSE #2: STARTER") +
    item(2, 404, "Bastard!! Ankoku no Hakaishin", { start: "July 4", finish: "Sep 30" });
  const result = parseHistoricalAwcBbcode(source);
  assert.equal(result.criteria.length, 2);
  assert.equal(result.criteria[0].group, "COURSE #1: DRINK");
  assert.equal(result.anime[0].node.title, "Your Forma");
  assert.equal(result.anime[1].list_status.start_date, "2026-07-04");
});

test("malformed or duplicate historical entries cannot be silently imported", () => {
  assert.throws(() => parseHistoricalAwcBbcode(header + heading(140, "MINI-GAME #1: DARTS") +
    "[*][color=SEAGREEN][Started: Jan 1] [Finished: Jan 2][/color] (2) Missing anime\n"), /enlace de MAL/);
  assert.throws(() => parseHistoricalAwcBbcode(header + heading(140, "MINI-GAME #1: DARTS") +
    item(2, 100, "One") + item(2, 101, "Two")), /duplicados/);
  assert.throws(() => parseHistoricalAwcBbcode(header + heading(140, "MINI-GAME #1: DARTS") +
    item(2, 100, "One") + item(3, 100, "Same anime")), /repetidos/);
  assert.throws(() => parseHistoricalAwcBbcode(header + heading(140, "MINI-GAME #1: DARTS") +
    item(2, 100, "One", { start: "Feb 30" })), /inválida/);
});
