const ALLOWED_ORIGINS = new Set(["https://vonpeco.github.io"]);

function isAllowedOrigin(origin) {
  return ALLOWED_ORIGINS.has(origin);
}

function cors(origin) {
  return {
    ...(isAllowedOrigin(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
    "Access-Control-Allow-Methods": "GET, PUT, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...cors(origin)
    }
  });
}


async function handlePublication(request, env, url, origin) {
  if (!env.AWC_DB) return json({ error: "Falta configurar el binding D1 AWC_DB." }, 503, origin);
  if (request.method === "GET") {
    const slug = url.searchParams.get("slug") || "";
    if (!/^[a-z0-9-]{3,48}$/.test(slug)) return json({ error: "Identificador público inválido." }, 400, origin);
    const row = await env.AWC_DB.prepare(
      "SELECT payload, updated_at FROM awc_publications WHERE slug = ?"
    ).bind(slug).first();
    if (!row) return json({ error: "Esta publicación no existe o no está disponible." }, 404, origin);
    try {
      return json({ publication: JSON.parse(row.payload), updatedAt: row.updated_at }, 200, origin);
    } catch {
      return json({ error: "La publicación guardada no es válida." }, 500, origin);
    }
  }
  if (request.method !== "PUT") return json({ error: "Method not allowed" }, 405, origin);
  const id = url.searchParams.get("id") || "";
  if (!/^[a-f0-9]{32}$/.test(id)) return json({ error: "Identificador de sincronización inválido." }, 400, origin);
  let body;
  try { body = await request.json(); } catch { return json({ error: "El cuerpo no es JSON válido." }, 400, origin); }
  const slug = body?.slug || "";
  const updatedAt = body?.updatedAt || "";
  const payload = body?.publication;
  if (!/^[a-z0-9-]{3,48}$/.test(slug) || typeof updatedAt !== "string" ||
      !payload || typeof payload !== "object" || !Array.isArray(payload.challenges)) {
    return json({ error: "La publicación está incompleta." }, 400, origin);
  }
  const serialized = JSON.stringify(payload);
  if (serialized.length > 500000) return json({ error: "La publicación supera el tamaño permitido." }, 413, origin);
  const workspace = await env.AWC_DB.prepare(
    "SELECT auth_key FROM awc_workspaces WHERE id = ?"
  ).bind(id).first();
  if (!workspace) return json({ error: "No existe un espacio sincronizado para autorizar esta publicación." }, 404, origin);
  const expected = await signUpdate(workspace.auth_key, 0, updatedAt, slug, serialized);
  if (!safeEqual(body.auth, expected)) return json({ error: "La autorización de publicación no es válida." }, 403, origin);
  const result = await env.AWC_DB.prepare(
    "INSERT INTO awc_publications (slug, workspace_id, updated_at, payload) VALUES (?, ?, ?, ?) ON CONFLICT(slug) DO UPDATE SET workspace_id = excluded.workspace_id, updated_at = excluded.updated_at, payload = excluded.payload WHERE awc_publications.workspace_id = excluded.workspace_id RETURNING slug"
  ).bind(slug, id, updatedAt, serialized).first();
  if (!result) return json({ error: "Ese enlace público ya pertenece a otro espacio." }, 409, origin);
  return json({ ok: true, slug, updatedAt }, 200, origin);
}

function hexToBytes(hex) {
  return Uint8Array.from(hex.match(/.{2}/g) || [], part => Number.parseInt(part, 16));
}

function bytesToHex(bytes) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

