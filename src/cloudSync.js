export function bytesToHex(bytes) {
  return Array.from(bytes,byte=>byte.toString(16).padStart(2,"0")).join("");
}
function hexToBytes(hex) {
  const matches=hex.match(/.{2}/g)??[];
  return Uint8Array.from(matches,part=>Number.parseInt(part,16));
}
function bytesToBase64(bytes) {
  let binary="";
  for(let i=0;i<bytes.length;i++)binary+=String.fromCharCode(bytes[i]);
  return btoa(binary);
}
function base64ToBytes(value) {
  const binary=atob(value);
  return Uint8Array.from(binary,char=>char.charCodeAt(0));
}
export function createSyncCode() {
  const id=crypto.getRandomValues(new Uint8Array(16));
  const secret=crypto.getRandomValues(new Uint8Array(32));
  return bytesToHex(id)+"."+bytesToHex(secret);
}
export function parseSyncCode(value) {
  const [id,secret,...rest]=value.trim().split(".");
  if(rest.length||!id||!secret||!/^[a-f0-9]{32}$/i.test(id)||!/^[a-f0-9]{64}$/i.test(secret))return null;
  return {id:id.toLowerCase(),secret:secret.toLowerCase()};
}
export async function encryptWorkspace(payload,secret) {
  const key=await crypto.subtle.importKey("raw",hexToBytes(secret),{name:"AES-GCM"},false,["encrypt"]);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const data=new TextEncoder().encode(JSON.stringify(payload));
  const encrypted=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,data);
  return {iv:bytesToBase64(iv),ciphertext:bytesToBase64(new Uint8Array(encrypted)),updatedAt:new Date().toISOString()};
}
export async function decryptWorkspace(record,secret) {
  const key=await crypto.subtle.importKey("raw",hexToBytes(secret),{name:"AES-GCM"},false,["decrypt"]);
  const decrypted=await crypto.subtle.decrypt({name:"AES-GCM",iv:base64ToBytes(record.iv)},key,base64ToBytes(record.ciphertext));
  return JSON.parse(new TextDecoder().decode(decrypted));
}
export async function hashWorkspaceSnapshot(snapshot) {
  const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(snapshot));
  return bytesToHex(new Uint8Array(digest));
}
export async function deriveWorkspaceAuthKey(secret) {
  const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("awc2027-auth:"+secret));
  return bytesToHex(new Uint8Array(digest));
}
export async function signWorkspaceUpdate(authKey,baseVersion,record) {
  const key=await crypto.subtle.importKey("raw",hexToBytes(authKey),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const message=new TextEncoder().encode([baseVersion,record.updatedAt,record.iv,record.ciphertext].join("\n"));
  const signature=await crypto.subtle.sign("HMAC",key,message);
  return bytesToHex(new Uint8Array(signature));
}
