import {deriveWorkspaceAuthKey,parseSyncCode,signWorkspaceUpdate} from "./cloudSync.js";

export type CloudImage = {
  kind:"cloudinary";
  mediaId:string;
  format:"jpg"|"png"|"gif"|"webp";
};

async function mediaRequest(api:string,syncCode:string,payload:object,signal?:AbortSignal) {
  const workspace = parseSyncCode(syncCode);
  if(!workspace) throw Error("Conectá tu espacio sincronizado para usar imágenes.");
  const key = await deriveWorkspaceAuthKey(workspace.secret);
  const updatedAt = new Date().toISOString();
  const auth = await signWorkspaceUpdate(key,0,{
    updatedAt,iv:"media:"+workspace.id,ciphertext:JSON.stringify(payload)
  });
  const response = await fetch(api+"/api/media?id="+workspace.id,{
    method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({...payload,updatedAt,auth}),signal
  });
  if(!response.ok) {
    const details = await response.json().catch(()=>null);
    throw Error(details?.error || "Imagen no disponible.");
  }
  return response;
}

export async function uploadFeedImage(api:string,syncCode:string,file:File,signal:AbortSignal):Promise<CloudImage> {
  if(file.size>5*1024*1024) throw Error("La imagen supera los 5 MiB.");
  const data = await new Promise<string>((resolve,reject)=>{
    const reader = new FileReader();
    reader.onload = ()=>resolve(String(reader.result).split(",")[1]);
    reader.onerror = ()=>reject(Error("No se pudo leer el archivo."));
    reader.readAsDataURL(file);
  });
  const nonce = crypto.randomUUID().replaceAll("-","");
  const response = await mediaRequest(api,syncCode,{action:"upload",data,nonce},signal);
  return response.json();
}

export async function readFeedImage(api:string,syncCode:string,image:CloudImage,signal:AbortSignal) {
  const response = await mediaRequest(api,syncCode,{action:"read",data:image},signal);
  return response.blob();
}