async function signUpdate(authKey, baseVersion, updatedAt, iv, ciphertext) {
  const key = await crypto.subtle.importKey(
    "raw",
    hexToBytes(authKey),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const message = new TextEncoder().encode([baseVersion, updatedAt, iv, ciphertext].join("\n"));
  return bytesToHex(new Uint8Array(await crypto.subtle.sign("HMAC", key, message)));
}

function safeEqual(left, right) {
  if (typeof left !== "string" || typeof right !== "string" || left.length !== right.length) return false;
  let difference = 0;
  for (let i = 0; i < left.length; i++) difference |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return difference === 0;
}

async function handleWorkspace(request, env, url, origin) {
  if (!env.AWC_DB) return json({ error: "Falta configurar el binding D1 AWC_DB." }, 503, origin);

  const id = url.searchParams.get("id") || "";
  if (!/^[a-f0-9]{32}$/.test(id)) {
    return json({ error: "Identificador de sincronización inválido." }, 400, origin);
  }

  const selectCurrent = () => env.AWC_DB.prepare(
    "SELECT version, updated_at, iv, ciphertext, auth_key FROM awc_workspaces WHERE id = ?"
  ).bind(id).first();

  const toRecord = row => row ? {
    version: row.version,
    updatedAt: row.updated_at,
    iv: row.iv,
    ciphertext: row.ciphertext
  } : null;

  if (request.method === "GET") {
    const current = await selectCurrent();
    return json({ version: current?.version ?? 0, record: toRecord(current) }, 200, origin);
  }

  if (request.method !== "PUT") return json({ error: "Method not allowed" }, 405, origin);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "El cuerpo no es JSON válido." }, 400, origin);
  }

  if (!Number.isInteger(body?.baseVersion) || body.baseVersion < 0 ||
      typeof body?.iv !== "string" || body.iv.length > 128 ||
      typeof body?.ciphertext !== "string" || body.ciphertext.length > 1800000 ||
      typeof body?.updatedAt !== "string" ||
      (body.authKey !== undefined && !/^[a-f0-9]{64}$/.test(body.authKey)) ||
      (body.auth !== undefined && !/^[a-f0-9]{64}$/.test(body.auth))) {
    return json({ error: "El paquete de sincronización está incompleto o supera el tamaño permitido." }, 400, origin);
  }

  const current = await selectCurrent();

  if (!current) {
    if (body.baseVersion !== 0) return json({ conflict: true, version: 0, record: null }, 409, origin);
    if (!body.authKey) return json({ error: "Falta la prueba inicial de la clave de sincronización." }, 403, origin);

    const inserted = await env.AWC_DB.prepare(
      "INSERT INTO awc_workspaces (id, version, updated_at, iv, ciphertext, auth_key) VALUES (?, 1, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING RETURNING version"
    ).bind(id, body.updatedAt, body.iv, body.ciphertext, body.authKey).first();

    if (!inserted) {
      const latest = await selectCurrent();
      return json({ conflict: true, version: latest?.version ?? 0, record: toRecord(latest) }, 409, origin);
    }
    return json({ version: inserted.version, updatedAt: body.updatedAt }, 200, origin);
  }

  if (body.baseVersion !== current.version) {
    return json({ conflict: true, version: current.version, record: toRecord(current) }, 409, origin);
  }
  if (!body.auth) return json({ error: "Falta la firma de autorización." }, 403, origin);

  const expectedAuth = await signUpdate(
    current.auth_key, body.baseVersion, body.updatedAt, body.iv, body.ciphertext
  );
  if (!safeEqual(body.auth, expectedAuth)) {
    return json({ error: "La clave de sincronización no es válida." }, 403, origin);
  }

  const updated = await env.AWC_DB.prepare(
    "UPDATE awc_workspaces SET version = version + 1, updated_at = ?, iv = ?, ciphertext = ? WHERE id = ? AND version = ? RETURNING version"
  ).bind(body.updatedAt, body.iv, body.ciphertext, id, body.baseVersion).first();

  if (!updated) {
    const latest = await selectCurrent();
    return json({ conflict: true, version: latest?.version ?? 0, record: toRecord(latest) }, 409, origin);
  }

  return json({ version: updated.version, updatedAt: body.updatedAt }, 200, origin);
}

