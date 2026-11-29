export function imagePreviewUrl(file){
  if(!/^image\/(png|jpe?g|gif|webp|avif|bmp|heic|heif)$/i.test(file.mime||''))return null;
  if(typeof file.url!=='string')return null;
  if(/^data:image\/(png|jpe?g|gif|webp|avif|bmp|heic|heif);base64,/i.test(file.url))return file.url;
  try{const url=new URL(file.url,document.baseURI);if(url.origin===location.origin&&/^https?:$/.test(url.protocol))return url.href;}catch{}
  return null;
}
function readFileData(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Impossibile leggere il file.'));reader.readAsDataURL(file);});}
const MAX_DIMENSION=1600;
const MAX_RESULT=2*1024*1024;
async function encode(canvas,quality){return new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));}
export async function attachmentData(file){
  const mime=file.type||'application/octet-stream';
  // JPEG/HEIC photos are normalized, rotated and bounded: a phone photo must
  // not become a multi-megabyte base64 payload in every request.
  if(!/^image\/(jpeg|jpg|heic|heif)$/i.test(mime)){
    if(file.size>5*1024*1024)throw Error('L’immagine supera 5 MB. Scegline una più piccola.');
    return {mime,url:await readFileData(file),filename:file.name};
  }
  let image,canvas;
  try{
    if(typeof createImageBitmap==='function'){
      try{image=await createImageBitmap(file,{imageOrientation:'from-image'});}catch{}
    }
    if(!image){
      const data=await readFileData(file);
      image=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error('Foto non decodificabile'));img.src=data;});
    }
    const width=image.naturalWidth||image.width,height=image.naturalHeight||image.height;
    const scale=Math.min(1,MAX_DIMENSION/Math.max(width,height));
    canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
    const context=canvas.getContext('2d');if(!context)throw Error('Canvas non disponibile');
    context.drawImage(image,0,0,canvas.width,canvas.height);
    let blob=await encode(canvas,0.85);
    if(blob&&blob.size>MAX_RESULT){
      canvas.width=Math.max(1,Math.round(canvas.width*.8));canvas.height=Math.max(1,Math.round(canvas.height*.8));
      const smaller=canvas.getContext('2d');smaller?.drawImage(image,0,0,canvas.width,canvas.height);
      blob=await encode(canvas,0.75);
    }
    if(!blob)throw Error('Impossibile convertire la foto');
    if(blob.size>5*1024*1024)throw Error('La foto normalizzata supera 5 MB. Esporta una copia più piccola.');
    return {mime:blob.type,url:await readFileData(blob),filename:file.name.replace(/\.[^.]+$/,'')+'.jpg'};
  }catch(error){throw Error('Impossibile preparare '+file.name+': '+error.message);}
  finally{image?.close?.();if(canvas){canvas.width=0;canvas.height=0;}}
}
