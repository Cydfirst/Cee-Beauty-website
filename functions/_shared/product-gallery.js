export const MAX_GALLERY_PHOTOS=4;
export const uploadedPhoto=u=>typeof u==='string'&&/^\/api\/media\?key=products%2F[a-zA-Z0-9-]+\.(jpg|png|webp)$/.test(u);
export const safeGalleryPhoto=u=>typeof u==='string'&&u.length<=1000&&(uploadedPhoto(u)||/^https:\/\/[^\s<>"\\]+$/i.test(u)||/^\/?[a-zA-Z0-9][a-zA-Z0-9_./-]*\.(?:jpe?g|png|webp)$/i.test(u)&&!u.includes('..'));
export function originalGallery(id,products){
 if(id==='custom-105')return ['vietnamese-sdd-bone-straight-1.jpg','vietnamese-sdd-bone-straight-2.jpg'];
 const rows=products.filter(p=>p.id.split('~')[0]===id&&p.status!=='hidden').sort((a,b)=>Number(a.id.split('~')[1]||0)-Number(b.id.split('~')[1]||0));
 return [...new Set(rows.map(p=>p.image_url).filter(safeGalleryPhoto))].slice(0,MAX_GALLERY_PHOTOS);
}
export function parseGallery(raw){try{const a=JSON.parse(raw);return Array.isArray(a)?a.filter(safeGalleryPhoto).slice(0,MAX_GALLERY_PHOTOS):[];}catch{return [];}}