async function handleAsk(request, env, url, origin) {
  if (!env.AWC_DB) return json({error:"Servicio no disponible"},503,origin);
  const db=env.AWC_DB, slug=url.searchParams.get("slug")||"";
  if (!/^[a-z0-9-]{3,48}$/.test(slug)) return json({error:"Identificador inválido"},400,origin);
  const owner=await db.prepare("SELECT p.workspace_id,w.auth_key FROM awc_publications p JOIN awc_workspaces w ON w.id=p.workspace_id WHERE p.slug=?").bind(slug).first();
  if (!owner) return json({error:"No disponible"},404,origin);
  const settings=await db.prepare("SELECT accepting FROM ask_settings WHERE slug=?").bind(slug).first();
  if(request.method==="GET"){
    const rows=await db.prepare("SELECT id,question,answer,answered_at FROM ask_questions WHERE slug=? AND status='answered' ORDER BY answered_at DESC LIMIT 100").bind(slug).all();
    return json({accepting:settings?.accepting===1,questions:rows.results},200,origin);
  }
  if(request.method!=="POST" || !isAllowedOrigin(origin)) return json({error:"Solicitud no permitida"},403,origin);
  const raw=await request.text();
  if(raw.length>16000) return json({error:"Solicitud demasiado grande"},413,origin);
  let body;try{body=JSON.parse(raw)}catch{return json({error:"JSON inválido"},400,origin)}
  if(body?.action==="submit"){
    if(settings?.accepting!==1) return json({error:"Preguntas cerradas"},403,origin);
    const question=typeof body.question==="string"?body.question.trim():"";
    if(!question||question.length>1000||body.website) return json({error:"Pregunta inválida"},400,origin);
    const cutoff=new Date(Date.now()-60000).toISOString();
    const inserted=await db.prepare("INSERT INTO ask_questions(id,slug,question,created_at) SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM ask_questions WHERE slug=? AND created_at>?)<10 RETURNING id").bind(crypto.randomUUID(),slug,question,new Date().toISOString(),slug,cutoff).first();
    return inserted?json({ok:true},201,origin):json({error:"Demasiadas preguntas. Intentá más tarde."},429,origin);
  }
  const {action,updatedAt,auth,data}=body||{};
  if(typeof updatedAt!=="string"||!Number.isFinite(Date.parse(updatedAt))||Math.abs(Date.now()-Date.parse(updatedAt))>60000||!safeEqual(auth,await signUpdate(owner.auth_key,0,updatedAt,"ask:"+slug,JSON.stringify({action,data})))) return json({error:"No autorizado"},403,origin);
  if(action==="inbox"){
    const rows=await db.prepare("SELECT id,question,answer,status,created_at,answered_at FROM ask_questions WHERE slug=? ORDER BY created_at DESC LIMIT 200").bind(slug).all();
    return json({accepting:settings?.accepting===1,questions:rows.results},200,origin);
  }
  if(action==="settings"&&typeof data?.accepting==="boolean"){
    await db.prepare("INSERT INTO ask_settings(slug,accepting) VALUES (?,?) ON CONFLICT(slug) DO UPDATE SET accepting=excluded.accepting").bind(slug,data.accepting?1:0).run();
    return json({ok:true},200,origin);
  }
  if(action==="moderate"&&typeof data?.id==="string"&&["answered","archived"].includes(data.status)){
    const answer=typeof data.answer==="string"?data.answer.trim():"";
    if(data.status==="answered"&&(!answer||answer.length>4000))return json({error:"Respuesta inválida"},400,origin);
    const row=await db.prepare("UPDATE ask_questions SET status=?,answer=?,answered_at=? WHERE slug=? AND id=? RETURNING id").bind(data.status,data.status==="answered"?answer:null,data.status==="answered"?new Date().toISOString():null,slug,data.id).first();
    return json(row?{ok:true}:{error:"Pregunta inexistente"},row?200:404,origin);
  }
  return json({error:"Acción inválida"},400,origin);
}


const MEDIA_ID = /^feed\/[a-f0-9]{32}\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const IMAGE_TYPES = {jpg:"image/jpeg",png:"image/png",gif:"image/gif",webp:"image/webp"};
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MEDIA_WINDOW_MS = 60000;

async function cloudinarySignature(params, secret) {
  const message = new URLSearchParams(params);
  message.sort();
  const raw = [...message].map(([key,value]) => key+"="+value).join("&");
  return bytesToHex(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(raw+secret))));
}

