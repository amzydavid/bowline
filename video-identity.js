// Identify local contents without transmitting them. Cache once per selected File.
const identities=new WeakMap();
export function identifyVideo(file){
  if(!file)return Promise.reject(new Error('Choose a video file first.'));
  if(!identities.has(file))identities.set(file,(async()=>{
    const bytes=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
    const hash=Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
    return {id:`sha256:${hash}`,filename:file.name,sizeBytes:file.size};
  })().catch(error=>{identities.delete(file);throw error;}));
  return identities.get(file);
}
