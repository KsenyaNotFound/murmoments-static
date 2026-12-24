export const mentionScript=String.raw`
function mentionText(node,text,mentions){
 if(!mentions?.length){node.textContent=text||'';return}
 const known=new Map(mentions.map(m=>[m.tag.toLowerCase(),m.userId]));const value=text||'';let offset=0;const pattern=/(^|[^a-z0-9_@])@([a-z][a-z0-9_]{2,23})(?![a-z0-9_])/gi;
 for(const match of value.matchAll(pattern)){const id=known.get(match[2].toLowerCase());if(!id)continue;const start=match.index+match[1].length;if(start>offset){const span=document.createElement('span');span.textContent=value.slice(offset,start);node.append(span)}const a=document.createElement('a');a.className='mention';a.textContent='@'+match[2];a.href='/people/'+id;a.onclick=e=>e.stopPropagation();node.append(a);offset=start+match[2].length+1}
 if(offset<value.length){const span=document.createElement('span');span.textContent=value.slice(offset);node.append(span)}
}
`;