async function serveImage(env, mediaId, format, origin) {
  const params = {
    public_id:mediaId, format, type:"authenticated",
    timestamp:String(Math.floor(Date.now()/1000)),
    expires_at:String(Math.floor(Date.now()/1000)+60)
  };
  const signature = await cloudinarySignature(params,env.CLOUDINARY_API_SECRET);
  const query = new URLSearchParams({...params,api_key:env.CLOUDINARY_API_KEY,signature});
  const response = await fetch("https://api.cloudinary.com/v1_1/"+env.CLOUDINARY_CLOUD_NAME+"/image/download?"+query,{redirect:"manual"});
  const contentType = response.headers.get("Content-Type")?.split(";")[0];
  if(!response.ok || contentType!==IMAGE_TYPES[format]) {
    await response.body?.cancel();
    return json({error:"Imagen no disponible"},502,origin);
  }
  return new Response(response.body,{headers:{
    ...cors(origin),"Content-Type":contentType,"Cache-Control":"no-store",
    "X-Content-Type-Options":"nosniff"
  }});
}

async function handlePublicMedia(env, url, origin) {
  const slug = url.searchParams.get("slug") || "";
  const postId = url.searchParams.get("post") || "";
  if(!/^[a-z0-9-]{3,48}$/.test(slug) || !postId || postId.length>128) {
    return json({error:"Solicitud inválida"},400,origin);
  }
  const row = await env.AWC_DB.prepare("SELECT workspace_id,payload FROM awc_publications WHERE slug=?").bind(slug).first();
  const post = row && JSON.parse(row.payload).feedPosts?.find(p=>p.id===postId && p.visibility!=="private" && p.draft!==true);
  const mediaId = url.searchParams.get("media");
  const extraImages = Array.isArray(post?.cloudGallery) && post.cloudGallery.length <= 3 ? post.cloudGallery : [];
  const media = post?.media?.kind === "cloudinary" &&
    [post.media, ...extraImages].find(image => image?.kind==="cloudinary" && image.mediaId===mediaId);
  if(!media || !validMediaReference(media,row.workspace_id)) return json({error:"Imagen no disponible"},404,origin);
  return serveImage(env,media.mediaId,media.format,origin);
}

function validMediaReference(media, workspace) {
  return typeof media?.mediaId==="string" && MEDIA_ID.test(media.mediaId) &&
    media.mediaId.startsWith("feed/"+workspace+"/") && Object.hasOwn(IMAGE_TYPES,media.format);
}

async function readMediaRequest(request, origin) {
  const reader = request.body?.getReader();
  if(!reader) return json({error:"Solicitud inválida"},400,origin);
  const decoder = new TextDecoder();
  let raw = "", size = 0;
  while(true) {
    const {done,value} = await reader.read();
    if(done) break;
    size += value.byteLength;
    if(size>7000000) {
      await reader.cancel();
      return json({error:"Solicitud demasiado grande"},413,origin);
    }
    raw += decoder.decode(value,{stream:true});
  }
  try { return JSON.parse(raw+decoder.decode()); }
  catch { return json({error:"JSON inválido"},400,origin); }
}

function detectImageFormat(bytes) {
  const ascii = (start,end) => String.fromCharCode(...bytes.slice(start,end));
  if(bytes[0]===255 && bytes[1]===216 && bytes[2]===255) return "jpg";
  if(bytes[0]===137 && ascii(1,8)==="PNG\r\n\x1a\n") return "png";
  if(["GIF87a","GIF89a"].includes(ascii(0,6))) return "gif";
  if(ascii(0,4)==="RIFF" && ascii(8,12)==="WEBP") return "webp";
  return null;
}

