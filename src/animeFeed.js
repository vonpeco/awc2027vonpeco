function isFeedMedia(media) {
  if (media.kind === "cloudinary") {
    return typeof media.mediaId === "string" &&
      /^feed\/[a-f0-9]{32}\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(media.mediaId) &&
      ["jpg", "png", "gif", "webp"].includes(media.format);
  }
  return ["image", "video"].includes(media.kind) && typeof media.url === "string" &&
    media.url.length <= 2048 && /^https:\/\/[^\s]+$/i.test(media.url);
}

function publicImage({kind,mediaId,format}) {
  return {kind,mediaId,format};
}

export function isFeedPost(p) {
  return !!p && typeof p.id === "string" && p.id.length > 0 &&
    typeof p.text === "string" && (p.text.trim().length > 0 || !!p.media || (Array.isArray(p.gallery) && p.gallery.length > 0)) && p.text.length <= 4000 &&
    typeof p.createdAt === "string" && Number.isFinite(Date.parse(p.createdAt)) &&
    ["private", "public"].includes(p.visibility) && typeof p.spoiler === "boolean" &&
    (p.draft == null || typeof p.draft === "boolean") &&
    (p.customDate == null || typeof p.customDate === "boolean") &&
    (p.tags == null || Array.isArray(p.tags) && p.tags.length <= 10 && p.tags.every(t => typeof t === "string" && t.trim().length > 0 && t.length <= 30)) &&
    (p.pinned == null || typeof p.pinned === "boolean") &&
    (p.animeId == null || Number.isSafeInteger(p.animeId) && p.animeId > 0) &&
    (p.animeTitle == null || typeof p.animeTitle === "string" && p.animeTitle.length <= 300) &&
    (p.media == null || isFeedMedia(p.media)) &&
    (p.cloudGallery == null || (p.media?.kind === "cloudinary" && Array.isArray(p.cloudGallery) &&
      p.cloudGallery.length >= 1 && p.cloudGallery.length <= 3 &&
      p.cloudGallery.every(image => image?.kind === "cloudinary" && isFeedMedia(image)) &&
      new Set([p.media, ...p.cloudGallery].map(image => image.mediaId)).size === p.cloudGallery.length + 1)) &&
    (p.gallery == null || (p.media == null && Array.isArray(p.gallery) && p.gallery.length >= 1 && p.gallery.length <= 4 && p.gallery.every(u => typeof u === "string" && u.length <= 2048 && /^https:\/\/[^\s]+$/i.test(u)))) &&
    (p.episode == null || Number.isSafeInteger(p.episode) && p.episode > 0);
}
export function publicFeed(posts) {
  return posts.filter(p => isFeedPost(p) && p.visibility === "public" && p.draft !== true)
    .map(({id,text,createdAt,spoiler,animeId,animeTitle,episode,media,pinned,tags,gallery,cloudGallery}) =>
      ({id,text,createdAt,spoiler,animeId,animeTitle,episode,media:media?.kind==="cloudinary"
        ? publicImage(media) : media,...(cloudGallery?.length?{cloudGallery:cloudGallery.map(publicImage)}:{}),...(gallery?.length?{gallery}:{}),...(tags?.length?{tags}:{}),...(pinned===true?{pinned:true}:{})}))
    .sort((a,b) => Number(b.pinned===true)-Number(a.pinned===true)||Date.parse(b.createdAt)-Date.parse(a.createdAt));
}
