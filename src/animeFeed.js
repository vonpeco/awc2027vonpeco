export function isFeedPost(p) {
  return !!p && typeof p.id === "string" && p.id.length > 0 &&
    typeof p.text === "string" && (p.text.trim().length > 0 || !!p.media) && p.text.length <= 4000 &&
    typeof p.createdAt === "string" && Number.isFinite(Date.parse(p.createdAt)) &&
    ["private", "public"].includes(p.visibility) && typeof p.spoiler === "boolean" &&
    (p.draft == null || typeof p.draft === "boolean") &&
    (p.customDate == null || typeof p.customDate === "boolean") &&
    (p.tags == null || Array.isArray(p.tags) && p.tags.length <= 10 && p.tags.every(t => typeof t === "string" && t.trim().length > 0 && t.length <= 30)) &&
    (p.pinned == null || typeof p.pinned === "boolean") &&
    (p.animeId == null || Number.isSafeInteger(p.animeId) && p.animeId > 0) &&
    (p.animeTitle == null || typeof p.animeTitle === "string" && p.animeTitle.length <= 300) &&
    (p.media == null || ["image","video"].includes(p.media.kind) && typeof p.media.url === "string" && p.media.url.length <= 2048 && /^https:\/\/[^\s]+$/i.test(p.media.url)) &&
    (p.episode == null || Number.isSafeInteger(p.episode) && p.episode > 0);
}
export function publicFeed(posts) {
  return posts.filter(p => isFeedPost(p) && p.visibility === "public" && p.draft !== true)
    .map(({id,text,createdAt,spoiler,animeId,animeTitle,episode,media,pinned,tags}) =>
      ({id,text,createdAt,spoiler,animeId,animeTitle,episode,media,...(tags?.length?{tags}:{}),...(pinned===true?{pinned:true}:{})}))
    .sort((a,b) => Number(b.pinned===true)-Number(a.pinned===true)||Date.parse(b.createdAt)-Date.parse(a.createdAt));
}