async function uploadImage(env, id, nonce, data, origin) {
  if(typeof data!=="string" || data.length>Math.ceil(MAX_IMAGE_BYTES/3)*4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) {
    return json({error:"Imagen inválida"},400,origin);
  }
  let decoded;
  try { decoded = atob(data); }
  catch { return json({error:"Imagen inválida"},400,origin); }
  if(decoded.length>MAX_IMAGE_BYTES) return json({error:"Imagen demasiado grande"},413,origin);
  const bytes = Uint8Array.from(decoded,c=>c.charCodeAt(0));
  const format = detectImageFormat(bytes);
  if(!format) return json({error:"Formato no admitido"},400,origin);

  const now = Date.now();
  const cutoff = now-86400000;
  await env.AWC_DB.prepare("DELETE FROM feed_media_uploads WHERE attempted_at<=?").bind(cutoff).run();
  const reservation = await env.AWC_DB.prepare(
    "INSERT INTO feed_media_uploads(workspace_id,nonce,attempted_at) SELECT ?,?,? WHERE (SELECT COUNT(*) FROM feed_media_uploads WHERE workspace_id=? AND attempted_at>?)<20 AND (SELECT COUNT(*) FROM feed_media_uploads WHERE attempted_at>?)<40 ON CONFLICT(workspace_id,nonce) DO NOTHING RETURNING nonce"
  ).bind(id,nonce,now,id,cutoff,cutoff).first();
  if(!reservation) return json({error:"La solicitud ya fue usada o se alcanzó el límite de subidas cada 24 horas."},429,origin);

  const publicId = "feed/"+id+"/"+crypto.randomUUID();
  const params = {
    allowed_formats:"jpg,png,gif,webp",overwrite:"false",public_id:publicId,
    timestamp:String(Math.floor(now/1000)),type:"authenticated"
  };
  const signature = await cloudinarySignature(params,env.CLOUDINARY_API_SECRET);
  const form = new FormData();
  form.append("file",new Blob([bytes],{type:IMAGE_TYPES[format]}),"image."+format);
  for(const [name,value] of Object.entries({...params,api_key:env.CLOUDINARY_API_KEY,signature})) form.append(name,value);
  const uploaded = await fetch("https://api.cloudinary.com/v1_1/"+env.CLOUDINARY_CLOUD_NAME+"/image/upload",{method:"POST",body:form,redirect:"manual"});
  if(!uploaded.ok) {
    await uploaded.body?.cancel();
    return json({error:"No se pudo subir la imagen"},502,origin);
  }
  const asset = await uploaded.json();
  if(asset.type!=="authenticated" || asset.resource_type!=="image" || asset.public_id!==publicId ||
     asset.format!==format) return json({error:"Respuesta multimedia inválida"},502,origin);
  return json({kind:"cloudinary",mediaId:publicId,format},201,origin);
}

async function handleMedia(request, env, url, origin) {
  if(!env.AWC_DB || !/^[a-zA-Z0-9_-]+$/.test(env.CLOUDINARY_CLOUD_NAME||"") ||
     !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) return json({error:"Multimedia no configurada"},503,origin);
  if(request.method==="GET") return handlePublicMedia(env,url,origin);
  if(request.method!=="POST" || !isAllowedOrigin(origin)) return json({error:"No autorizado"},403,origin);
  const id = url.searchParams.get("id") || "";
  if(!/^[a-f0-9]{32}$/.test(id)) return json({error:"No autorizado"},403,origin);

  const body = await readMediaRequest(request,origin);
  if(body instanceof Response) return body;
  const {action,updatedAt,auth,data,nonce} = body || {};
  if(!["check","upload","read"].includes(action) || typeof updatedAt!=="string" ||
     !Number.isFinite(Date.parse(updatedAt)) || Math.abs(Date.now()-Date.parse(updatedAt))>MEDIA_WINDOW_MS) {
    return json({error:"No autorizado"},403,origin);
  }
  const owner = await env.AWC_DB.prepare("SELECT auth_key FROM awc_workspaces WHERE id=?").bind(id).first();
  const signed = action==="check"?{action}:action==="upload"?{action,data,nonce}:{action,data};
  if(!owner || !safeEqual(auth,await signUpdate(owner.auth_key,0,updatedAt,"media:"+id,JSON.stringify(signed)))) {
    return json({error:"No autorizado"},403,origin);
  }
  if(action==="read") {
    if(!validMediaReference(data,id)) return json({error:"Imagen no disponible"},404,origin);
    return serveImage(env,data.mediaId,data.format,origin);
  }
  if(action==="upload") {
    if(typeof nonce!=="string" || !/^[a-f0-9]{32}$/.test(nonce)) return json({error:"Solicitud inválida"},400,origin);
    return uploadImage(env,id,nonce,data,origin);
  }
  const response = await fetch("https://api.cloudinary.com/v1_1/"+env.CLOUDINARY_CLOUD_NAME+"/ping",{
    headers:{Authorization:"Basic "+btoa(env.CLOUDINARY_API_KEY+":"+env.CLOUDINARY_API_SECRET)},redirect:"manual"
  });
  await response.body?.cancel();
  return json(response.ok?{ok:true}:{error:"Cloudinary no disponible"},response.ok?200:502,origin);
}

