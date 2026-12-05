const MONTHS = new Map([
  ["jan", 1], ["feb", 2], ["mar", 3], ["apr", 4], ["may", 5], ["jun", 6],
  ["jul", 7], ["aug", 8], ["sep", 9], ["oct", 10], ["nov", 11], ["dec", 12]
]);

function plain(text) {
  return String(text ?? "").replace(/\[\/?[a-z][^\]]*\]/gi, "")
    .replace(/\s+/g, " ").trim();
}

function dateOnly(text, year) {
  const match = String(text).trim().match(/^([a-z]+)\s+(\d{1,2})(?:,\s*(20\d{2}))?$/i);
  if (!match) throw Error("Fecha del AWC no reconocida: " + text);
  const month = MONTHS.get(match[1].slice(0, 3).toLowerCase());
  const day = Number(match[2]);
  const dateYear = match[3] ? Number(match[3]) : year;
  if (!month || dateYear !== year) throw Error("Fecha del AWC inválida: " + text);
  const iso = dateYear + "-" + String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0");
  const timestamp = new Date(iso + "T00:00:00Z");
  if (timestamp.toISOString().slice(0, 10) !== iso) throw Error("Fecha del AWC inválida: " + text);
  return iso;
}

/**
 * Parses historical AWC BBCode without guessing its structure from a fixed year.
 * Only an explicit [*] with Started, Finished, criterion number and MAL anime link
 * is considered an entry. Incomplete entries fail the entire import.
 */
export function parseHistoricalAwcBbcode(source) {
  const raw = String(source ?? "");
  const header = raw.match(/Challenge Start Date:\[\/b\]\s*([a-z]+\s+\d{1,2},?\s+(20\d{2}))/i);
  const year = Number(header?.[2]);
  if (!year) throw Error("No se encontró el año del challenge.");
  const listStart = raw.search(/Challenge List:\[\/b\]\s*\[list=1\]/i);
  if (listStart === -1) throw Error("No se encontró la lista de consignas en el BBCode.");
  const listEnd = raw.indexOf("[/list][center]", listStart);
  const list = raw.slice(listStart, listEnd === -1 ? undefined : listEnd);
  const criteria = [];
  const anime = [];
  const mainGroups = new Set();
  let main = "";
  let sub = "";
  let context = "";
  let current = null;

  function finish(end) {
    if (!current) return;
    const block = list.slice(current.start, end).trim().replace(/\s*\[\/spoiler\]\s*$/i, "").trim();
    current = null;
    if (!block) return;
    const dates = block.match(/\[Started:\s*([^\]]+)\]\s*\[Finished:\s*([^\]]+)\]/i);
    if (!dates) throw Error("Faltan fechas en una consigna de " + main + ".");
    let remainder = block.slice(dates.index + dates[0].length).replace(/^\s*\[\/color\]\s*/i, "");
    const item = remainder.match(/^\s*\((\d+)\)\s*/);
    if (!item) throw Error("Falta el número de una consigna de " + main + ".");
    remainder = remainder.slice(item[0].length);
    const link = remainder.match(/\[url=https?:\/\/(?:www\.)?myanimelist\.net\/anime\/(\d+)(?:\/[^\]]*)?\]([\s\S]*?)\[\/url\]/i);
    if (!link) throw Error("Falta el enlace de MAL en la consigna (" + item[1] + ").");
    const title = plain(remainder.slice(0, link.index));
    const animeTitle = plain(link[2]);
    if (!title || !animeTitle) throw Error("Falta un título en la consigna (" + item[1] + ").");
    const start = dateOnly(dates[1], year), finishDate = dateOnly(dates[2], year);
    const animeId = Number(link[1]);
    if (!Number.isSafeInteger(animeId) || animeId <= 0) throw Error("ID de MAL inválido.");
    const details = remainder.slice(link.index + link[0].length)
      .replace(/(?:\s*\[\/(?:spoiler|list|center|quote)\])+\s*$/gi, "").trim();
    const number = Number(item[1]);
    const id = "awc-" + year + "-" + number;
    criteria.push({
      id, order: criteria.length, title: "(" + number + ") " + title,
      sourceText: block, group: currentGroup(),
      difficulty: [], validationMode: "manual", automaticRule: null,
      manualInstructions: title, status: "completed",
      assignedAnimeIds: [animeId],
      notes: "Started: " + start + " | Finished: " + finishDate + (details ? "\n" + details : ""),
      evidenceIds: []
    });
    anime.push({
      node: { id: animeId, title: animeTitle },
      list_status: { status: "completed", start_date: start, finish_date: finishDate }
    });
  }

  function currentGroup() { return [main, context, sub].filter(Boolean).join(" · "); }

  const tokens = /\[size=(140|110)\]([\s\S]*?)\[\/size\]|\[\*\]/gi;
  let match;
  while ((match = tokens.exec(list)) !== null) {
    finish(match.index);
    if (match[0] === "[*]") {
      if (!main) throw Error("Se encontró una consigna sin minijuego o curso.");
      current = { start: tokens.lastIndex };
      continue;
    }
    const heading = plain(match[2]);
    if (match[1] === "140") {
      main = heading;
      mainGroups.add(main);
      sub = "";
      context = "";
    } else if (/^Tarot Ending\b/i.test(heading)) {
      context = heading;
      sub = "";
    } else if (/^(?:BINGO CARD|TIER\b|QUEST\b|ROUTE\b)/i.test(heading)) {
      sub = heading;
    }
  }
  finish(list.length);
  if (criteria.length === 0) throw Error("No se encontraron consignas completadas.");
  if (new Set(criteria.map(item => item.id)).size !== criteria.length) throw Error("Hay números de consigna duplicados.");
  if (new Set(anime.map(item => item.node.id)).size !== anime.length) throw Error("Hay anime repetidos en el challenge.");
  const startText = raw.match(/Challenge Start Date:\[\/b\]\s*([^\r\n]+)/i)?.[1];
  const endText = raw.match(/Challenge Finish Date:\[\/b\]\s*([^\r\n]+)/i)?.[1];
  return {
    year,
    startDate: startText ? dateOnly(startText, year) : undefined,
    endDate: endText ? dateOnly(endText, year) : undefined,
    criteria, anime, groups: [...mainGroups],
    originalText: raw,
    level: raw.match(/Level:\[\/b\]\s*(\d+)/i)?.[1] ?? null
  };
}
