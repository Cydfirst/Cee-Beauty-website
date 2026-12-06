/* Shared rules for hair variant images. No catalogue prices are changed. */
(function(root){
 const norm=s=>String(s||'').trim().toLowerCase().replace(/\s+/g,' ');
 const group=id=>String(id).split('~')[0];
 const fields=[['Length inches','Length in inches'],['Texture','Texture / style'],['Colour','Colours (comma separated)'],['Hair type','Hair type / quality'],['Lace type','Lace type'],['Closure frontal','Closure / frontal'],['Weight grams','Weight in grams'],['Density','Density'],['Cap construction','Cap construction'],['Cap size','Cap size'],['Bundles','Bundles / quantity'],['Product type','Product type'],['Other hair details','Other hair details']];
 function detail(p,key){const k=norm(key);for(const piece of String(p.description||'').split('·')){const i=piece.indexOf(':');if(i<0)continue;const name=norm(piece.slice(0,i));if(name===k||(k==='colour'&&name==='color'))return piece.slice(i+1).trim();}return '';}
 const colours=p=>[...new Set(detail(p,'Colour').split(',').map(s=>s.trim()).filter(Boolean))];
 const colourFor=(p,c)=>colours(p).find(v=>norm(v)===norm(c))||'';
 const key=(id,c)=>JSON.stringify([id,norm(c)]);
 function parse(raw){try{const obj=JSON.parse(raw||'{}');return obj&&typeof obj==='object'&&!Array.isArray(obj)?obj:{};}catch{return {};}}
 function selected(map,p,c){if(!map)return null;const col=colourFor(p,c)||(!colours(p).length?'':colours(p)[0]);for(const k of [key(p.id,col),key('*',col)])if(Object.prototype.hasOwnProperty.call(map,k)&&Array.isArray(map[k]))return map[k];return null;}
 function description(p,values){const known=new Set(fields.map(([k])=>norm(k)));known.add('color');const rest=String(p.description||'').split('·').map(x=>x.trim()).filter(x=>x&&!known.has(norm(x.split(':')[0])));return [...fields.map(([k])=>values[k]?.trim()?k+': '+values[k].trim():'' ).filter(Boolean),...rest].join(' · ');}
 function kind(p,category=''){const t=detail(p,'Product type');if(/^(Bundles|Wigs|Closures & frontals)$/i.test(t))return ['Bundles','Wigs','Closures & frontals'].find(x=>norm(x)===norm(t));const n=(p.name||'').split(' — ')[0].toLowerCase();return /frontal|closure/.test(n)?'Closures & frontals':/wig/i.test(category)||/\bwig\b/.test(n)?'Wigs':'Bundles';}
 root.CeeHairVariants={norm,group,fields,detail,colours,colourFor,key,parse,selected,description,kind};
})(globalThis);

export const hair = globalThis.CeeHairVariants;