async function handleLikes(request,env,url,origin){
 if(!env.AWC_DB)return json({error:"Servicio no disponible"},503,origin);
 const slug=url.searchParams.get("slug")||"",post=url.searchParams.get("post")||"",visitor=url.searchParams.get("visitor")||"";
 if(!/^[a-z0-9-]{3,48}$/.test(slug)||!post||post.length>128||!/^[a-f0-9-]{36}$/.test(visitor))return json({error:"Solicitud inválida"},400,origin);
 const db=env.AWC_DB;
 const row=await db.prepare("SELECT payload FROM awc_publications WHERE slug=?").bind(slug).first();
 if(!row||!JSON.parse(row.payload).feedPosts?.some(p=>p.id===post&&p.visibility!=="private"))return json({error:"Publicación no disponible"},404,origin);
 if(request.method==="POST"){
  if(!isAllowedOrigin(origin))return json({error:"No autorizado"},403,origin);
  const raw=await request.text();if(raw.length>128)return json({error:"Solicitud inválida"},400,origin);
  let body;try{body=JSON.parse(raw)}catch{return json({error:"Solicitud inválida"},400,origin)}
  if(typeof body?.liked!=="boolean")return json({error:"Solicitud inválida"},400,origin);
  if(body.liked)await db.prepare("INSERT INTO feed_likes(slug,post_id,visitor) VALUES(?,?,?) ON CONFLICT DO NOTHING").bind(slug,post,visitor).run();
  else await db.prepare("DELETE FROM feed_likes WHERE slug=? AND post_id=? AND visitor=?").bind(slug,post,visitor).run();
 }else if(request.method!=="GET")return json({error:"Método inválido"},405,origin);
 const result=await db.prepare("SELECT COUNT(*) AS count,COALESCE(MAX(CASE WHEN visitor=? THEN 1 ELSE 0 END),0) AS liked FROM feed_likes WHERE slug=? AND post_id=?").bind(visitor,slug,post).first();
 return json({count:result.count,liked:result.liked===1},200,origin);
}

