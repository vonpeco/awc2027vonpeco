export function isFeedPost(p) {
  return !!p && typeof p.id === "string" && p.id.length > 0 &&
    typeof p.text === "string" && p.text.trim().length > 0 && p.text.length <= 4000 &&
    typeof p.createdAt === "string" && Number.isFinite(Date.parse(p.createdAt)) &&
    ["private", "public"].includes(p.visibility) && typeof p.spoiler === "boolean" &&
    (p.animeId == null || Number.isSafeInteger(p.animeId) && p.animeId > 0) &&
    (p.animeTitle == null || typeof p.animeTitle === "string" && p.animeTitle.length <= 300) &&
    (p.episode == null || Number.isSafeInteger(p.episode) && p.episode > 0);
}
export function publicFeed(posts) {
  return posts.filter(p => isFeedPost(p) && p.visibility === "public")
    .map(({id,text,createdAt,spoiler,animeId,animeTitle,episode}) =>
      ({id,text,createdAt,spoiler,animeId,animeTitle,episode}))
    .sort((a,b) => Date.parse(b.createdAt)-Date.parse(a.createdAt));
}