async function handleComments(request,env,url,origin){
 const db=env.AWC_DB,slug=url.searchParams.get("slug")||"",post=url.searchParams.get("post")||"";
 if(!db)return json({error:"No disponible"},503,origin);
 if(!/^[a-z0-9-]{3,48}$/.test(slug)||post.length>128)return json({error:"Solicitud inválida"},400,origin);
 const owner=await db.prepare("SELECT p.payload,w.auth_key FROM awc_publications p JOIN awc_workspaces w ON w.id=p.workspace_id WHERE p.slug=?").bind(slug).first();
 if(!owner)return json({error:"No disponible"},404,origin);
 const posts=(JSON.parse(owner.payload).feedPosts||[]).filter(p=>p.visibility!=="private");
 const exists=id=>posts.some(p=>p.id===id);
 const accepting=async id=>(await db.prepare("SELECT accepting FROM feed_comment_settings WHERE slug=? AND post_id=?").bind(slug,id).first())?.accepting===1;
 if(request.method==="GET"){
  if(!exists(post))return json({error:"No disponible"},404,origin);
  const rows=await db.prepare("SELECT id,name,body,created_at FROM feed_comments WHERE slug=? AND post_id=? AND status='approved' ORDER BY created_at DESC LIMIT 100").bind(slug,post).all();
  const count=await db.prepare("SELECT COUNT(*) AS count FROM feed_comments WHERE slug=? AND post_id=? AND status='approved'").bind(slug,post).first();
  return json({accepting:await accepting(post),comments:rows.results,count:count.count},200,origin);
 }
 if(request.method!=="POST"||!isAllowedOrigin(origin))return json({error:"No autorizado"},403,origin);
 const raw=await request.text();if(raw.length>8000)return json({error:"Solicitud demasiado grande"},413,origin);
 let b;try{b=JSON.parse(raw)}catch{return json({error:"JSON inválido"},400,origin)}
 if(b?.action==="submit"){
  if(!exists(post)||!await accepting(post))return json({error:"Comentarios cerrados"},403,origin);
  const name=typeof b.name==="string"?b.name.trim():"",body=typeof b.body==="string"?b.body.trim():"";
  if(name.length>60||!body||body.length>1000||b.website)return json({error:"Comentario inválido"},400,origin);
  const now=new Date().toISOString(),cutoff=new Date(Date.now()-60000).toISOString();
  const row=await db.prepare("INSERT INTO feed_comments(id,slug,post_id,name,body,created_at) SELECT ?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM feed_comments WHERE slug=? AND created_at>?)<10 RETURNING id").bind(crypto.randomUUID(),slug,post,name,body,now,slug,cutoff).first();
  return json(row?{ok:true}:{error:"Intentá más tarde"},row?201:429,origin);
 }
 const {action,data,updatedAt,auth}=b||{};
 if(typeof updatedAt!=="string"||!Number.isFinite(Date.parse(updatedAt))||Math.abs(Date.now()-Date.parse(updatedAt))>60000||!safeEqual(auth,await signUpdate(owner.auth_key,0,updatedAt,"comments:"+slug,JSON.stringify({action,data}))))return json({error:"No autorizado"},403,origin);
 if(action==="inbox"){
  const rows=await db.prepare("SELECT * FROM feed_comments WHERE slug=? ORDER BY created_at DESC LIMIT 200").bind(slug).all();
  const settings=await db.prepare("SELECT post_id,accepting FROM feed_comment_settings WHERE slug=?").bind(slug).all();
  return json({comments:rows.results,posts:posts.map(p=>({id:p.id,text:p.text})),settings:settings.results},200,origin);
 }
 if(action==="settings"&&exists(data?.post)&&typeof data.accepting==="boolean"){
  await db.prepare("INSERT INTO feed_comment_settings(slug,post_id,accepting) VALUES(?,?,?) ON CONFLICT(slug,post_id) DO UPDATE SET accepting=excluded.accepting").bind(slug,data.post,data.accepting?1:0).run();return json({ok:true},200,origin);
 }
 if(action==="moderate"&&typeof data?.id==="string"&&["approved","archived"].includes(data.status)){
  const row=await db.prepare("UPDATE feed_comments SET status=? WHERE slug=? AND id=? RETURNING id").bind(data.status,slug,data.id).first();return json(row?{ok:true}:{error:"No disponible"},row?200:404,origin);
 }
 return json({error:"Acción inválida"},400,origin);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors(origin) });
    }

    if (url.pathname === "/api/media") {
      try { return await handleMedia(request, env, url, origin); } catch { return json({error:"Multimedia no disponible"},500,origin); }
    }
    if (url.pathname === "/api/ask") {
      try { return await handleAsk(request, env, url, origin); } catch { return json({error:"Ask Peco no disponible"},500,origin); }
    }
    if (url.pathname === "/api/comments") { try { return await handleComments(request,env,url,origin); } catch { return json({error:"Comentarios no disponibles"},503,origin); } }
    if (url.pathname === "/api/likes") {
      try { return await handleLikes(request,env,url,origin); } catch { return json({error:"Reacciones no disponibles"},503,origin); }
    }
    if (url.pathname === "/api/publication") {
      try { return await handlePublication(request, env, url, origin); }
      catch { return json({ error: "No se pudo acceder a la publicación." }, 500, origin); }
    }
    if (url.pathname !== "/api/workspace") {
      return json({ error: "Ruta no encontrada." }, 404, origin);
    }

    try {
      return await handleWorkspace(request, env, url, origin);
    } catch {
      return json({ error: "No se pudo acceder al espacio cifrado." }, 500, origin);
    }
  }
};
