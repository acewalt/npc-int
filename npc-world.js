"use strict";
(function(root){
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const GAIT=Object.freeze({walk:.82,run:1.65});
 const approach=(v,target,maxDelta)=>v+clamp(target-v,-maxDelta,maxDelta);
 const angleDelta=(target,current)=>Math.atan2(Math.sin(target-current),Math.cos(target-current));
 const kinds=["walk","run","jump","dance","rest","observe","interact"];
 const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
 const places=[{id:"centro",label:"centro",x:0,z:0},{id:"jardin",label:"jardín",x:-2.3,z:-1.8},{id:"observatorio",label:"observatorio",x:2.4,z:-1.4},{id:"descanso",label:"zona de descanso",x:-1.9,z:2.2},{id:"ventana",label:"mirador",x:2.2,z:2.1}];
 const BOUNDS=17.5,DAY_SECONDS=1200,NEED_RATE=360/DAY_SECONDS;
 places.push({id:"biblioteca",label:"biblioteca",x:-6,z:-5.4},{id:"fuente",label:"fuente",x:0,z:-6.5},{id:"taller",label:"taller",x:6,z:-5.4},{id:"huerto",label:"huerto",x:-6,z:5.4},{id:"plaza",label:"plaza musical",x:0,z:6.5},{id:"laboratorio",label:"laboratorio",x:6,z:5.4});
 places.push({id:"cuarto",label:"mi cuarto",x:6.7,z:0},{id:"escritorio",label:"escritorio del cuarto",x:7.6,z:-1.1},{id:"cama",label:"cama del cuarto",x:7.5,z:1.1});
 const farmPlaces=[{id:"parcela1",label:"parcela de zanahorias",x:-10.5,z:7},{id:"parcela2",label:"parcela de patatas",x:-10.5,z:10},{id:"parcela3",label:"parcela de tomates",x:-6.5,z:10.5},{id:"cocina",label:"cocina comunitaria",x:0,z:10.5},{id:"comedor",label:"comedor",x:4,z:10.5},{id:"terraza",label:"terraza de descanso",x:10.5,z:7},{id:"dormitorio",label:"dormitorio comunitario",x:11,z:-4.5},{id:"almacen",label:"almacén de semillas",x:-10.5,z:-7}];
 farmPlaces.push({id:"bano",label:"baño comunitario",x:-10.5,z:-10.8},{id:"lavanderia",label:"lavandería",x:-6.8,z:-10.8});
 places.push(...farmPlaces);
 const socialPlaces=[{id:"lumaHome",label:"cuarto de Luma",x:-10.8,z:-1.2},{id:"teoHome",label:"cuarto de Teo",x:10.8,z:-9.6},{id:"club",label:"club de ocio",x:-3,z:10.5},{id:"community",label:"sala comunitaria",x:10.5,z:3.5}];
 places.push(...socialPlaces);
 const communityProjects=[
 {id:"table",name:"Mesa comunitaria",steps:[{actor:"teo",site:"taller",verb:"Fabricar estructura"},{actor:"nia",site:"taller",verb:"Preparar tablero"},{actor:"luma",site:"community",verb:"Montar mesa"}],cost:2},
 {id:"library",name:"Biblioteca compartida",steps:[{actor:"luma",site:"biblioteca",verb:"Catalogar libros"},{actor:"teo",site:"taller",verb:"Construir estante"},{actor:"nia",site:"community",verb:"Instalar biblioteca"}],cost:1},
 {id:"garden",name:"Jardín comunitario",steps:[{actor:"nia",site:"huerto",verb:"Diseñar jardín"},{actor:"luma",site:"parcela1",verb:"Seleccionar plantas"},{actor:"teo",site:"taller",verb:"Fabricar jardineras"},{actor:"teo",site:"community",verb:"Instalar jardineras"}],cost:1}
 ];
 const farmObjects=[
 ...["zanahorias","patatas","tomates"].map((name,i)=>({id:"crop"+(i+1),place:"parcela"+(i+1),name:"parcela de "+name,type:"farm",duration:4,need:"purpose",gain:.12,farm:true})),
 {id:"kitchen",place:"cocina",name:"cocina",type:"cook",duration:5,need:"purpose",gain:.12,farm:true},
 {id:"meal",place:"comedor",name:"comida",type:"eat",duration:5,need:"hunger",gain:.72,farm:true},
 {id:"seat",place:"terraza",name:"asiento de la terraza",type:"sit",duration:12,need:"energy",gain:.25,farm:true},
 {id:"bunk",place:"dormitorio",name:"cama comunitaria",type:"sleep",duration:22,need:"energy",gain:.8,farm:true},
 {id:"seeds",place:"almacen",name:"almacén de semillas",type:"seeds",duration:4,need:"purpose",gain:.1,farm:true},
 {id:"wash",place:"bano",name:"lavamanos",type:"hygiene",duration:6,need:"hygiene",gain:.70,farm:true},
 {id:"laundry",place:"lavanderia",name:"lavadora",type:"laundry",duration:12,need:"laundry",gain:.85,farm:true},
 {id:"tv",place:"club",name:"televisor",type:"watch",duration:14,need:"boredom",gain:.65,farm:true}
 ];
 const projects=[
 {id:"lamp",name:"Construir una lámpara para mi cuarto",stages:[{object:"book",label:"Estudiar el diseño"},{object:"workbench",label:"Fabricar una pieza"},{object:"sensor",label:"Comprobar el prototipo"},{object:"desk",label:"Instalar la lámpara",parts:1}]},
 {id:"garden",name:"Cultivar y documentar una planta",stages:[{object:"book",label:"Estudiar el cultivo"},{object:"plant",label:"Cuidar la planta"},{object:"plant",label:"Observar su crecimiento",wait:60},{object:"desk",label:"Escribir el informe",notes:1}]},
 {id:"atlas",name:"Crear un atlas de mi hábitat",stages:[{object:"sensor",label:"Obtener una medición"},{object:"book",label:"Contrastar los datos"},{object:"desk",label:"Archivar el atlas",notes:1}]}
 ];
 const objects=[
 {id:"book",place:"biblioteca",name:"archivo de conocimiento",type:"study",duration:5,need:"knowledge",gain:.45},
 {id:"water",place:"fuente",name:"fuente de agua",type:"drink",duration:3,need:"thirst",gain:.72},
 {id:"workbench",place:"taller",name:"mesa de trabajo",type:"build",duration:5,need:"purpose",gain:.55},
 {id:"plant",place:"huerto",name:"cultivo",type:"tend",duration:4,need:"purpose",gain:.45},
 {id:"music",place:"plaza",name:"estación musical",type:"play",duration:5,need:"boredom",gain:.72},
 {id:"sensor",place:"laboratorio",name:"sensor experimental",type:"test",duration:4,need:"knowledge",gain:.55},
 {id:"bench",place:"descanso",name:"banco de descanso",type:"rest",duration:5,need:"energy",gain:.45},
 {id:"bed",place:"cama",name:"cama",type:"sleep",duration:16,need:"energy",gain:.75},
 {id:"desk",place:"escritorio",name:"escritorio personal",type:"write",duration:7,need:"purpose",gain:.38}
 ];
 objects.push(...farmObjects);
 // Shared collision geometry: the rendered structures use these same rectangles.
 const rooms=[
 {id:"nia",x:13,z:0,w:5,d:5,door:"west",color:0xc6ad95},
 {id:"luma",x:-14,z:-1.2,w:5,d:5,door:"east",color:0xb6a6cb},
 {id:"teo",x:13,z:-8.5,w:5,d:5,door:"west",color:0xa4c7c4},
 {id:"kitchen",x:0,z:13.8,w:4.5,d:4.5,door:"north",color:0xb8c3c8},
 {id:"dining",x:5,z:13.8,w:4.5,d:4.5,door:"north",color:0xd2b997},
 {id:"club",x:-5,z:13.8,w:4.5,d:4.5,door:"north",color:0xb6a6b8},
 {id:"wash",x:-13.8,z:-12,w:4.5,d:4.5,door:"south",color:0xb2cbd3},
 {id:"laundry",x:-8.6,z:-12,w:4.5,d:4.5,door:"south",color:0xc5c9cd},
 {id:"library",x:-6,z:-6.9,w:4.4,d:3.8,door:"south",color:0xd4bda3},
 {id:"workshop",x:6,z:-6.9,w:4.4,d:3.8,door:"south",color:0xb9b8aa},
 {id:"common",x:13,z:6.5,w:5,d:4.8,door:"west",color:0xb9c9ab}
 ];
 const positions={cuarto:[12,0],escritorio:[12.55,-1.1],cama:[13,1.05],lumaHome:[-13,-1.2],teoHome:[12,-8.5],cocina:[0,13.5],comedor:[5,12.8],club:[-5,13.5],bano:[-13.3,-12],lavanderia:[-8.6,-12],community:[13,6.5],terraza:[9,9.3],dormitorio:[13,-13.8],almacen:[-13,5],parcela1:[-13,8],parcela2:[-13,11],parcela3:[-9,11],biblioteca:[-6,-6.3],taller:[6,-6.3]};
 for(const p of places)if(positions[p.id]){[p.x,p.z]=positions[p.id];}
 const obstacles=[];
 for(const room of rooms){
   const {x,z,w,d,door}=room,halfDoor=.9,t=.10;
   for(const side of ["west","east","north","south"]){
     const vertical=side==="west"||side==="east",c=vertical?x+(side==="west"?-w/2:w/2):z+(side==="north"?-d/2:d/2),span=vertical?d/2:w/2,mid=vertical?z:x;
     const spans=side===door?[[-span,-halfDoor],[halfDoor,span]]:[[-span,span]];
     for(const [lo,hi] of spans){if(hi<=lo)continue;const m=mid+(lo+hi)/2,h=(hi-lo)/2;obstacles.push(vertical?{x:c,z:m,hx:t,hz:h,wall:true,room:room.id}:{x:m,z:c,hx:h,hz:t,wall:true,room:room.id});}
   }
 }
 const furnitureBounds=[
 {x:14.5,z:1.15,hx:.55,hz:1.02},{x:14.5,z:-1.15,hx:.38,hz:.65},
 {x:-15.45,z:-.45,hx:.55,hz:1.05},{x:-15.45,z:-2.35,hx:.38,hz:.62},
 {x:14.45,z:-7.75,hx:.55,hz:1.05},{x:14.45,z:-9.65,hx:.38,hz:.62},
 {x:0,z:14.7,hx:.47,hz:.39},{x:1.45,z:14.65,hx:.4,hz:.43},
 {x:5,z:14.7,hx:.68,hz:.43},{x:-3.8,z:14.6,hx:.48,hz:.2},
 {x:-13.3,z:-13.0,hx:.43,hz:.28},{x:-8.6,z:-13.1,hx:.43,hz:.43},
 {x:-6,z:-7.02,hx:.53,hz:.19},{x:6,z:-7.02,hx:.6,hz:.35}
 ];
 obstacles.push(...furnitureBounds.map(o=>({...o,furniture:true})));
 const auxiliaryBounds=[
 {x:11.55,z:-1.65,hx:.35,hz:.325},{x:-12.55,z:-2.85,hx:.35,hz:.325},{x:11.55,z:-10.15,hx:.35,hz:.325},
 {x:-1.5,z:15,hx:.325,hz:.325},{x:3.95,z:14.7,hx:.26,hz:.24},{x:6.05,z:14.7,hx:.26,hz:.24},{x:5,z:15.55,hx:.24,hz:.26},
 {x:-5.7,z:15.35,hx:.43,hz:.85},{x:-6.4,z:14.35,hx:.31,hz:.30},{x:-7.2,z:-13.2,hx:.375,hz:.35},{x:7.5,z:-7.7,hx:.575,hz:.31},
 {x:14,z:-13.8,hx:.55,hz:1.05},{x:9,z:10.2,hx:.55,hz:.375},{x:6,z:4.5,hx:.6,hz:.36}
 ];obstacles.push(...auxiliaryBounds.map(o=>({...o,furniture:true})));
 const trees=[[-16,5],[-16,14],[16,14],[16,-15],[-3,-15],[3,-15],[-6,2],[6,2]];
 const additionalBounds=[
 {x:-1.9,z:1.35,hx:.31,hz:.325},{x:5,z:13.85,hx:.24,hz:.26},
 {x:13.7,z:-1.15,hx:.265,hz:.25},{x:-14.7,z:-2.35,hx:.265,hz:.25},{x:13.7,z:-9.65,hx:.265,hz:.25},
 {x:11.3,z:1.75,hx:.24,hz:.24},{x:-12.3,z:.55,hx:.24,hz:.24},{x:11.3,z:-6.75,hx:.24,hz:.24},
 {x:-14.9,z:-11,hx:.325,hz:.375},{x:-7.4,z:-7.2,hx:.275,hz:.26},{x:-7.45,z:-5.65,hx:.35,hz:.325},
 {x:0,z:7.4,hx:.39,hz:.275},{x:0,z:-7.3,hx:.7,hz:.7},{x:-13,z:4.1,hx:.425,hz:.325},
 {x:-6.8,z:5.4,hx:.275,hz:.275},
 {x:13.9,z:7.5,hx:.75,hz:.45},{x:12.8,z:7.5,hx:.275,hz:.25},{x:15,z:7.5,hx:.275,hz:.25},
 {x:14.7,z:5.1,hx:.55,hz:.3},{x:11.6,z:8,hx:.275,hz:.275},
 ...trees.map(([x,z])=>({x,z,hx:.23,hz:.23,tree:true}))
 ];obstacles.push(...additionalBounds.map(o=>({...o,furniture:!o.tree})));
 // Approach locations stay outside the furniture's expanded collision footprint.
 const safeApproaches={descanso:[-1.9,2.4],fuente:[0,-5.95],plaza:[0,6.25],huerto:[-5.65,5.4],community:[12.6,6.25]};
 for(const p of places)if(safeApproaches[p.id]){[p.x,p.z]=safeApproaches[p.id];}


 // Expansion lots reserve their collision footprint from the start, including old saves.
 const facilities=[
 {id:"restGarden",name:"Rincón de descanso",site:"lotRest",x:-10,z:2,hx:.65,hz:.45,approach:[-8.8,2],cost:3,asset:"armchair/armchair_08",size:[1.3,.95,.9],yaw:Math.PI/2,need:"fatigue"},
 {id:"reading",name:"Mesa de lectura exterior",site:"lotRead",x:3,z:-12,hx:.65,hz:.45,approach:[3,-10.7],cost:3,asset:"interiors/table",size:[1.3,.8,.9],yaw:0,need:"boredom"},
 {id:"storage",name:"Depósito auxiliar",site:"lotStore",x:10,z:14,hx:.55,hz:.4,approach:[10,12.7],cost:2,asset:"interiors/storage_box_2",size:[1.1,.75,.8],yaw:0,need:"materials"},
 {id:"shelter",name:"Refugio de lectura y descanso",site:"lotShelter",x:-3,z:-12.7,hx:.55,hz:.375,approach:[-3,-11.35],cost:5,asset:"armchair/armchair_03",size:[1.1,.98,.75],yaw:0,need:"shelter"}
 ];
 // Each modular lot reserves a conservative envelope shared by every blueprint.
 const modularDesigns=[
 {id:"rest",name:"Rincón verde de descanso",need:"fatigue",cost:3,parts:[{asset:"armchair/armchair_03",dx:-.43,dz:0,size:[.78,.9,.85],yaw:0},{asset:"interiors/plant_1",dx:.48,dz:0,size:[.46,.8,.46],yaw:0}]},
 {id:"study",name:"Estación exterior de estudio",need:"boredom",cost:4,parts:[{asset:"interiors/table",dx:-.36,dz:0,size:[.9,.78,.7],yaw:0},{asset:"interiors/storage_box_1",dx:.58,dz:0,size:[.38,.6,.42],yaw:0}]},
 {id:"garden",name:"Jardinera de aprendizaje",need:"purpose",cost:3,parts:[{asset:"deds_others/plants_02",dx:-.43,dz:0,size:[.7,.85,.65],yaw:0},{asset:"interiors/plant_1",dx:.44,dz:0,size:[.65,.9,.6],yaw:0}]}
 ];
 const modularLots=[
 {id:"modularWest",name:"Parcela modular oeste",site:"lotModularWest",x:-15,z:10,hx:.9,hz:.55,approach:[-15,11.5],cost:3,modular:true},
 {id:"modularEast",name:"Parcela modular este",site:"lotModularEast",x:12.5,z:12.5,hx:.9,hz:.55,approach:[12.5,14],cost:3,modular:true}
 ];
 facilities.push(...modularLots);
 for(const f of facilities){places.push({id:f.site,label:f.name,x:f.approach[0],z:f.approach[1]});obstacles.push({x:f.x,z:f.z,hx:f.hx,hz:f.hz,furniture:true,reserved:true});}
 const shelterModules=[{x:-3,z:-13.55,hx:1.5,hz:.1},{x:-4.5,z:-12,hx:.1,hz:1.55},{x:-1.5,z:-12,hx:.1,hz:1.55}];
 obstacles.push(...shelterModules.map(o=>({...o,reserved:true,construction:"shelter"})));
 const clear=(a,b,padding=.35)=>[a,b].every(p=>Math.abs(p.x)<=BOUNDS&&Math.abs(p.z)<=BOUNDS)&&!obstacles.some(o=>{
   let lo=0,hi=1;for(const [axis,half] of [["x",o.hx+padding],["z",o.hz+padding]]){
    const delta=b[axis]-a[axis],min=o[axis]-half,max=o[axis]+half;
    if(Math.abs(delta)<1e-8){if(a[axis]<min||a[axis]>max)return false;}
    else{const v=(min-a[axis])/delta,u=(max-a[axis])/delta;lo=Math.max(lo,Math.min(v,u));hi=Math.min(hi,Math.max(v,u));if(lo>hi)return false;}
   }return true;
 });
 let navigationGraph=null;
 function route(a,b){
   if(!clear(a,a)||!clear(b,b))return null;
   if(clear(a,b))return [{x:b.x,z:b.z}];
   if(!navigationGraph){
     const seen=new Set(),nodes=obstacles.flatMap(o=>[-1,1].flatMap(x=>[-1,1].map(z=>({x:o.x+x*(o.hx+.42),z:o.z+z*(o.hz+.42)})))).filter(p=>Math.abs(p.x)<=BOUNDS&&Math.abs(p.z)<=BOUNDS&&clear(p,p)).filter(p=>{const k=p.x.toFixed(4)+":"+p.z.toFixed(4);if(seen.has(k))return false;seen.add(k);return true;});
     const edges=nodes.map(()=>[]);for(let j=0;j<nodes.length;j++)for(let k=j+1;k<nodes.length;k++)if(clear(nodes[j],nodes[k])){const cost=Math.hypot(nodes[j].x-nodes[k].x,nodes[j].z-nodes[k].z);edges[j].push([k,cost]);edges[k].push([j,cost]);}
     navigationGraph={nodes,edges};
   }
   const {nodes,edges}=navigationGraph,dist=nodes.map(p=>clear(a,p)?Math.hypot(a.x-p.x,a.z-p.z):Infinity),prev=nodes.map(()=>-1),end=nodes.map(p=>clear(p,b)?Math.hypot(b.x-p.x,b.z-p.z):Infinity),done=new Set();let best=-1,bestCost=Infinity;
   for(let j=0;j<nodes.length;j++){
     let u=-1;for(let k=0;k<nodes.length;k++)if(!done.has(k)&&(u<0||dist[k]<dist[u]))u=k;
     if(u<0||!Number.isFinite(dist[u])||dist[u]>=bestCost)break;
     if(dist[u]+end[u]<bestCost){best=u;bestCost=dist[u]+end[u];}
     done.add(u);for(const [v,cost] of edges[u])if(!done.has(v)&&dist[u]+cost<dist[v]){dist[v]=dist[u]+cost;prev[v]=u;}
   }
   if(best<0)return null;const result=[{x:b.x,z:b.z}];for(let k=best;k>=0;k=prev[k])result.unshift({...nodes[k]});return result;
 }

 const labels={idle:"En reposo",walk:"Caminando",run:"Corriendo",jump:"Saltando",dance:"Bailando",rest:"Descansando",observe:"Observando",interact:"Usando un objeto",listen:"Escuchando",talk:"Conversando"};
 const aliases={water:["fuente","agua","fuente de agua"],book:["biblioteca","archivo"],workbench:["taller","mesa de trabajo"],plant:["planta","huerto","cultivo"],music:["musica","estacion musical"],sensor:["laboratorio","sensor"],bench:["banco"],bed:["cama"],desk:["escritorio"]};
 function mention(text){const s=norm(text);return objects.find(o=>[norm(o.name),...(aliases[o.id]||[])].some(a=>new RegExp("(^|\\W)"+a+"($|\\W)").test(s)))||null;}
 function intent(text,reference){
  const s=norm(text).replace(/^[¿¡]+/,"").replace(/[.!?]+$/,"").trim().replace(/^nia(?:-01)?[,:]?\s+/,"");
  if(/^(?:que (?:te gustaria hacer(?: hoy| ahora)?|quisieras hacer(?: hoy| ahora)?|estas haciendo|haces|quieres hacer(?: hoy)?|vas a hacer)|donde estas|cual es tu (?:meta|objetivo)|que (?:hay a tu alrededor))$/.test(s))return {query:true};
  if(/^(?:que (?:objetos|lugares) (?:hay|conoces)|que has aprendido|como te sientes|que necesitas)$/.test(s))return {query:true,detail:true,topic:/objetos|lugares/.test(s)?"map":/aprendido/.test(s)?"learning":"needs"};
  if(/^(?:cual es tu proposito|que quieres lograr|que proyectos tienes|que estas construyendo|que sueñas|cuales son tus metas)$/.test(s))return {query:true,topic:"purpose"};
  if(/^(?:que recuerdas de mi|recuerdas lo que te dije|que recuerdas)$/.test(s)||/^recuerdas (?:algo |lo que te dije )?sobre /.test(s))return {query:true,topic:"memory"};
  if(/^(?:ve a tu cuarto|vete a tu cuarto|vuelve a tu cuarto|regresa a tu cuarto|ve a casa)$/.test(s))return {kind:"walk",target:"cuarto"};
  if(/^(?:duerme|ve a dormir|vete a dormir)$/.test(s))return {kind:"interact",object:"bed"};
  if(/^(?:que ves|que estas viendo|que tienes delante|que hay cerca de ti)$/.test(s))return {query:true,topic:"perception"};
  if(/^(?:quien vive aqui|quienes viven aqui|quienes son tus amigos|con quien hablas|hay alguien mas|quien es luma|quien es teo)$/.test(s))return {query:true,topic:"residents"};
  if(/^(?:que ha pasado|que paso|que novedades hay|que esta pasando)$/.test(s))return {query:true,topic:"events"};
  if(/^(?:como eres|como es tu personalidad|has cambiado)$/.test(s))return {query:true,topic:"personality"};
  if(/^(?:tienes hambre|tienes sueño|estas cansad[oa]|cuanta hambre tienes|cuanto cansancio tienes)$/.test(s))return {query:true,detail:true,topic:"needs"};
  if(/^(?:como va la granja|que hay en la granja|cuanta comida hay|que cultivaste|que has cosechado|hay comida)$/.test(s))return {query:true,topic:"farm"};
  if(/^(?:come|comer|ve a comer|come algo)$/.test(s))return {kind:"interact",object:"meal"};
  if(/^(?:cocina|prepara comida|cocina algo)$/.test(s))return {kind:"interact",object:"kitchen"};
  if(/^(?:sientate|sentate|ve a sentarte|sientate en la terraza)$/.test(s))return {kind:"interact",object:"seat"};
  if(/^(?:siembra|riega|cosecha|cultiva)(?: .+)?$/.test(s)){const o=farmObjects.find(o=>o.type==="farm"&&s.includes(o.name.replace("parcela de ","")));return {kind:"interact",object:o?.id||"crop1",farmVerb:s.split(" ")[0]};}
  if(/^(?:como te llevas con (?:luma|teo)|quienes son tus amigos|que tal tus amigos|como van las relaciones|que hablan entre ustedes)$/.test(s))return {query:true,topic:"social"};
  if(/^(?:que estan construyendo|que proyectos colectivos tienen|como va la comunidad|que construyen juntos)$/.test(s))return {query:true,topic:"community"};
  if(/^(?:que haces por diversion|que aficiones tienes|que te gusta hacer)$/.test(s))return {query:true,topic:"hobby"};
  if(/^(?:lavate las manos|aseate|lavate|ve al baño)$/.test(s))return {kind:"interact",object:"wash"};
  if(/^(?:lava la ropa|haz la colada|usa la lavadora)$/.test(s))return {kind:"interact",object:"laundry"};
  if(/^(?:mira la television|ve television|mira la tele|ve la tele|mira tv)$/.test(s))return {kind:"interact",object:"tv"};
  const ref=mention(s)||(reference&&objects.find(o=>o.id===reference));
  if(ref&&(/^(?:y |que paso con |que hay de |como esta |donde esta |para que sirve |ya usaste |usaste |fuiste a |terminaste |que tal |que sabes de )/.test(s)||/^(?:ya lo hiciste|ya la usaste|ya lo usaste|y eso|y esa|y ese)$/.test(s)||norm(ref.name)===s))return {query:true,topic:"object",object:ref.id};
  const clean=s.replace(/^(?:(?:nia(?:-01)?)[,:]?\s+|por favor[,:]?\s+|(?:puedes|podrias|quiero que|me gustaria que)\s+)/,"").replace(/(?:\s+(?:por favor|para ver|a ver|un poco))$/,"");
  if(/^(?:no |nunca )/.test(clean))return null;
  if(/^(?:salta|saltar|saltes|da un salto)$/.test(clean))return {kind:"jump"};
  if(/^(?:corre|correr|corras|trote|trota)$/.test(clean))return {kind:"run"};
  if(/^(?:camina|caminar|camines|anda|explora|explorar|explores|pasea)$/.test(clean))return {kind:"walk"};
  if(/^(?:baila|bailar|bailes)$/.test(clean))return {kind:"dance"};
  if(/^(?:para|detente|parate|descansa|descansar|descanses|quieto|quieta)$/.test(clean))return {kind:"rest"};
  const use=clean.match(/^(?:usa|utiliza|interactua con|examina)\s+(?:la |el |los )?(.+)$/);
  if(use){const obj=objects.find(o=>norm(o.name)===use[1]||norm(places.find(p=>p.id===o.place).label)===use[1]);if(obj)return {kind:"interact",object:obj.id};}
  const dest=clean.match(/^(?:ve|vete|camina|acercate|ir)\s+(?:a|al|hacia)\s+(?:la |el )?(.+)$/);
  if(dest){const place=places.find(p=>norm(p.label)===dest[1]||p.id===dest[1]);if(place)return {kind:"walk",target:place.id};}
  return null;
 }
 const inhabitants=["nia","luma","teo"],decorGoods={art:{price:4,label:"cuadro",interest:"study"},music:{price:4,label:"tocadiscos",interest:"music"},plant:{price:4,label:"planta",interest:"garden"},lamp:{price:5,label:"lámpara",interest:"study"},radio:{price:5,label:"radio",interest:"music"},pillow:{price:5,label:"cojín",interest:"garden"},books:{price:6,label:"colección de libros",interest:"study"},teapot:{price:6,label:"tetera",interest:"garden"}};
 const skillNames={cooking:"Cocina",gardening:"Agricultura",craft:"Fabricación",study:"Investigación",social:"Mediación"};
 const creativeSites=["centro","jardin","observatorio","descanso","biblioteca","fuente","taller","huerto","plaza","laboratorio"];
 const creativeMetrics=["access","stations"];
 function newSociety(){return {creative:[],creativeSerial:0,nextCreative:180,enabled:false,treasury:0,market:Object.fromEntries(Object.keys(decorGoods).map(k=>[k,3])),ledger:[],weather:{day:0,type:"Despejado",season:"Primavera",temperature:23},nextInitiative:150,initiatives:[],lastUserAt:0,knowledge:0,suggestions:{},orders:[],nextOrder:60,materials:8,nextMaterials:0,trades:0,supply:null,rawWood:6,rawDay:-1,deliveries:0,lastSupply:0,initiativeKeys:{},buildings:[],nextBuild:240,facilityUses:{}};}
 class World{
  constructor(random=Math.random){this.random=random;this.reset();}
  reset(){this.age=0;this.society=newSociety();this.passing={};this.blockedSites={};this.avoidanceEnabled=false;this.position={x:0,z:0};this.yaw=0;this.speed=0;this.gait={...GAIT};this.energy=.88;this.curiosity=.68;this.visits={};this.history=[];this.task=null;this.next=1.7;this.goal="Reconocer el entorno";this.last="Inicio de la vida en el entorno";this.events=[];this.preferences={walk:.55,rest:.45,observe:.55,dance:.42,jump:.34,run:.35};this.social=.48;this.lastSocial=-30;this.lastDecision=null;this.lastEncounter=null;this.recent=[];this.activeGoal=null;this.goalLog=[];this.siteMemory={};this.actionMemory={};this.goalSerial=0;this.needs={thirst:.24,boredom:.25,knowledge:.5,purpose:.45};this.objectMemory={};this.inventory={notes:0,parts:0};this.journal=[];this.contact=null;this.preferences.interact=.65;this.projects=Object.fromEntries(projects.map(p=>[p.id,{stage:0,readyAt:0,completedAt:null}]));this.achievements=[];this.episodes=[];this.turnSerial=0;this.goalCounts={};this.reflection="Todavía estoy descubriendo este lugar.";this.quietTime=0;this.lastReflection=0;this.identity={purpose:"Entender mi entorno y construir algo propio"};this.research={};this.findings=[];this.reference=null;this.requests={};this.percepts={};this.visible=[];this.traits={curiosity:.65,patience:.55,cooperation:.55,confidence:.5};this.residents=[{id:"luma",name:"Luma",role:"Investigadora",position:{x:-6,z:-5.4},energy:.8,goal:"",next:0,path:[],visits:{},trust:.5,meetings:0,lastMeeting:-100},{id:"teo",name:"Teo",role:"Constructor",position:{x:6,z:-5.4},energy:.8,goal:"",next:0,path:[],visits:{},trust:.5,meetings:0,lastMeeting:-100}];this.incidents=[];this.missions=[];this.maintenance={};this.completedReports=[];this.nextIncident=90;this.lastSense=0;this.advice=null;this.lastAdvice=null;this.residentAdvice=Object.create(null);this.communityEnabled=false;this.community={relations:{"luma:nia":{trust:.5,affinity:.5,meetings:0,conflicts:0,last:-100},"nia:teo":{trust:.5,affinity:.5,meetings:0,conflicts:0,last:-100},"luma:teo":{trust:.5,affinity:.5,meetings:0,conflicts:0,last:-100}},dialogue:[],projects:communityProjects.map(p=>({id:p.id,stage:0,done:false,parts:0,contributions:[]})),parts:0,exchanges:0,lastSocialCheck:0,conversation:null,conflicts:0,hobbies:{nia:{music:.55,study:.6,garden:.5},luma:{music:.25,study:.8,garden:.65},teo:{music:.65,study:.25,garden:.5}},activities:{nia:0,luma:0,teo:0},hobbyLast:{nia:{},luma:{},teo:{}},minds:Object.fromEntries(["nia","luma","teo"].map(id=>[id,{memories:[],skills:{cooking:0,gardening:0,craft:0,study:0,social:0},credits:0,lastMeal:null,projects:0,decor:[],stock:{},knowledge:[],relationships:{user:{trust:.5,turns:0,lastTopic:""}},health:1,comfort:.8,stress:.15,cognition:{serial:0,processed:0,archive:[],reflections:[],sleep:0,lastSleep:-100,traits:{curiosity:id==="luma"?.7:.5,creativity:id==="teo"?.7:.5,cooperation:.55,resilience:.5},values:{craft:id==="teo"?.6:.45,study:id==="luma"?.6:.45,garden:.5,social:.5},aspiration:null,beliefs:{},outcomes:{},decisions:[],hypotheses:[]}}]))};this.farmEnabled=false;this.needs.hunger=.18;this.needs.fatigue=.12;this.needs.hygiene=.16;this.needs.laundry=.12;this.farm={seeds:6,produce:3,meals:5,ingredients:{verduras:3},dishes:{estofado:5},lastCooked:null,harvests:0,cooked:0,eaten:0,plots:["zanahorias","patatas","tomates"].map((crop,i)=>({id:"crop"+(i+1),crop,growth:0,water:0,stage:"empty"}))};for(const person of this.residents){person.hunger=.20;person.fatigue=.12;person.thirst=.18;person.hygiene=.16;person.laundry=.12;person.boredom=.22;person.activity=null;person.actionUntil=0;person.foodEaten=0;person.socialNeed=.35;person.privateFood=0;person.home=person.id+"Home";person.hobby=null;person.communityTask=null;}}
  snapshot(){return {age:this.age,society:JSON.parse(JSON.stringify(this.society)),position:{...this.position},yaw:this.yaw,speed:this.speed,gait:{...this.gait},needs:{...this.needs},farm:JSON.parse(JSON.stringify(this.farm)),farmEnabled:this.farmEnabled,communityEnabled:this.communityEnabled,community:JSON.parse(JSON.stringify(this.community)),reference:this.reference,requests:JSON.parse(JSON.stringify(this.requests)),perception:{visible:[...this.visible],memory:JSON.parse(JSON.stringify(this.percepts))},traits:{...this.traits},residents:this.residents.map(r=>({...r,position:{...r.position},path:r.path.map(p=>({...p})),visits:{...r.visits}})),incidents:this.incidents.map(i=>({...i})),missions:this.missions.map(m=>({...m,stages:[...m.stages]})),nextIncident:this.nextIncident,maintenance:{...this.maintenance},completedReports:[...this.completedReports],lastAdvice:this.lastAdvice,projects:this.projectSummary(),projectState:Object.fromEntries(Object.entries(this.projects).map(([k,v])=>[k,{...v}])),achievements:this.achievements.map(x=>({...x})),episodes:this.episodes.map(x=>({...x})),reflection:this.reflection,lastReflection:this.lastReflection,quietTime:this.quietTime,day:this.dayState(),research:Object.fromEntries(Object.entries(this.research).map(([k,v])=>[k,{...v,first:{...v.first},second:v.second?{...v.second}:null}])),findings:this.findings.map(f=>({...f})),identity:{...this.identity},goalCounts:{...this.goalCounts},objectMemory:Object.fromEntries(Object.entries(this.objectMemory).map(([k,v])=>[k,{...v}])),inventory:{...this.inventory},journal:this.journal.map(x=>({...x})),contact:this.contact?{...this.contact}:null,object:this.task?.object?.id||null,route:this.task?.path?.map(p=>({...p}))||[],energy:this.energy,curiosity:this.curiosity,visits:{...this.visits},goal:this.activeGoal?.label||this.goal,plan:this.activeGoal?{...this.activeGoal,steps:this.activeGoal.steps.map(s=>({...s}))}:null,goalHistory:this.goalLog.map(g=>({...g,evidence:g.evidence?.map(e=>({...e}))})),siteMemory:Object.fromEntries(Object.entries(this.siteMemory).map(([k,v])=>[k,{...v}])),actionMemory:Object.fromEntries(Object.entries(this.actionMemory).map(([k,v])=>[k,{...v}])),activity:this.task?.kind||"idle",target:this.task?.target?.label||null,last:this.last,social:this.social,preferences:{...this.preferences},decision:this.lastDecision?{...this.lastDecision}:null,encounter:this.lastEncounter?{...this.lastEncounter}:null};}
  dayState(){const fraction=(this.age%DAY_SECONDS)/DAY_SECONDS,hour=(6+fraction*24)%24,light=clamp(Math.sin((hour-6)*Math.PI/12),0,1),minutes=Math.floor(hour*60);return {number:Math.floor(this.age/DAY_SECONDS)+1,phase:hour<6||hour>=19?"Noche":hour<9?"Mañana":hour<17?"Día":"Atardecer",fraction,hour,light,clock:String(Math.floor(minutes/60)).padStart(2,"0")+":"+String(minutes%60).padStart(2,"0")};}
  frameSnapshot(){return {age:this.age,position:{...this.position},yaw:this.yaw,speed:this.speed,energy:this.energy,social:this.social,goal:this.activeGoal?.label||this.goal,plan:this.activeGoal,siteMemory:this.siteMemory,goalHistory:this.goalLog,activity:this.task?.kind||"idle",target:this.task?.target?.label||null};}
  emit(type,data){this.events.push({type,age:this.age,...data});if(this.events.length>128)this.events.shift();if(["goal-created","goal-result","object-used","contact","milestone","reflection","discovery","incident","meeting","mission"].includes(type)){this.journal.push({type,age:this.age,text:data.label||data.description||data.reason||type});if(this.journal.length>100)this.journal.shift();}}
  drain(){return this.events.splice(0);}
  pickTarget(id){if(id)return places.find(p=>p.id===id);
    return places.filter(p=>this.siteAvailable("nia",p.id)&&Math.hypot(p.x-this.position.x,p.z-this.position.z)>.7).sort((a,b)=>(this.visits[a.id]||0)-(this.visits[b.id]||0)||a.id.localeCompare(b.id))[0]||places[0];}
  start(kind,source="auto",targetId,planned=false,objectId){
    if(!kinds.includes(kind))return false;
    const target=kind==="walk"||kind==="run"?this.pickTarget(targetId):null;
    if((kind==="walk"||kind==="run")&&!target)return false;
    const meet=target&&planned&&this.activeGoal?.key.startsWith("meet:");
    if(target&&this.avoidanceEnabled&&!this.siteAvailable("nia",target.id))return false;
    const path=target?(meet?this.socialApproach("nia",this.socialPosition(this.activeGoal.key.split(":")[1])):route(this.position,target)):null;
    if(target&&!path)return false;
    const object=kind==="interact"?objects.find(o=>o.id===objectId):null;
    if(object&&this.farmEnabled&&!this.canReserve(object.id))return false;
    if(object?.farm&&(!this.farmEnabled||!this.farmAction(object.id)))return false;
    if(kind==="interact"&&(!object||this.nearby()?.id!==object.place))return false;
    if(!planned&&this.activeGoal)this.finishGoal("interrupted","Actividad alternativa");
    if(this.task)this.emit("interrupted",{kind:this.task.kind,source:this.task.source});
    if(!target)this.speed=0;
    this.task={kind,source,target,path,object,farmAction:object?.farm?this.farmAction(object.id):null,planned,elapsed:0,initialEnergy:this.energy,duration:object?.duration||({jump:2,dance:6,rest:7,observe:4}[kind]||0)};
    this.goal=object?"Usar "+object.name:target?"Llegar a "+target.label:({jump:"Probar un salto",dance:"Moverme al ritmo",rest:"Recuperar energía",observe:"Examinar el entorno"})[kind];
    if(kind==="observe"&&/^(build|facility|creative):/.test(this.activeGoal?.key||""))this.task.duration=12;if(kind==="observe"&&this.activeGoal?.key.startsWith("supply:"))this.task.duration=8;if(kind==="observe"&&this.activeGoal?.key.startsWith("order:"))this.task.duration=12;if(kind==="observe"&&this.communityEnabled&&this.activeGoal?.key.startsWith("community:"))this.task.duration=7;if(kind==="observe"&&this.communityEnabled&&this.activeGoal?.key.startsWith("hobby:"))this.task.duration=12;
    this.emit("start",{kind,source,target:target?.label||null});return true;
  }
  complete(){const t=this.task;if(!t)return;if(t.target)this.visits[t.target.id]=(this.visits[t.target.id]||0)+1;
    if(this.communityEnabled&&t.kind==="observe"&&this.activeGoal?.key.startsWith("community:")){const job=this.communityChoice("nia");if(!job||job.project!==this.activeGoal.key.split(":")[1]||!this.communityContribution("nia",job.project,job.site)){this.finishGoal("failed","No se pudo completar la contribución");this.task=null;this.speed=0;this.next=this.age+1;return;}}
    if(this.society.enabled&&t.kind==="observe"&&this.activeGoal?.key.startsWith("creative:")){const [,project,stage]=this.activeGoal.key.split(":");if(!this.creativeStep("nia",project,Number(stage))){this.finishGoal("failed","No se pudo completar la investigación");this.task=null;this.speed=0;this.next=this.age+2;return;}}
    if(this.society.enabled&&t.kind==="observe"&&this.activeGoal?.key.startsWith("build:")){if(!this.buildStep("nia")){this.finishGoal("failed","La construcción requiere recursos o acceso");this.task=null;this.speed=0;this.next=this.age+2;return;}}
    if(this.society.enabled&&t.kind==="observe"&&this.activeGoal?.key.startsWith("facility:")){if(!this.useFacility("nia",this.activeGoal.key.split(":")[1])){this.finishGoal("failed","No pude usar la instalación");this.task=null;this.speed=0;this.next=this.age+2;return;}}
    if(this.society.enabled&&t.kind==="observe"&&this.activeGoal?.key.startsWith("supply:")){if(!this.supplyStep("nia")){this.finishGoal("failed","No pude completar la tarea de materiales");this.task=null;this.speed=0;this.next=this.age+2;return;}}
    if(this.society.enabled&&t.kind==="observe"&&this.activeGoal?.key.startsWith("order:")){if(!this.fulfillOrder("nia",this.activeGoal.key.slice(6))){this.finishGoal("failed","No pude completar el encargo");this.task=null;this.speed=0;this.next=this.age+2;return;}}
    if(this.communityEnabled&&t.kind==="observe"&&this.activeGoal?.key.startsWith("decor:")){if(!this.installDecor("nia",this.activeGoal.key.split(":")[1])){this.finishGoal("failed","No pude instalar la decoración");this.task=null;this.speed=0;this.next=this.age+1;return;}}
    if(this.communityEnabled&&t.kind==="observe"&&this.activeGoal?.key.startsWith("hobby:"))this.doHobby("nia",this.activeGoal.key.split(":")[1]);
    if(t.object){if(this.farmEnabled&&t.object.id==="bed")this.needs.fatigue=clamp(this.needs.fatigue-.75,0,1);if(this.farmEnabled&&t.object.id==="bench")this.needs.fatigue=clamp(this.needs.fatigue-.28,0,1);if(t.object.farm&&(!this.farmAction(t.object.id)||t.farmAction!==this.farmAction(t.object.id)||!this.farmUse(t.object.id,this))){this.last="No pude usar "+t.object.name+": recursos o estado cambiaron";this.emit("complete",{kind:t.kind,source:t.source,description:this.last});if(this.activeGoal)this.finishGoal("failed",this.last);this.task=null;this.speed=0;this.next=this.age+.5;return;}this.useObject(t.object);if(!t.object.farm)this.rememberLife("nia","activity","Utilicé "+t.object.name,t.object.id==="book"||t.object.id==="desk"?"study":t.object.id==="workbench"?"craft":null,t.object.id==="workbench"?1:0);this.advanceProject(t.object.id);}
    this.last=t.object?"Utilicé "+t.object.name:t.target?"Llegué a "+t.target.label:({jump:"Terminé un salto",dance:"Terminé de bailar",rest:"Terminé de descansar",observe:"Observé el entorno"})[t.kind];
    this.history.push({age:this.age,kind:t.kind,source:t.source,target:t.target?.id||null,object:t.object?.id||null});if(this.history.length>80)this.history.shift();
    this.emit("complete",{kind:t.kind,source:t.source,target:t.target?.label||null,description:this.last});
    const reward=t.target?1/(this.visits[t.target.id]||1):t.kind==="rest"?clamp((this.energy-t.initialEnergy)*4,0,1):t.kind==="observe"?.65:.55;
    this.preferences[t.kind]=clamp(this.preferences[t.kind]*.84+reward*.16,.12,.95);
    this.recent.push(t.kind);if(this.recent.length>5)this.recent.shift();
    this.recordOutcome(t);
    if(t.planned&&this.activeGoal){
      this.activeGoal.cursor++;
      if(this.activeGoal.cursor>=this.activeGoal.steps.length)this.finishGoal("completed","Plan ejecutado");
    }
    this.task=null;this.speed=0;this.goal="Elegir mi próxima actividad";this.next=this.age+.5+this.random()*1.3;}
  step(dt,context={}){
    dt=clamp(Number(dt)||0,0,.25);const view=()=>context.compact?this.frameSnapshot():this.snapshot();if(!dt)return view();
    this.age+=dt;if(context.society)this.society.enabled=true;if(context.avoidance)this.avoidanceEnabled=true;if(context.community)this.communityEnabled=true;if(context.farm)this.farmEnabled=true;if(this.farmEnabled)this.tickFarm(dt);if(context.extended)this.tickHabitat(dt);if(this.communityEnabled)this.tickCommunity(dt);if(this.society.enabled)this.tickSociety(dt,context);if(!this.task&&!this.activeGoal)this.quietTime+=dt;
    for(const [k,r] of Object.entries({thirst:.0018,boredom:.0026,knowledge:.0012,purpose:.0015}))this.needs[k]=clamp(this.needs[k]+dt*r*NEED_RATE,0,1);
    if((context.attentive||this.communityEnabled&&this.community.conversation?.actors.includes("nia"))&&(!this.task||!["jump","interact"].includes(this.task.kind))){this.speed=0;return view();}
    this.curiosity=clamp(this.curiosity+dt*.007,0,1);this.social=clamp(this.social+dt*.003,0,1);
    if(this.task){const t=this.task;
      t.elapsed+=dt;
      if(t.target&&this.farmEnabled&&this.energy<.18&&this.activeGoal?.key!=="recover"){if(this.activeGoal)this.finishGoal("interrupted","Necesito recuperar energía durante el recorrido");this.task=null;this.speed=0;this.next=this.age;return view();}
      if(t.target&&this.farmEnabled&&this.urgentNeed()&&!this.activeGoal?.steps.slice(this.activeGoal.cursor).some(s=>s.object===this.urgentNeed())&&this.canReserve(this.urgentNeed())){if(this.activeGoal)this.finishGoal("interrupted","Necesidad vital durante el recorrido");this.task=null;this.speed=0;this.next=this.age;return view();}
      if(t.target){
        const waypoint=t.path?.[0]||t.target;
        if(this.waitForDestination("nia",t,waypoint)){this.speed=0;if(this.age-t.waitSince>=12){this.deferSite("nia",t.target.id);if(this.activeGoal)this.finishGoal("failed","Punto ocupado; volveré más tarde");this.task=null;this.next=this.age+2;}return view();}
        const dx=waypoint.x-this.position.x,dz=waypoint.z-this.position.z,d=Math.hypot(dx,dz);
        if(this.avoidanceEnabled){const key=waypoint.x+":"+waypoint.z;if(t.progressKey!==key||d<(t.bestDistance??Infinity)-.12){t.progressKey=key;t.bestDistance=d;t.progressAt=this.age;}
          else if(this.age-t.progressAt>8){const newPath=route(this.position,t.target);if(newPath&&(t.replans||0)<2){t.path=newPath;t.replans=(t.replans||0)+1;t.progressKey=null;this.speed=0;return view();}this.deferSite("nia",t.target.id);if(this.activeGoal)this.finishGoal("failed","Paso bloqueado; buscaré otra actividad");this.emit("interrupted",{kind:t.kind,source:t.source,description:"Recorrido bloqueado"});this.task=null;this.speed=0;this.next=this.age+2;return view();}}
        const maxSpeed=this.gait[t.kind], accel=t.kind==="run"?3.2:2.0, brake=3.5;
        const heading=d>1e-6?Math.atan2(dx,dz):this.yaw;
        this.yaw+=clamp(angleDelta(heading,this.yaw),-dt*5.5,dt*5.5);
        this.yaw=angleDelta(this.yaw,0);
        const alignment=Math.max(0,Math.cos(angleDelta(heading,this.yaw)));
        const desired=Math.min(maxSpeed,Math.sqrt(2*brake*d))*alignment;
        this.speed=approach(this.speed,desired,(desired<this.speed?brake:accel)*dt);
        // Turn in place if facing away; the authored gait is already in place.
        const move=Math.min(d,this.speed*dt*alignment);
        const advanced=d>1e-6?this.advanceAgent('nia',waypoint,move):true;if(!advanced)this.speed=0;
        this.energy=clamp(this.energy-dt*(.003+(t.kind==="run"?.022:.006)*this.speed/maxSpeed)*(this.farmEnabled?NEED_RATE:1),0,1);
        if(Math.hypot(this.position.x-waypoint.x,this.position.z-waypoint.z)<.015&&(!this.avoidanceEnabled||this.agentClear('nia',waypoint))){this.position={x:waypoint.x,z:waypoint.z};if(t.path?.length>1){t.path.shift();this.speed=0;}else{this.curiosity=clamp(this.curiosity-.18,0,1);this.complete();}}
      }else{
        this.energy=clamp(this.energy+dt*(t.kind==="rest"?.045:t.kind==="observe"?.009:-.015),0,1);
        if(t.elapsed>=t.duration)this.complete();
      }
    }else{
      this.speed=0;
      this.energy=clamp(this.energy+dt*.008,0,1);
      if(context.autonomous!==false&&this.age>=this.next){
        this.deliberate(context);
      }
    }
    return view();
  }
  setGait(kind,speed){
    if(!Object.hasOwn(GAIT,kind)||!Number.isFinite(speed)||speed<.25||speed>4)return false;
    this.gait[kind]=speed;return true;
  }
  save(){
    return {version:1,...this.snapshot(),turnSerial:this.turnSerial,history:this.history.map(h=>({...h})),recent:[...this.recent],goalSerial:this.goalSerial};
  }
  restore(data){
    if(!data||data.version!==1||!Number.isFinite(data.age)||data.age<0||!Number.isFinite(data.position?.x)||!Number.isFinite(data.position?.z))return false;
    const n=(v,lo,hi,fallback=0)=>Number.isFinite(v)?clamp(v,lo,hi):fallback;
    const str=(v,f="")=>typeof v==="string"?v.slice(0,300):f;
    const count=v=>Math.floor(n(v,0,1e9));
    const place=id=>places.some(p=>p.id===id);
    const allowed=k=>kinds.includes(k);
    this.reset();
    this.age=n(data.age,0,1e12);this.next=this.age+.5;if(data.society){const old=data.society;this.society.enabled=!!old.enabled;this.society.treasury=count(old.treasury);this.society.knowledge=count(old.knowledge);this.society.materials=Math.min(30,count(old.materials??8));this.society.nextMaterials=n(old.nextMaterials,0,this.age+1200,this.age);this.society.nextOrder=n(old.nextOrder,0,this.age+1200,this.age+60);this.society.trades=count(old.trades);this.society.rawWood=Math.min(8,count(old.rawWood??6));this.society.rawDay=n(old.rawDay,-1,1e9,-1);this.society.deliveries=count(old.deliveries);this.society.nextBuild=n(old.nextBuild,0,this.age+1200,this.age);this.society.buildings=(Array.isArray(old.buildings)?old.buildings:[]).filter((b,i,arr)=>b&&facilities.some(f=>f.id===b.id)&&arr.findIndex(x=>x?.id===b.id)===i&&inhabitants.includes(b.actor)&&Number.isInteger(b.stage)&&b.stage>=0&&b.stage<=3).map(b=>({id:b.id,actor:b.actor,stage:b.stage,created:n(b.created,0,this.age),reason:str(b.reason),spent: b.stage>=2?facilities.find(f=>f.id===b.id).cost:0}));this.society.facilityUses=Object.fromEntries(facilities.map(f=>[f.id,count(old.facilityUses?.[f.id])]));this.society.lastSupply=n(old.lastSupply,0,this.age);const supply=old.supply;if(supply&&inhabitants.includes(supply.actor)&&["gather","deliver"].includes(supply.stage))this.society.supply={actor:supply.actor,stage:supply.stage,created:n(supply.created,0,this.age)};this.society.initiativeKeys=Object.fromEntries(inhabitants.filter(id=>typeof old.initiativeKeys?.[id]==="string").map(id=>[id,str(old.initiativeKeys[id])]));this.society.orders=(Array.isArray(old.orders)?old.orders:[]).slice(-32).filter(o=>o&&Object.hasOwn(decorGoods,o.good)&&inhabitants.includes(o.actor)&&["open","done"].includes(o.status)).map(o=>({id:str(o.id),good:o.good,actor:o.actor,status:o.status,created:n(o.created,0,this.age),finished:o.status==="done"?n(o.finished,0,this.age):null}));this.society.weather=this.weatherState();for(const id of ["luma","teo"]){const p=old.suggestions?.[id];if(p&&objects.some(o=>o.id===p.object)&&["pending","active","completed","failed","expired"].includes(p.status))this.society.suggestions[id]={object:p.object,status:p.status==="active"?"pending":p.status,created:n(p.created,0,this.age),reason:str(p.reason)};}for(const k of Object.keys(decorGoods))this.society.market[k]=Math.min(12,count(old.market?.[k]??3));this.society.ledger=(Array.isArray(old.ledger)?old.ledger:[]).slice(-100).filter(e=>e&&inhabitants.includes(e.actor)&&typeof e.item==="string").map(e=>({actor:e.actor,item:str(e.item),amount:count(e.amount),type:str(e.type),age:n(e.age,0,this.age)}));this.society.nextInitiative=n(old.nextInitiative,0,this.age+1200,this.age+150);this.society.lastUserAt=n(old.lastUserAt,0,this.age);this.society.initiatives=(Array.isArray(old.initiatives)?old.initiatives:[]).slice(-24).filter(e=>e&&inhabitants.includes(e.actor)&&typeof e.text==="string").map(e=>({actor:e.actor,text:str(e.text),age:n(e.age,0,this.age)}));}
    this.restoreCreative(data.society);
    this.restoreModular(data.society);
    this.position={x:n(data.position.x,-BOUNDS,BOUNDS),z:n(data.position.z,-BOUNDS,BOUNDS)};if(!clear(this.position,this.position))this.position={x:0,z:0};
    if(!clear(this.position,this.position))this.position={x:0,z:0};
    this.yaw=angleDelta(n(data.yaw,-100,100),0);
    this.energy=n(data.energy,0,1,.88);this.curiosity=n(data.curiosity,0,1,.68);this.social=n(data.social,0,1,.48);
    for(const k of kinds)this.preferences[k]=n(data.preferences?.[k],.12,.95,this.preferences[k]);
    for(const k of Object.keys(GAIT))this.setGait(k,data.gait?.[k]);
    for(const k of Object.keys(this.needs))this.needs[k]=n(data.needs?.[k],0,1,this.needs[k]);
    for(const o of objects){const v=data.objectMemory?.[o.id];if(v&&typeof v==="object")this.objectMemory[o.id]={uses:count(v.uses),lastUsed:n(v.lastUsed,0,this.age),effect:n(v.effect,0,1)};}
    this.inventory={notes:count(data.inventory?.notes),parts:count(data.inventory?.parts)};
    this.farmEnabled=!!data.farmEnabled;this.communityEnabled=!!data.communityEnabled;
    if(data.community){const c=data.community;
      for(const k of Object.keys(this.community.relations)){const v=c.relations?.[k];if(v)this.community.relations[k]={trust:n(v.trust,0,1,.5),affinity:n(v.affinity,0,1,.5),meetings:count(v.meetings),conflicts:count(v.conflicts),last:n(v.last,-100,this.age,-100)};}
      this.community.dialogue=(Array.isArray(c.dialogue)?c.dialogue:[]).slice(-80).filter(x=>x&&["nia","luma","teo"].includes(x.actor)).map(x=>({actor:x.actor,text:str(x.text),age:n(x.age,0,this.age)}));
      for(const p of this.community.projects){const def=communityProjects.find(x=>x.id===p.id),v=c.projects?.find?.(x=>x.id===p.id);if(v){p.stage=Math.min(def.steps.length,count(v.stage));p.done=p.stage===def.steps.length;p.contributions=def.steps.slice(0,p.stage).map(x=>x.actor);p.parts=p.done?0:Math.max(0,def.steps.slice(0,p.stage).filter(x=>x.site==="taller").length);}}
      for(const k of ["parts","exchanges","conflicts"])this.community[k]=count(c[k]);
      for(const id of ["nia","luma","teo"]){const m=c.minds?.[id],dest=this.lifeMind(id);if(m){dest.memories=(Array.isArray(m.memories)?m.memories:[]).slice(-80).filter(e=>e&&typeof e.text==="string").map(e=>({age:n(e.age,0,this.age),type:str(e.type),text:str(e.text),skill:Object.hasOwn(dest.skills,e.skill)?e.skill:null,seq:count(e.seq)}));for(const k of Object.keys(dest.skills))dest.skills[k]=Math.min(100,count(m.skills?.[k]));dest.credits=count(m.credits);dest.projects=count(m.projects);dest.decor=(Array.isArray(m.decor)?m.decor:[]).filter((x,i,arr)=>Object.hasOwn(decorGoods,x)&&arr.indexOf(x)===i);dest.stock=Object.fromEntries(Object.entries(m.stock||{}).filter(([k,v])=>Object.hasOwn(decorGoods,k)&&Number.isFinite(v)).map(([k,v])=>[k,Math.min(10,count(v))]));dest.lastMeal=m.lastMeal?str(m.lastMeal):null;const cog=m.cognition,dc=dest.cognition;if(cog){dc.beliefs=Object.fromEntries(Object.entries(cog.beliefs||{}).filter(([k,v])=>objects.some(o=>o.id===k)&&v&&typeof v.state==="string").slice(0,64).map(([k,v])=>[k,{state:str(v.state),age:n(v.age,0,this.age),source:inhabitants.includes(v.source)?v.source:"self",confidence:n(v.confidence,0,1,.5)}]));dc.outcomes=Object.fromEntries(Object.entries(cog.outcomes||{}).filter(([k,v])=>/^[a-zA-Z0-9:_-]{1,90}$/.test(k)&&v&&Number.isFinite(v.success)&&Number.isFinite(v.failure)).slice(0,96).map(([k,v])=>[k,{success:Math.min(100,count(v.success)),failure:Math.min(100,count(v.failure)),last:n(v.last,0,this.age),reason:str(v.reason)}]));dc.decisions=(Array.isArray(cog.decisions)?cog.decisions:[]).slice(-20).filter(v=>v&&typeof v.chosen==="string").map(v=>({age:n(v.age,0,this.age),chosen:str(v.chosen),reason:str(v.reason),alternatives:(Array.isArray(v.alternatives)?v.alternatives:[]).slice(0,3).filter(x=>x&&typeof x.key==="string").map(x=>({key:str(x.key),score:n(x.score,-10,10)}))}));dc.hypotheses=(Array.isArray(cog.hypotheses)?cog.hypotheses:[]).slice(-24).filter(v=>v&&objects.some(o=>o.id===v.object)&&Number.isFinite(v.prediction)&&Number.isFinite(v.observed)).map(v=>({object:v.object,prediction:n(v.prediction,0,1),observed:n(v.observed,0,1),age:n(v.age,0,this.age)}));dc.serial=Math.max(count(cog.serial),...dest.memories.map(e=>e.seq||0));dc.processed=Math.min(dc.serial,count(cog.processed));dc.lastSleep=n(cog.lastSleep,-100,this.age,-100);dc.archive=(Array.isArray(cog.archive)?cog.archive:[]).slice(-64).filter(e=>e&&typeof e.text==="string"&&typeof e.type==="string").map(e=>({text:str(e.text),type:str(e.type),age:n(e.age,0,this.age),times:Math.max(1,count(e.times)),strength:n(e.strength,0,1,.5)}));dc.reflections=(Array.isArray(cog.reflections)?cog.reflections:[]).slice(-20).filter(e=>e&&typeof e.text==="string").map(e=>({age:n(e.age,0,this.age),text:str(e.text)}));for(const key of ["traits","values"])for(const k of Object.keys(dc[key]))dc[key][k]=n(cog[key]?.[k],.15,.9,dc[key][k]);const goal=cog.aspiration;if(goal&&["craft","study","garden","social"].includes(goal.kind))dc.aspiration={kind:goal.kind,baseline:count(goal.baseline),target:Math.max(count(goal.baseline)+1,count(goal.target)),created:n(goal.created,0,this.age),status:goal.status==="done"?"done":"active"};}else{dc.serial=dest.memories.length;dest.memories.forEach((e,i)=>e.seq=i+1);}dest.knowledge=(Array.isArray(m.knowledge)?m.knowledge:[]).slice(-40).filter(k=>typeof k==="string").map(str);for(const k of ["health","comfort","stress"])dest[k]=n(m[k],0,1,dest[k]);const u=m.relationships?.user;if(u)dest.relationships.user={trust:n(u.trust,0,1,.5),turns:count(u.turns),lastTopic:str(u.lastTopic)};}this.community.activities[id]=count(c.activities?.[id]);for(const key of ["music","study","garden"])this.community.hobbyLast[id][key]=n(c.hobbyLast?.[id]?.[key],-1000,this.age,-1000);for(const key of ["music","study","garden"])this.community.hobbies[id][key]=n(c.hobbies?.[id]?.[key],.1,.95,this.community.hobbies[id][key]);}
    }
    if(data.farm){for(const key of ["seeds","produce","meals","harvests","cooked","eaten"])this.farm[key]=count(data.farm[key]);for(const key of ["ingredients","dishes"]){this.farm[key]=Object.fromEntries(Object.entries(data.farm[key]||{}).filter(([k,v])=>k.length<80&&Number.isFinite(v)).slice(0,32).map(([k,v])=>[k,count(v)]));}this.farm.lastCooked=data.farm.lastCooked?str(data.farm.lastCooked):null;this.syncFood();for(const plot of this.farm.plots){const v=data.farm.plots?.find?.(x=>x.id===plot.id);if(v&&["empty","growing","ready"].includes(v.stage)){plot.stage=v.stage;plot.growth=n(v.growth,0,1);plot.water=n(v.water,0,1);}}}
    this.journal=(Array.isArray(data.journal)?data.journal:[]).slice(-100).filter(j=>j&&typeof j.text==="string").map(j=>({type:str(j.type),age:n(j.age,0,this.age),text:str(j.text)}));
    for(const p of projects){const v=data.projectState?.[p.id];if(v){const stage=Math.min(p.stages.length,count(v.stage));this.projects[p.id]={stage,readyAt:n(v.readyAt,0,this.age+3600),completedAt:stage===p.stages.length?n(v.completedAt,0,this.age):null};}}
    this.achievements=projects.filter(p=>this.projects[p.id].stage===p.stages.length).map(p=>({id:p.id,label:p.name,age:this.projects[p.id].completedAt}));
    this.turnSerial=count(data.turnSerial);
    this.episodes=(Array.isArray(data.episodes)?data.episodes:[]).slice(-160).filter(e=>e&&typeof e.text==="string").map(e=>({id:count(e.id),age:n(e.age,0,this.age),text:typeof e.text==="string"?e.text.slice(0,1200):"",reply:typeof e.reply==="string"?e.reply.slice(0,1800):"",status:["received","answered","deferred","failed"].includes(e.status)?e.status:"received",recipient:inhabitants.includes(e.recipient)?e.recipient:"nia"}));
    this.turnSerial=Math.max(this.turnSerial,...this.episodes.map(e=>e.id));
    this.goalCounts=Object.fromEntries(Object.entries(data.goalCounts||{}).filter(([k,v])=>typeof k==="string"&&k.length<=100&&Number.isFinite(v)).slice(0,512).map(([k,v])=>[k,count(v)]));
    const sample=v=>v&&Number.isFinite(v.before)&&Number.isFinite(v.effect)?{before:n(v.before,0,1),effect:n(v.effect,0,1),age:n(v.age,0,this.age)}:null;
    for(const o of objects){const v=data.research?.[o.id],first=sample(v?.first),second=sample(v?.second);if(first)this.research[o.id]={first,second,status:second?"resolved":"open"};}
    this.findings=Object.entries(this.research).filter(([,v])=>v.status==="resolved").map(([id,v])=>this.makeFinding(id,v));
    this.reflection=str(data.reflection,this.reflection);this.lastReflection=n(data.lastReflection,0,this.age);this.quietTime=n(data.quietTime,0,this.age);
    this.reference=objects.some(o=>o.id===data.reference)?data.reference:null;
    for(const o of objects){const v=data.requests?.[o.id];if(v&&["pending","completed","interrupted","failed"].includes(v.status))this.requests[o.id]={status:v.status,age:n(v.age,0,this.age),goalId:count(v.goalId),reason:str(v.reason)};const m=data.perception?.memory?.[o.id];if(m)this.percepts[o.id]={lastSeen:n(m.lastSeen,0,this.age),seen:count(m.seen)};}
    for(const k of Object.keys(this.traits))this.traits[k]=n(data.traits?.[k],.1,.95,this.traits[k]);
    for(const person of this.residents){const v=data.residents?.find?.(x=>x.id===person.id);if(!v)continue;const pos={x:n(v.position?.x,-BOUNDS,BOUNDS,person.position.x),z:n(v.position?.z,-BOUNDS,BOUNDS,person.position.z)};if(clear(pos,pos))person.position=pos;person.energy=n(v.energy,0,1,.8);person.hunger=n(v.hunger,0,1,.2);person.fatigue=n(v.fatigue,0,1,.12);person.hygiene=n(v.hygiene,0,1,.16);person.laundry=n(v.laundry,0,1,.12);person.boredom=n(v.boredom,0,1,.22);person.thirst=n(v.thirst,0,1,.18);person.foodEaten=count(v.foodEaten);person.socialNeed=n(v.socialNeed,0,1,.35);person.privateFood=Math.min(2,count(v.privateFood));person.trust=n(v.trust,0,1,.5);person.meetings=count(v.meetings);person.lastMeeting=n(v.lastMeeting,-100,this.age,-100);person.next=this.age;for(const p of places)person.visits[p.id]=count(v.visits?.[p.id]);}
    this.incidents=(Array.isArray(data.incidents)?data.incidents:[]).slice(-20).filter(v=>v&&objects.some(o=>o.id===v.object)&&["open","resolved"].includes(v.status)).map(v=>({id:str(v.id),object:v.object,age:n(v.age,0,this.age),status:v.status}));
    this.missions=(Array.isArray(data.missions)?data.missions:[]).slice(-24).filter(v=>v&&typeof v.id==="string"&&Array.isArray(v.stages)&&v.stages.length>=2&&v.stages.length<=4&&v.stages.every(id=>objects.some(o=>o.id===id))).map(v=>({id:str(v.id),name:str(v.name),reason:str(v.reason),stages:v.stages.slice(),stage:Math.min(v.stages.length,count(v.stage)),incident:typeof v.incident==="string"?v.incident:null,created:n(v.created,0,this.age)}));
    this.nextIncident=n(data.nextIncident,this.age,this.age+3600,this.age+90);
    for(const o of objects)this.maintenance[o.id]=count(data.maintenance?.[o.id]);
    this.completedReports=(Array.isArray(data.completedReports)?data.completedReports:[]).filter(id=>objects.some(o=>o.id===id)).slice(0,objects.length);
    this.last=str(data.last,this.last);
    this.goal="Retomar mi vida";
    this.goalSerial=count(data.goalSerial);
    for(const p of places){
      const v=data.siteMemory?.[p.id];
      if(Number.isFinite(data.visits?.[p.id]))this.visits[p.id]=count(data.visits[p.id]);
      if(v&&typeof v==="object")this.siteMemory[p.id]={arrivals:count(v.arrivals),observations:count(v.observations),lastSeen:n(v.lastSeen,0,this.age),meanTravelCost:n(v.meanTravelCost,-1,1),meanRestGain:n(v.meanRestGain,-1,1),rests:count(v.rests)};
    }
    for(const k of kinds){const v=data.actionMemory?.[k];if(v&&typeof v==="object")this.actionMemory[k]={count:count(v.count),meanCost:n(v.meanCost,-1,1),meanDuration:n(v.meanDuration,0,1e5)};}
    this.history=(Array.isArray(data.history)?data.history:[]).slice(-80).filter(h=>h&&allowed(h.kind)).map(h=>({age:n(h.age,0,this.age),kind:h.kind,source:h.source==="user"?"user":"auto",target:place(h.target)?h.target:null,object:objects.some(o=>o.id===h.object)?h.object:null}));
    this.recent=(Array.isArray(data.recent)?data.recent:[]).filter(allowed).slice(-5);
    this.goalLog=(Array.isArray(data.goalHistory)?data.goalHistory:[]).slice(-60).filter(g=>g&&typeof g.key==="string"&&["completed","interrupted","failed"].includes(g.status)).map(g=>({id:count(g.id),key:str(g.key),label:str(g.label),status:g.status,reason:str(g.reason),completedSteps:count(g.completedSteps),totalSteps:count(g.totalSteps),age:n(g.age,0,this.age),energyChange:n(g.energyChange,-1,1),...(Array.isArray(g.evidence)?{evidence:g.evidence.slice(0,2).filter(e=>e&&place(e.place)).map(e=>({place:e.place,observations:count(e.observations),arrivals:count(e.arrivals),meanTravelCost:n(e.meanTravelCost,-1,1)}))}:{})}));
    this.goalSerial=Math.max(this.goalSerial,...this.goalLog.map(g=>g.id));
    const p=data.plan;
    if(p&&typeof p.key==="string"&&Array.isArray(p.steps)&&p.steps.length>0&&p.steps.length<=8&&Number.isInteger(p.cursor)&&p.cursor>=0&&p.cursor<p.steps.length&&p.steps.every(s=>s&&allowed(s.kind)&&(!s.target||(["walk","run"].includes(s.kind)&&place(s.target)))&&(s.kind!=="interact"||objects.some(o=>o.id===s.object)))){
      this.activeGoal={id:count(p.id),key:str(p.key),label:str(p.label),reason:str(p.reason),score:n(p.score,-10,10),steps:p.steps.map(s=>({kind:s.kind,...(s.target?{target:s.target}:{}),...(s.kind==="interact"?{object:s.object}:{})})),cursor:p.cursor,created:n(p.created,0,this.age),initialEnergy:n(p.initialEnergy,0,1,this.energy)};
      this.goalSerial=Math.max(this.goalSerial,this.activeGoal.id);
    }
    // Resume the unfinished plan step from the saved location, not a fictitious completed action.
    this.emit("resumed",{age:this.age});return true;
  }
  advanceProject(objectId){
    const mission=this.missions.find(m=>this.activeGoal?.key==="mission:"+m.id+":"+m.stage);if(mission&&mission.stages[mission.stage]===objectId){mission.stage++;if(mission.stage===mission.stages.length){const incident=this.incidents.find(i=>i.id===mission.incident);if(incident){incident.status="resolved";this.maintenance[incident.object]=this.objectMemory[incident.object]?.uses||0;this.inventory.parts=Math.max(0,this.inventory.parts-1);}else if(mission.id.startsWith("report-")){const id=mission.id.slice(7);if(!this.completedReports.includes(id))this.completedReports.push(id);}this.reflection="Completé "+mission.name;this.emit("mission",{description:this.reflection});}return;}
    const match=(this.activeGoal?.key||"").match(/^project:([a-z]+):(\d+)$/);if(!match)return;
    const p=projects.find(p=>p.id===match[1]),state=p&&this.projects[p.id],stage=p?.stages[state?.stage];
    if(!stage||state.stage!==Number(match[2])||stage.object!==objectId||this.age<state.readyAt||this.inventory.parts<(stage.parts||0)||this.inventory.notes<(stage.notes||0))return;
    this.inventory.parts-=stage.parts||0;this.inventory.notes-=stage.notes||0;
    state.stage++;state.readyAt=this.age+(p.stages[state.stage]?.wait||0);
    if(state.stage===p.stages.length){state.completedAt=this.age;this.achievements.push({id:p.id,label:p.name,age:this.age});this.reflection="Terminé un proyecto: "+p.name+". Ahora forma parte de mi historia.";}
    else this.reflection="Avancé en "+p.name+": "+stage.label+".";
    this.emit("milestone",{description:this.reflection});
  }
  addressUser(text){const match=String(text).trim().match(/^(nia(?:-01)?|luma|teo)(?:\s*[, :]\s*|\s+)(.+)$/i);return {id:match?match[1].toLowerCase().replace("-01",""):"nia",text:match?match[2]:String(text)};}
  interpret(text){const result=intent(text,this.reference);if(result?.object)this.reference=result.object;return result;}
  objectReply(id){
    const o=objects.find(o=>o.id===id);if(!o)return "No identifico ese objeto.";
    const req=this.requests[id],m=this.objectMemory[id],loc=places.find(p=>p.id===o.place),fault=this.incidents.find(i=>i.object===id&&i.status==="open");
    let answer=o.name+" está en "+loc.label+". ";
    if(req?.status==="pending")answer+=this.task?.object?.id===id?"Lo estoy utilizando. ":"Todavía tengo pendiente ir a utilizarlo. ";
    else if(req?.status==="completed")answer+="Ya completé tu solicitud. ";
    else if(req)answer+="La solicitud anterior quedó "+(req.status==="interrupted"?"interrumpida":"sin completar")+(req.reason?": "+req.reason:"")+". ";
    answer+=m?"Lo he utilizado "+m.uses+" veces; el último uso cambió mi estado en "+Math.round(m.effect*100)+" puntos. ":"Aún no lo he utilizado. ";
    if(fault)answer+="Actualmente tiene una avería pendiente de reparación. ";
    return answer.trim();
  }
  stationOwner(id){if(id==="workbench"&&(this.activeGoal?.key.startsWith("order:")||this.activeGoal?.key.startsWith("build:")&&this.buildingFor("nia")?.stage===1)||this.task?.object?.id===id||this.activeGoal?.steps.slice(this.activeGoal.cursor).some(s=>s.object===id)||id==="book"&&this.activeGoal?.key==="hobby:study")return "nia";return this.residents.find(p=>p.activity===(id==="water"?"drink":id)||id==="workbench"&&(p.activity==="order"||p.activity==="build"&&this.buildingFor(p.id)?.stage===1)||id==="book"&&p.activity==="hobby"&&p.hobby==="study")?.id||null;}
  canReserve(id,actor="nia"){const owner=this.stationOwner(id);return !owner||owner===actor;}
  farmAction(id){
    const f=this.farm,p=f.plots.find(p=>p.id===id);
    if(p)return p.stage==="empty"?(f.seeds>0?"Sembrar":null):p.stage==="ready"?"Cosechar":p.water<.40?"Regar":null;
    if(id==="kitchen")return f.produce>=2?"Cocinar":null;
    if(id==="meal")return f.meals>0||f.produce>0?"Comer":null;
    if(id==="seat")return "Sentarse";
    if(id==="bunk")return "Dormir";
    if(id==="seeds")return f.seeds<2?"Recoger semillas de reserva":null;
    if(id==="wash")return "Asearse";if(id==="laundry")return "Lavar ropa";if(id==="tv")return "Ver televisión";
    return null;
  }
  // Resident-authored comparative projects use a bounded grammar, not a fixed quest list.
  creativeIdeas(id){
    if(!inhabitants.includes(id)||!this.society.enabled||!this.communityEnabled||!this.socialComfort(id))return [];
    const a=this.socialActor(id),m=this.lifeMind(id),c=m.cognition,known=creativeSites.filter(k=>a.visits[k]>0||id==="nia"&&this.siteMemory[k]?.observations||objects.some(o=>o.place===k&&this.beliefAt(id,o.id)?.confidence>.3));
    const here=creativeSites.filter(k=>Math.hypot(places.find(p=>p.id===k).x-a.position.x,places.find(p=>p.id===k).z-a.position.z)<3);
    const seeds=[...new Set([...known,...here])];if(!seeds.length)return [];
    const previous=this.society.creative,out=[];
    for(const first of seeds)for(const second of creativeSites){
      if(first===second)continue;
      const p=places.find(p=>p.id===first),q=places.find(p=>p.id===second);
      if(!route(p,q)||!route(a.position,p))continue;
      for(const metric of creativeMetrics){
        const signature=metric+":"+[first,second].sort().join(":");
        if(previous.some(x=>x.signature===signature))continue;
        const confidence=known.includes(second)?.15:0,novelty=known.includes(second)?0:.20;
        const interest=metric==="access"?c.values.craft:c.values.study;
        const evidence=objects.filter(o=>o.place===first||o.place===second).length;
        const score=.35*interest+.25*c.traits.curiosity+.2*c.traits.creativity+confidence+novelty+.04*Math.min(3,evidence)-.009*Math.hypot(p.x-a.position.x,p.z-a.position.z);
        out.push({first,second,metric,signature,score,question:metric==="access"?"¿Qué lugar tiene un recorrido más corto desde el centro: "+p.label+" o "+q.label+"?":"¿Dónde hay más estaciones de uso disponibles: "+p.label+" o "+q.label+"?"});
      }
    }
    return out.sort((a,b)=>b.score-a.score||a.signature.localeCompare(b.signature)).slice(0,6);
  }
  proposeCreative(id,idea){
    const c=this.society;
    if(!this.farmEnabled||!this.community.projects.every(p=>p.done)||c.creative.some(p=>p.status==="active")||c.creative.length>=24)return null;
    const options=this.creativeIdeas(id),choice=options.find(x=>x.signature===idea?.signature);
    if(!choice)return null;
    const others=inhabitants.filter(x=>x!==id).sort((a,b)=>this.lifeMind(b).cognition.values.study-this.lifeMind(a).cognition.values.study||a.localeCompare(b));
    const reviewer=others[0],publisher=others[1];
    // Agreement is an individual evaluation, not a fabricated conversation.
    const review=this.lifeMind(reviewer).cognition,trust=this.relation(id,reviewer)?.trust??.5;
    const approved=this.socialComfort(reviewer)&&review.values.study+.25*trust+.25*review.traits.curiosity>=.50;
    if(!approved)return null;
    const p={id:"creative-"+(++c.creativeSerial),signature:choice.signature,author:id,reviewer,publisher,first:choice.first,second:choice.second,metric:choice.metric,question:choice.question,created:this.age,updated:this.age,stage:0,status:"active",samples:[],result:null,approval:"Acepté contrastar la hipótesis: interés por aprender y confianza suficiente."};
    c.creative.push(p);
    this.rememberLife(id,"project","Propuse: "+p.question);
    this.rememberLife(reviewer,"social","Acepté contrastar la propuesta de "+id+": "+p.question);
    this.emit("mission",{description:id+" propuso una investigación: "+p.question});
    return p;
  }
  tickCreative(){
    const c=this.society,p=c.creative.find(x=>x.status==="active");
    if(p&&this.age-p.updated>900){p.status="expired";this.rememberLife(p.author,"project","Aplacé una investigación por falta de progreso: "+p.question);this.learnOutcome(p.author,"creative:"+p.metric,false,"Proyecto sin progreso");}
    if(this.age<c.nextCreative)return;
    c.nextCreative=this.age+150;
    if(c.creative.some(x=>x.status==="active")||!this.community.projects.every(x=>x.done))return;
    // Rotate authors, then evaluate their individually generated alternatives.
    const ordered=inhabitants.slice().sort((a,b)=>c.creative.filter(p=>p.author===a).length-c.creative.filter(p=>p.author===b).length||a.localeCompare(b));
    for(const id of ordered){if(this.supplyFor(id)||this.orderFor(id)||this.buildingFor(id))continue;const idea=this.creativeIdeas(id)[0];if(idea&&this.proposeCreative(id,idea))break;}
  }
  creativeJob(id){
    if(!this.society.enabled||!this.farmEnabled||!this.socialComfort(id))return null;
    const p=this.society.creative.find(x=>x.status==="active");
    if(!p||[p.author,p.reviewer,p.publisher][p.stage]!==id)return null;
    const site=[p.first,p.second,"biblioteca"][p.stage];
    if(!this.siteAvailable(id,site)||!route(this.socialPosition(id),places.find(x=>x.id===site)))return null;
    return {project:p.id,stage:p.stage,site,label:["Obtener primera medición","Contrastar con otra medición","Publicar conclusión"][p.stage]};
  }
  creativeStep(id,project,stage){
    const job=this.creativeJob(id);
    if(!job||job.project!==project||job.stage!==stage)return false;
    const p=this.society.creative.find(x=>x.id===project),loc=places.find(x=>x.id===job.site),pos=this.socialPosition(id);
    if(Math.hypot(pos.x-loc.x,pos.z-loc.z)>.25)return false;
    if(stage<2){
      let value;
      if(p.metric==="access"){
        const origin=places.find(x=>x.id==="centro"),path=route(origin,loc);
        if(!path)return false;
        value=0;let prev=origin;for(const point of path){value+=Math.hypot(point.x-prev.x,point.z-prev.z);prev=point;}
        value=Math.round(value*100)/100;
      }else{
        value=objects.filter(o=>o.place===loc.id).filter(o=>{const state=this.stationState(o.id);return state.condition!=="averiado"&&(!state.owner||state.owner===id)&&(!o.farm||!!state.action);}).length;
      }
      p.samples.push({actor:id,site:job.site,value,age:this.age});
      this.rememberLife(id,"learning","Medí "+loc.label+": "+value+(p.metric==="access"?" unidades de recorrido":" estaciones disponibles"),"study");
    }else{
      if(p.samples.length!==2)return false;
      const [a,b]=p.samples,unit=p.metric==="access"?" unidades de recorrido":" estaciones disponibles";
      const result=places.find(x=>x.id===a.site).label+": "+a.value+unit+"; "+places.find(x=>x.id===b.site).label+": "+b.value+unit+". "+(a.value===b.value?"Sin diferencia en estas mediciones.":p.metric==="access"?(a.value<b.value?a.site:b.site)+" tiene el recorrido más corto.":(a.value>b.value?a.site:b.site)+" tenía más estaciones disponibles al observar.");
      p.result=result;p.status="done";
      for(const actor of [p.author,p.reviewer,p.publisher]){this.know(actor,"Estudio "+p.id+": "+result);this.rememberLife(actor,"project","Concluimos "+p.question+" "+result);this.learnOutcome(actor,"creative:"+p.metric,true,"Estudio publicado con dos mediciones");}
      this.society.knowledge++;
      this.emit("milestone",{description:"Investigación publicada: "+result});
    }
    p.stage++;p.updated=this.age;return true;
  }
  restoreCreative(old){
    if(!old)return;
    const c=this.society,seen=new Set(),signatures=new Set();
    for(const p of (Array.isArray(old.creative)?old.creative:[]).slice(0,24)){
      if(!p||!/^creative-[1-9]\d{0,8}$/.test(p.id)||seen.has(p.id)||!creativeMetrics.includes(p.metric)||!creativeSites.includes(p.first)||!creativeSites.includes(p.second)||p.first===p.second||new Set([p.author,p.reviewer,p.publisher]).size!==3||![p.author,p.reviewer,p.publisher].every(x=>inhabitants.includes(x))||!Number.isInteger(p.stage)||p.stage<0||p.stage>3||!["active","done","expired"].includes(p.status)||(p.status==="done")!==(p.stage===3)||p.status==="active"&&c.creative.some(x=>x.status==="active"))continue;
      const signature=p.metric+":"+[p.first,p.second].sort().join(":");if(signatures.has(signature))continue;
      const age=v=>Number.isFinite(v)?clamp(v,0,this.age):0;
      const samples=Array.isArray(p.samples)?p.samples:[];
      if(samples.length!==Math.min(2,p.stage)||!samples.every((s,i)=>s&&s.actor===[p.author,p.reviewer][i]&&s.site===[p.first,p.second][i]&&Number.isFinite(s.value)&&s.value>=0&&s.value<=200))continue;
      if(p.status==="done"&&typeof p.result!=="string")continue;
      seen.add(p.id);signatures.add(signature);
      c.creative.push({id:p.id,signature,author:p.author,reviewer:p.reviewer,publisher:p.publisher,first:p.first,second:p.second,metric:p.metric,question:String(p.question||"").slice(0,200),created:age(p.created),updated:age(p.updated),stage:p.stage,status:p.status,samples:samples.map(s=>({actor:s.actor,site:s.site,value:s.value,age:age(s.age)})),result:p.status==="done"?p.result.slice(0,300):null,approval:String(p.approval||"").slice(0,160)});
    }
    c.creativeSerial=Math.max(0,...c.creative.map(p=>Number(p.id.slice(9))));
    c.nextCreative=Number.isFinite(old.nextCreative)?clamp(old.nextCreative,this.age,this.age+150):this.age+150;
  }
  modularBlueprint(id){const b=this.society.buildings.find(x=>x.id===id);return modularDesigns.find(d=>d.id===b?.design)||null;}
  modularOptions(id){
    if(!inhabitants.includes(id)||!this.socialComfort(id))return [];
    const a=this.socialActor(id),m=this.lifeMind(id),n=id==="nia"?a.needs:a,c=this.society,out=[];
    const needs={fatigue:n.fatigue,boredom:n.boredom,purpose:id==="nia"?n.purpose:1-m.comfort};
    for(const lot of modularLots){
      if(c.buildings.some(b=>b.id===lot.id)||!this.siteAvailable(id,lot.site))continue;
      const site=places.find(p=>p.id===lot.site);
      if(!route(a.position,site)||!route(site,places.find(p=>p.id==="taller")))continue;
      for(const d of modularDesigns){
        if(c.materials<d.cost||c.buildings.some(b=>b.design===d.id))continue;
        const interest=d.id==="garden"?m.cognition.values.garden:d.id==="study"?m.cognition.values.study:m.comfort<.6?.8:.4;
        const score=.55*(needs[d.need]||0)+.25*interest+.12*m.cognition.traits.creativity+.08*m.cognition.traits.cooperation-.003*Math.hypot(a.position.x-site.x,a.position.z-site.z);
        out.push({lot:lot.id,design:d.id,score,cost:d.cost,reason:"Necesidad "+d.need+" · preferencia individual"});
      }
    }
    return out.sort((a,b)=>b.score-a.score||a.lot.localeCompare(b.lot)||a.design.localeCompare(b.design));
  }
  proposeModular(){
    const c=this.society;
    if(c.buildings.some(b=>b.stage<3)||!this.community.projects.every(p=>p.done)||c.buildings.filter(b=>b.stage===3&&!modularLots.some(f=>f.id===b.id)).length<3)return null;
    const candidates=inhabitants.filter(id=>!this.supplyFor(id)&&!this.orderFor(id)).flatMap(id=>this.modularOptions(id).map(o=>({...o,author:id}))).sort((a,b)=>b.score-a.score||a.author.localeCompare(b.author));
    for(const choice of candidates){
      if(choice.score<.26)continue;
      const others=inhabitants.filter(id=>id!==choice.author).sort((a,b)=>this.lifeMind(b).skills.craft-this.lifeMind(a).skills.craft||a.localeCompare(b));
      if(!others.every(id=>this.socialComfort(id)&&this.lifeMind(id).cognition.traits.cooperation+.25*(this.relation(id,choice.author)?.trust??.5)>.42))continue;
      const d=modularDesigns.find(x=>x.id===choice.design),team=[choice.author,...others];
      const b={id:choice.lot,design:d.id,author:choice.author,team,contributions:[],actor:team[0],stage:0,created:this.age,spent:0,reason:choice.reason+" · "+d.name};
      c.buildings.push(b);this.rememberLife(choice.author,"project","Diseñé una propuesta: "+d.name);for(const id of others)this.rememberLife(id,"social","Acepté colaborar en "+d.name);
      this.emit("mission",{description:choice.author+" propuso "+d.name+" · "+d.cost+" materiales"});return b;
    }
    return null;
  }
  restoreModular(old){
    const c=this.society;
    c.buildings=c.buildings.filter(b=>{
      const lot=modularLots.find(f=>f.id===b.id);if(!lot)return true;
      const raw=old?.buildings?.find(x=>x.id===b.id),d=modularDesigns.find(x=>x.id===raw?.design);
      if(!d||!Array.isArray(raw.team)||raw.team.length!==3||new Set(raw.team).size!==3||!raw.team.every(id=>inhabitants.includes(id))||raw.author!==raw.team[0])return false;
      const contributions=Array.isArray(raw.contributions)?raw.contributions:[];
      if(contributions.length!==b.stage||!contributions.every((x,i)=>x&&x.stage===i&&inhabitants.includes(x.actor)))return false;
      b.design=d.id;b.author=raw.author;b.team=[...raw.team];b.contributions=contributions.map(x=>({stage:x.stage,actor:x.actor}));
      b.spent=b.stage>=2?d.cost:0;return true;
    });
  }
  facilityBuilt(id){return this.society.buildings.some(b=>b.id===id&&b.stage===3);}
  buildingFor(id){return this.society.buildings.find(b=>b.actor===id&&b.stage<3)||null;}
  constructionSite(b){return b.stage===1?"taller":facilities.find(f=>f.id===b.id).site;}
  proposeBuilding(){const c=this.society;if(c.buildings.some(b=>b.stage<3)||!this.community.projects.every(p=>p.done)||c.materials<3)return null;
    const strain=inhabitants.map(id=>{const a=this.socialActor(id);return id==="nia"?a.needs:a;});
    const options=facilities.filter(f=>!f.modular&&!c.buildings.some(b=>b.id===f.id)).map(f=>({f,score:f.need==="shelter"?(c.weather.type==="Lluvia"?.8:c.weather.temperature<15?.65:0):f.need==="materials"?Math.min(1,c.deliveries/5):strain.reduce((sum,n)=>sum+n[f.need],0)/3}));
    const choice=options.filter(o=>o.score>=.27&&c.materials>=o.f.cost).sort((a,b)=>b.score-a.score)[0];if(!choice)return this.proposeModular();
    const actor=inhabitants.filter(id=>this.socialComfort(id)&&!this.supplyFor(id)&&!this.orderFor(id)).sort((a,b)=>this.lifeMind(b).skills.craft-this.lifeMind(a).skills.craft)[0];if(!actor)return null;
    const b={id:choice.f.id,actor,stage:0,created:this.age,reason:choice.f.need==="shelter"?"Disponer de un refugio para descansar cuando cambia el clima":choice.f.need==="materials"?"Aumentar la capacidad de almacenamiento":choice.f.need==="fatigue"?"Crear otro espacio de descanso":"Disponer de otro espacio de lectura y ocio",spent:0};c.buildings.push(b);this.emit("mission",{description:"Nuevo proyecto: "+choice.f.name+" · "+b.reason});return b;}
  buildStep(id){const b=this.buildingFor(id);if(!b||!this.socialComfort(id))return false;const f=facilities.find(f=>f.id===b.id),loc=places.find(p=>p.id===this.constructionSite(b)),pos=this.socialPosition(id);if(Math.hypot(pos.x-loc.x,pos.z-loc.z)>.25)return false;
    if(b.stage===0&&!route(loc,places.find(p=>p.id==="centro")))return false;
    const design=f.modular?this.modularBlueprint(f.id):null;if(f.modular&&!design)return false;
    const cost=design?.cost??f.cost,name=design?.name??f.name;
    if(b.stage===1){if(this.society.materials<cost)return false;this.society.materials-=cost;b.spent=cost;}
    const stage=b.stage,verb=["Diseñé","Fabriqué","Instalé"][stage];b.stage++;
    this.rememberLife(id,"project",verb+" "+name,"craft",b.stage===3?3:0);
    if(design){b.contributions.push({stage,actor:id});if(b.stage<3){b.actor=b.team[b.stage];b.created=this.age;}else{for(const member of b.team){this.know(member,"Construcción modular: "+name);this.learnOutcome(member,"modular:"+design.id,true,"Proyecto instalado");}}}
    if(b.stage===3){this.know(id,"Construcción: "+name);this.emit("milestone",{description:id+" terminó "+name});}return true;}
  facilityOwner(key){if(this.activeGoal?.key==="facility:"+key)return "nia";return this.residents.find(p=>p.activity==="facility"&&p.facilityTarget===key)?.id||null;}
  facilityChoice(id){const a=this.socialActor(id),n=id==="nia"?a.needs:a;if((n.fatigue>.4||n.boredom>.5)&&this.facilityBuilt("shelter")&&(!this.facilityOwner("shelter")||this.facilityOwner("shelter")===id)&&(this.society.weather.type==="Lluvia"||this.society.weather.temperature<15))return facilities.find(f=>f.id==="shelter");if(n.fatigue>.43&&this.facilityBuilt("restGarden")&&(!this.facilityOwner("restGarden")||this.facilityOwner("restGarden")===id))return facilities[0];if(n.boredom>.45&&this.facilityBuilt("reading")&&(!this.facilityOwner("reading")||this.facilityOwner("reading")===id))return facilities[1];return modularLots.find(f=>{const d=this.modularBlueprint(f.id);return this.facilityBuilt(f.id)&&d&&(!this.facilityOwner(f.id)||this.facilityOwner(f.id)===id)&&(d.id==="rest"?n.fatigue>.32:d.id==="study"?n.boredom>.35:id==="nia"?n.purpose>.42:n.boredom>.40);})||null;}
  useFacility(id,key){const f=facilities.find(f=>f.id===key),a=this.socialActor(id);if(!f||!this.facilityBuilt(key)||key==="storage"||!a||this.facilityOwner(key)&&this.facilityOwner(key)!==id)return false;const p=this.socialPosition(id),loc=places.find(p=>p.id===f.site);if(Math.hypot(p.x-loc.x,p.z-loc.z)>.25)return false;const n=id==="nia"?a.needs:a;if(f.modular){const d=this.modularBlueprint(key);if(!d)return false;if(d.id==="rest"){n.fatigue=clamp(n.fatigue-.28,0,1);a.energy=clamp(a.energy+.18,0,1);}else if(d.id==="study"){n.boredom=clamp(n.boredom-.35,0,1);this.rememberLife(id,"leisure","Estudié en "+d.name,"study");}else{n.boredom=clamp(n.boredom-.30,0,1);if(id==="nia")n.purpose=clamp(n.purpose-.25,0,1);this.rememberLife(id,"leisure","Cuidé las plantas de "+d.name,"gardening");}}else if(key==="restGarden"||key==="shelter"){if(key==="shelter"){n.boredom=clamp(n.boredom-.2,0,1);this.lifeMind(id).comfort=clamp(this.lifeMind(id).comfort+.18,0,1);}n.fatigue=clamp(n.fatigue-.32,0,1);a.energy=clamp(a.energy+.2,0,1);}else {n.boredom=clamp(n.boredom-.4,0,1);this.rememberLife(id,"leisure","Leí en la nueva mesa","study");}this.society.facilityUses[key]=(this.society.facilityUses[key]||0)+1;return true;}
  supplyFor(id){const q=this.society.supply;return q?.actor===id?q:null;}
  proposeSupply(){const c=this.society;if(c.supply||c.rawWood<1||this.age-c.lastSupply<90||c.materials>=(this.facilityBuilt("storage")?20:14))return null;const actors=inhabitants.filter(id=>this.socialComfort(id)&&(c.materials<5||this.lifeMind(id).credits<4)).sort((a,b)=>this.lifeMind(a).credits-this.lifeMind(b).credits||this.lifeMind(b).skills.gardening-this.lifeMind(a).skills.gardening);if(!actors.length)return null;c.supply={actor:actors[0],stage:"gather",created:this.age};return c.supply;}
  supplyStep(id){const c=this.society,q=this.supplyFor(id);if(!q||!this.socialComfort(id))return false;const site=q.stage==="gather"?"huerto":"almacen",loc=places.find(p=>p.id===site),p=this.socialPosition(id);if(Math.hypot(p.x-loc.x,p.z-loc.z)>.25)return false;if(q.stage==="gather"){if(c.rawWood<1)return false;c.rawWood--;q.stage="deliver";this.rememberLife(id,"project","Recogí madera caída en el jardín","gardening");return true;}if(c.materials>28)return false;c.materials+=2;c.deliveries++;c.lastSupply=this.age;c.supply=null;this.rememberLife(id,"project","Entregué madera en el almacén","craft",3);this.know(id,"Recolección y almacenamiento de madera");this.emit("milestone",{description:id+" entregó dos unidades de material al almacén"});return true;}
  initiativeTopic(id){const c=this.society,m=this.lifeMind(id),q=this.supplyFor(id),order=this.orderFor(id),topics=[];if(q)topics.push(["supply:"+q.stage,q.stage==="gather"?"Voy a recoger madera para el taller.":"Tengo madera que llevar al almacén."]);if(order)topics.push(["order:"+order.id,"Me han encargado fabricar "+decorGoods[order.good].label+". Quiero terminarlo cuando tenga energía."]);if(this.farm.meals+this.farm.produce<5)topics.push(["food","Nos queda poca comida. Voy a intentar ayudar con el abastecimiento."]);if(m.lastMeal)topics.push(["meal:"+m.lastMeal,"Hoy comí "+m.lastMeal+". ¿Qué tipo de comida te gusta?"]);const fact=m.knowledge.at(-1);if(fact)topics.push(["fact:"+fact,"He aprendido algo nuevo: "+fact+"."]);const recent=m.memories.filter(e=>e.type==="project").at(-1);if(recent)topics.push(["project:"+recent.text,recent.text+"."]);const hobby=this.chooseHobby(id);if(hobby)topics.push(["hobby:"+hobby,"Me apetece "+({music:"escuchar música",study:"leer un rato",garden:"cuidar el jardín"})[hobby]+". ¿Qué sueles hacer en tu tiempo libre?"]);return topics.find(([key])=>key!==c.initiativeKeys[id]&&!c.initiatives.slice(-8).some(e=>e.actor===id&&e.text===topics.find(x=>x[0]===key)?.[1]))||null;}
  marketPrice(key){const g=decorGoods[key];if(!g)return null;return Math.max(2,g.price+(this.society.market[key]===1?1:this.society.market[key]===0?2:0));}
  openOrder(){const c=this.society;if(c.orders.some(o=>o.status==="open")||c.materials<1||c.treasury<2)return null;const demand=Object.keys(decorGoods).filter(k=>c.market[k]<2&&inhabitants.some(id=>!this.lifeMind(id).decor.includes(k))).sort((a,b)=>c.market[a]-c.market[b]);if(!demand.length)return null;const good=demand[0],actors=inhabitants.filter(id=>this.socialComfort(id)).sort((a,b)=>this.lifeMind(b).skills.craft-this.lifeMind(a).skills.craft||this.lifeMind(a).credits-this.lifeMind(b).credits);if(!actors.length)return null;const order={id:"order-"+Math.floor(this.age*10),good,actor:actors[0],status:"open",created:this.age,finished:null};if(c.orders.length>=32)c.orders.shift();c.orders.push(order);this.emit("mission",{description:"Encargo: fabricar "+decorGoods[good].label+" para reponer existencias"});return order;}
  orderFor(id){return this.society.orders.find(o=>o.actor===id&&o.status==="open")||null;}
  fulfillOrder(id,orderId){const c=this.society,o=c.orders.find(x=>x.id===orderId&&x.actor===id&&x.status==="open"),loc=places.find(p=>p.id==="taller"),p=this.socialPosition(id);if(!o||c.materials<1||c.treasury<2||!this.socialComfort(id)||Math.hypot(p.x-loc.x,p.z-loc.z)>.25)return false;c.materials--;c.treasury-=2;c.market[o.good]++;o.status="done";o.finished=this.age;const m=this.lifeMind(id);m.credits+=2;this.recordTrade(id,o.good,2,"wage");this.rememberLife(id,"project","Fabriqué "+decorGoods[o.good].label+" para el mercado","craft");this.know(id,"Fabricación: "+decorGoods[o.good].label);if(c.materials>0&&m.credits>=1&&m.decor.includes(o.good)&&inhabitants.some(k=>k!==id&&!this.lifeMind(k).decor.includes(o.good))&&!m.stock[o.good]){c.materials--;m.credits--;c.treasury++;m.stock[o.good]=1;this.recordTrade(id,o.good,1,"materials");this.rememberLife(id,"project","Fabriqué una unidad adicional para vender","craft");}this.emit("milestone",{description:id+" repuso "+decorGoods[o.good].label+" en el mercado"});return true;}
  buyStock(id,key){const c=this.society,m=this.lifeMind(id),price=this.marketPrice(key);if(!m||price===null||!c.market[key]||m.credits<price||m.stock[key]>=10)return false;m.credits-=price;c.treasury+=price;c.market[key]--;m.stock[key]=(m.stock[key]||0)+1;this.recordTrade(id,key,price,"purchase");return true;}
  tradeGoods(from,to,key,price){const a=this.lifeMind(from),b=this.lifeMind(to),p=this.socialPosition(from),q=this.socialPosition(to);if(from===to||!a||!b||!Object.hasOwn(decorGoods,key)||!Number.isInteger(price)||price<1||price>decorGoods[key].price+2||!a.stock[key]||b.credits<price||(b.stock[key]||0)>=10||Math.hypot(p.x-q.x,p.z-q.z)>1.8||!clear(p,q,0))return false;a.stock[key]--;b.stock[key]=(b.stock[key]||0)+1;a.credits+=price;b.credits-=price;this.society.trades++;this.recordTrade(from,key,price,"sale");this.recordTrade(to,key,price,"peer-buy");this.rememberLife(from,"social","Vendí "+decorGoods[key].label+" a "+to);this.rememberLife(to,"social","Compré "+decorGoods[key].label+" a "+from);return true;}
  negotiateTrade(a,b){for(const [seller,buyer] of [[a,b],[b,a]]){const m=this.lifeMind(seller),n=this.lifeMind(buyer),key=Object.keys(decorGoods).find(k=>m.stock[k]>0&&!n.decor.includes(k)&&!n.stock[k]&&n.credits>=decorGoods[k].price-1);if(key&&this.tradeGoods(seller,buyer,key,decorGoods[key].price-1)){this.saySocial(seller,"Te vendí "+decorGoods[key].label+".");return true;}}return false;}
  stationState(id){const o=objects.find(o=>o.id===id);if(!o)return null;const p=places.find(p=>p.id===o.place),owner=this.stationOwner(id),fault=this.incidents.some(i=>i.object===id&&i.status==="open");return {id,approach:{x:p.x,z:p.z},capacity:1,owner,action:o.farm?this.farmAction(id):o.type,condition:fault?"averiado":"operativo",duration:o.duration};}
  suggestResident(id,object){const o=objects.find(o=>o.id===object);if(!["luma","teo"].includes(id)||!o||(!o.farm&&object!=="water"))return "Esa acción todavía no está disponible para mí.";
    if(!this.farmEnabled)return "Todavía no tengo acceso a las estaciones de vida.";if(o.farm&&!this.farmAction(object))return "Ahora no puedo utilizar "+o.name+": el estado o los recursos no lo permiten.";const old=this.society.suggestions[id];if(old&&["pending","active"].includes(old.status))return "Ya tengo una sugerencia pendiente: "+objects.find(o=>o.id===old.object).name+".";
    this.society.suggestions[id]={object,status:"pending",created:this.age,reason:"Sugerencia del jugador"};return "Tendré en cuenta tu sugerencia de usar "+o.name+". La atenderé si mis necesidades y la estación lo permiten.";
  }
  finishSuggestion(id,status,reason){const p=this.society.suggestions[id];if(!p||p.status!=="active")return;p.status=status;p.reason=reason;this.rememberLife(id,"user","Sugerencia: "+reason);this.emit("resident-request",{actor:id,description:reason});}
  trySuggestion(person){const req=this.society.suggestions[person.id];if(!req||req.status!=="pending"||!this.socialComfort(person.id))return false;const o=objects.find(o=>o.id===req.object);if(!o||o.farm&&!this.farmAction(o.id)){req.status="failed";req.reason="Los recursos o el estado cambiaron";return false;}const loc=places.find(p=>p.id===o.place);if(!this.canReserve(o.id,person.id)||!this.siteAvailable(person.id,loc.id))return false;const path=route(person.position,loc);if(!path)return false;person.activity=o.id==="water"?"drink":o.id;person.farmVerb=this.farmAction(o.id);person.goal=loc.id;person.path=path;person.actionUntil=this.age+o.duration;person.next=this.age+2;req.status="active";return true;}
  profession(id){const entries=Object.entries(this.lifeMind(id).skills).sort((a,b)=>b[1]-a[1]);return entries[0][1]<3?"Aprendiz":skillNames[entries[0][0]];}
  recordTrade(actor,item,amount,type){const ledger=this.society.ledger;ledger.push({actor,item,amount,type,age:this.age});if(ledger.length>100)ledger.shift();}
  know(id,fact){const m=this.lifeMind(id);if(!m||!fact||m.knowledge.includes(fact))return false;m.knowledge.push(String(fact).slice(0,120));if(m.knowledge.length>40)m.knowledge.shift();return true;}
  teach(from,to){const a=this.lifeMind(from),b=this.lifeMind(to);const fact=a.knowledge.find(k=>!b.knowledge.includes(k));if(!fact)return null;this.know(to,fact);this.rememberLife(to,"learning","Aprendí de "+from+": "+fact,"study");this.rememberLife(from,"social","Enseñé a "+to+": "+fact,"social");this.society.knowledge++;return fact;}
  weatherState(){const day=this.dayState().number-1,season=["Primavera","Verano","Otoño","Invierno"][Math.floor(day/7)%4],roll=((day*37+11)%100)/100,type=roll<.28?"Lluvia":roll<.48?"Nublado":"Despejado";return {day,season,type,temperature:({Primavera:23,Verano:30,Otoño:18,Invierno:10})[season]-(type==="Lluvia"?4:0)};}
  tickSociety(dt,context){const c=this.society;c.weather=this.weatherState();if(c.rawDay!==c.weather.day){if(c.rawDay>=0)c.rawWood=Math.min(8,c.rawWood+3);c.rawDay=c.weather.day;}for(const b of c.buildings)if(b.stage<3&&this.age-b.created>300&&!this.socialComfort(b.actor)){const other=inhabitants.find(id=>id!==b.actor&&this.socialComfort(id)&&!this.supplyFor(id)&&!this.orderFor(id));if(other){b.actor=other;b.created=this.age;}}if(c.supply?.stage==="gather"&&this.age-c.supply.created>240){c.supply=null;c.lastSupply=this.age;}this.proposeSupply();if(this.age>=c.nextBuild){c.nextBuild=this.age+90;this.proposeBuilding();}if(this.age>=c.nextOrder){c.nextOrder=this.age+60;this.openOrder();}if(context.autonomous!==false)this.tickCreative();for(const o of c.orders)if(o.status==="open"&&this.age-o.created>180){const candidates=inhabitants.filter(id=>id!==o.actor&&this.socialComfort(id));if(candidates.length){o.actor=candidates.sort((a,b)=>this.lifeMind(b).skills.craft-this.lifeMind(a).skills.craft)[0];o.created=this.age;}}for(const p of Object.values(c.suggestions))if(p.status==="pending"&&this.age-p.created>240){p.status="expired";p.reason="No hubo oportunidad de atenderla";}for(const id of inhabitants){const a=this.socialActor(id),n=id==="nia"?a.needs:a,m=this.lifeMind(id),strain=Math.max(n.hunger,n.thirst,n.fatigue),rest=id==="nia"?this.task?.object?.type==="sleep":(a.activity===a.home||a.activity==="bunk")&&!a.path.length;this.tickCognition(id,dt,rest);m.health=clamp(m.health+dt*(strain>.8?-.0004:.00012),0,1);m.stress=clamp(m.stress+dt*(strain>.7?.0008:rest?-.004:-.00025),0,1);m.comfort=clamp(m.comfort+dt*(rest?.004:-.0001*(1+n.hygiene)),0,1);}
    if(this.age>=c.nextInitiative&&!context.busy&&!context.attentive&&this.age-c.lastUserAt>90){const candidates=inhabitants.filter(id=>this.socialComfort(id)&&this.socialNeed(id)>.35&&(id==="nia"?!this.task:!this.socialActor(id).activity&&!this.socialActor(id).path.length));if(candidates.length){const id=candidates.sort((a,b)=>this.socialNeed(b)-this.socialNeed(a)).find(id=>this.initiativeTopic(id));if(!id){c.nextInitiative=this.age+60;return;}const [key,line]=this.initiativeTopic(id);c.initiativeKeys[id]=key;c.initiatives.push({actor:id,text:line,age:this.age});if(c.initiatives.length>24)c.initiatives.shift();this.emit("resident-initiative",{actor:id,description:line});c.nextInitiative=this.age+240;}else c.nextInitiative=this.age+15;}}
  residentReply(id,text){const m=this.lifeMind(id),a=this.socialActor(id);if(!m||!a)return null;const q=norm(text),u=m.relationships.user;u.turns++;u.lastTopic=q.slice(0,120);this.society.lastUserAt=this.age;let reply;const command=intent(text);if(id!=="nia"&&command?.kind==="interact")reply=this.suggestResident(id,command.object);else if(/(?:ya lo hiciste|ya la usaste|como va mi sugerencia|que paso con mi solicitud)/.test(q)){const req=this.society.suggestions[id];reply=req?"Mi solicitud de "+objects.find(o=>o.id===req.object).name+": "+({pending:"pendiente",active:"en curso",completed:"completada",failed:"no pude completarla",expired:"aplazada definitivamente"})[req.status]+". "+req.reason:"No tengo una solicitud registrada.";}else if(/clima|lluvia|temperatura|estacion del ano/.test(q)){const weather=this.weatherState();reply="Es "+weather.season.toLowerCase()+", "+weather.type.toLowerCase()+", con "+weather.temperature+" grados.";}else if(/gracias|bien hecho/.test(q)){u.trust=clamp(u.trust+.035,0,1);reply="Gracias. Me alegra que hayas notado mi trabajo.";}else if(/\b(recuerdas|recuerdos|recuerdo)\b/.test(q)){const records=this.recallLife(id,q);reply=records.length?records.map(e=>e.text).join(". "):"No encuentro un recuerdo relacionado.";}else if(/investigacion|proyecto creativo|estudio propio/.test(q)){const p=this.society.creative.slice().reverse().find(p=>[p.author,p.reviewer,p.publisher].includes(id));reply=p?p.question+" · "+(p.result||["Obteniendo medición inicial","Contrastando los datos","Preparando publicación"][p.stage]||"Sin conclusión")+". Estado: "+({active:"en curso",done:"terminado",expired:"aplazado"})[p.status]:"Aún no he participado en una investigación propia.";}else if(/por que decidiste|por que elegiste|razonamiento|como decides|hipotesis/.test(q))reply=this.reasoningReply(id);else if(/aspiracion|meta personal|sueno a futuro|proposito personal/.test(q))reply=this.aspirationText(id);else if(/personalidad|como has cambiado/.test(q)){const traits=m.cognition.traits;reply="Mis experiencias han influido en mi curiosidad ("+Math.round(traits.curiosity*100)+"%) y cooperación ("+Math.round(traits.cooperation*100)+"%). "+(m.cognition.reflections.at(-1)?.text||"Todavía no he consolidado experiencias durante el descanso.");}else if(/credito|dinero|inventario|compr|decor|posees/.test(q))reply="Tengo "+m.credits+" créditos. Mis objetos adquiridos: "+(m.decor.map(k=>decorGoods[k].label).join(", ")||"ninguno")+".";else if(/aprend|profesi|trabaj|habilidad/.test(q))reply="Mi especialidad actual es "+this.profession(id)+". "+(m.knowledge.at(-1)||"Todavía estoy aprendiendo.");else if(/hambre|cans|sed|sientes|salud/.test(q))reply="Ahora estoy "+this.mood(id).toLowerCase()+". Mi energía es "+Math.round(a.energy*100)+"% y mi salud "+Math.round(m.health*100)+"%.";else if(/gustaria hacer|quisieras hacer|quieres hacer|planes para hoy/.test(q)){const supply=this.supplyFor(id),order=this.orderFor(id);reply=supply?(supply.stage==="gather"?"Quiero recoger madera para el taller.":"Quiero llevar la madera al almacén."):order?"Quiero terminar el encargo de "+decorGoods[order.good].label+".":id==="nia"&&this.activeGoal?"Me gustaría "+this.activeGoal.label.toLowerCase()+".": "Me apetece "+({music:"escuchar música",study:"leer",garden:"cuidar el jardín"})[this.chooseHobby(id)||"study"]+", si tengo tiempo.";}else if(/haciendo|haces|planes|objetivo/.test(q))reply=id==="nia"?this.describe():(a.activity?"Estoy realizando "+(objects.find(o=>o.id===a.activity)?.name||a.activity)+".":a.path.length?"Voy hacia "+(places.find(p=>p.id===a.goal)?.label||"otro lugar")+".":"Estoy descansando y eligiendo qué hacer.");else if(/\b(hola|buenas|hey)\b/.test(q))reply="Hola. "+(m.memories.length?"He estado "+(this.profession(id)==="Aprendiz"?"aprendiendo":"trabajando en "+this.profession(id).toLowerCase())+".":"Todavía estoy explorando este lugar.");else reply="No sé responder a eso con precisión. Puedo contarte mis experiencias, planes, necesidades o lo que he aprendido.";this.rememberLife(id,"user","Me dijeron: "+String(text).slice(0,110)+" · Respondí: "+reply.slice(0,100));return reply;}
  lifeMind(id){return this.community.minds[id];}
  observeBelief(id,object,state,source="self"){const c=this.lifeMind(id)?.cognition;if(!c||!objects.some(o=>o.id===object)||typeof state!=="string")return false;const old=c.beliefs[object];if(source!=="self"&&old&&this.age-old.age<30&&old.source==="self")return false;c.beliefs[object]={state:state.slice(0,120),age:this.age,source,confidence:source==="self"?1:.65};return true;}
  beliefAt(id,object){const b=this.lifeMind(id)?.cognition.beliefs[object];return b?{...b,confidence:b.confidence*Math.max(.1,1-(this.age-b.age)/600)}:null;}
  senseResident(id){const pos=this.socialPosition(id);for(const o of objects){const p=places.find(p=>p.id===o.place);if(Math.hypot(pos.x-p.x,pos.z-p.z)>3||!clear(pos,p,0))continue;const state=this.stationState(o.id);this.observeBelief(id,o.id,state.condition==="averiado"?"averiado":state.owner&&state.owner!==id?"ocupado":o.farm&&!state.action?"sin recursos":"disponible");}}
  exchangeBelief(from,to){const c=this.lifeMind(from).cognition,other=this.lifeMind(to).cognition;const entry=Object.entries(c.beliefs).filter(([k,v])=>v.source==="self"&&this.age-v.age<120&&(!other.beliefs[k]||other.beliefs[k].age<v.age)).sort((a,b)=>b[1].age-a[1].age)[0];if(!entry)return false;const [key,b]=entry;if(!this.observeBelief(to,key,b.state,from))return false;other.beliefs[key].age=b.age;return true;}
  learnOutcome(id,key,success,reason){const c=this.lifeMind(id)?.cognition;if(!c||!key||! /^[a-zA-Z0-9:_-]{1,90}$/.test(key))return;const v=c.outcomes[key]||{success:0,failure:0,last:0,reason:""};v[success?"success":"failure"]=Math.min(100,v[success?"success":"failure"]+1);v.last=this.age;v.reason=String(reason).slice(0,160);c.outcomes[key]=v;const keys=Object.keys(c.outcomes);if(keys.length>96)delete c.outcomes[keys.sort((a,b)=>c.outcomes[a].last-c.outcomes[b].last)[0]];}
  beliefBias(id,key){const b=this.beliefAt(id,key);return b&&["averiado","ocupado","sin recursos"].includes(b.state)?-.22*b.confidence:0;}
  experienceBias(id,key){const v=this.lifeMind(id).cognition.outcomes[key];if(!v)return 0;const confidence=Math.min(1,(v.success+v.failure)/4),recency=Math.max(.2,1-(this.age-v.last)/900);return .30*(v.success-v.failure)/(2+v.success+v.failure)*confidence*recency;}
  recordDecision(id,chosen,reason,alternatives=[]){const c=this.lifeMind(id).cognition;c.decisions.push({age:this.age,chosen:String(chosen).slice(0,100),reason:String(reason).slice(0,180),alternatives:alternatives.filter(x=>x.key!==chosen).slice(0,3).map(x=>({key:x.key,score:x.score}))});if(c.decisions.length>20)c.decisions.shift();}
  predictEffect(id,object,baseline){const prev=this.lifeMind(id).cognition.hypotheses.filter(h=>h.object===object).slice(-5);return prev.length?prev.reduce((s,h)=>s+h.observed,0)/prev.length:baseline;}
  testPrediction(id,object,prediction,observed){const c=this.lifeMind(id).cognition;c.hypotheses.push({object,prediction:clamp(prediction,0,1),observed:clamp(observed,0,1),age:this.age});if(c.hypotheses.length>24)c.hypotheses.shift();}
  reasoningReply(id){const c=this.lifeMind(id).cognition,d=c.decisions.at(-1),h=c.hypotheses.at(-1);return (d?"Mi última decisión fue "+d.chosen+": "+d.reason+(d.alternatives.length?". También consideré "+d.alternatives.map(x=>x.key).join(", "):"")+".":"Todavía no tengo una decisión registrada.")+(h?" En mi última comprobación de "+objects.find(o=>o.id===h.object).name+" esperaba "+Math.round(h.prediction*100)+" puntos y observé "+Math.round(h.observed*100)+".":"");}
  aspirationBoost(id,kind){const c=this.lifeMind(id).cognition;return c.aspiration?.status==="active"&&c.aspiration.kind===kind?.28:0;}
  aspirationSkill(kind){return ({craft:"craft",study:"study",garden:"gardening",social:"social"})[kind];}
  reflectLife(id){const m=this.lifeMind(id),c=m.cognition,pending=m.memories.filter(e=>e.seq>c.processed);if(!pending.length)return false;const important=pending.filter(e=>["project","learning","social","conflict","leisure","user"].includes(e.type));for(const e of important){let item=c.archive.find(x=>x.text===e.text&&x.type===e.type);if(item){item.times++;item.age=e.age;item.strength=clamp(item.strength+.1,0,1);}else{c.archive.push({text:e.text,type:e.type,age:e.age,times:1,strength:e.type==="project"||e.type==="learning"?.8:.55});}}
    for(const e of c.archive)if(!important.some(x=>x.text===e.text&&x.type===e.type))e.strength=clamp(e.strength-.012,0,1);c.archive=c.archive.filter(e=>e.strength>.15).sort((a,b)=>b.strength-a.strength||b.age-a.age).slice(0,64);
    const counts=Object.fromEntries(["project","learning","social","conflict","leisure"].map(k=>[k,important.filter(e=>e.type===k).length]));const t=c.traits;t.curiosity=clamp(t.curiosity+.008*Math.min(4,counts.learning)-.003*Math.min(3,counts.conflict),.15,.9);t.creativity=clamp(t.creativity+.006*Math.min(4,counts.project),.15,.9);t.cooperation=clamp(t.cooperation+.006*Math.min(4,counts.social)-.012*Math.min(4,counts.conflict),.15,.9);t.resilience=clamp(t.resilience+.006*Math.min(4,counts.project)-.008*Math.min(4,counts.conflict),.15,.9);
    for(const kind of Object.keys(c.values)){const k=this.aspirationSkill(kind),evidence=important.filter(e=>e.skill===k).length;c.values[kind]=clamp(c.values[kind]+.012*Math.min(evidence,4),.15,.9);}const best=Object.keys(c.values).sort((a,b)=>c.values[b]-c.values[a])[0];if(!c.aspiration||c.aspiration.status==="done"){const baseline=m.skills[this.aspirationSkill(best)];if(baseline<100)c.aspiration={kind:best,baseline,target:Math.min(100,baseline+5),created:this.age,status:"active"};}
    const summary=important.length?"Durante el descanso revisé "+important.length+" experiencias. "+(important.at(-1).text):"Durante el descanso revisé mis actividades cotidianas.";c.reflections.push({age:this.age,text:summary});if(c.reflections.length>20)c.reflections.shift();c.processed=c.serial;c.lastSleep=this.age;return true;}
  tickCognition(id,dt,sleeping){const m=this.lifeMind(id),c=m.cognition;c.sleep=sleeping?c.sleep+dt:0;if(c.sleep>=8&&this.age-c.lastSleep>=90)this.reflectLife(id);const g=c.aspiration;if(g?.status==="active"&&m.skills[this.aspirationSkill(g.kind)]>=g.target){g.status="done";this.rememberLife(id,"project","Alcancé mi meta personal de "+skillNames[this.aspirationSkill(g.kind)].toLowerCase());this.emit("milestone",{description:id+" alcanzó una aspiración personal"});}}
  recallLife(id,query){const m=this.lifeMind(id),terms=norm(query).split(/\W+/).filter(k=>k.length>3&&!["recuerdas","recuerdo","recuerdos","sobre","tienes","alguno","puedes","contarme"].includes(k));const seen=new Set();return [...m.memories.slice().reverse(),...m.cognition.archive].filter(e=>!terms.length||terms.some(k=>norm(e.text).includes(k))).filter(e=>{if(seen.has(e.text))return false;seen.add(e.text);return true;}).slice(0,3);}
  aspirationText(id){const g=this.lifeMind(id).cognition.aspiration;return g?skillNames[this.aspirationSkill(g.kind)]+" · "+Math.min(g.target,this.lifeMind(id).skills[this.aspirationSkill(g.kind)])+"/"+g.target:"Todavía estoy formando una meta personal.";}
  rememberLife(id,type,description,skill=null,credit=0){const m=this.lifeMind(id);if(!m)return; m.memories.push({age:this.age,type,text:String(description).slice(0,240),skill,seq:++m.cognition.serial});if(m.memories.length>80)m.memories.shift();if(skill&&Object.hasOwn(m.skills,skill))m.skills[skill]=Math.min(100,m.skills[skill]+1);m.credits+=Math.max(0,credit);if(this.society.enabled&&credit>0)this.recordTrade(id,skill||type,credit,"earned");}
  mood(id){const a=this.socialActor(id),n=id==="nia"?a.needs:a;if(n.hunger>.72)return "Hambriento";if(n.thirst>.72)return "Sediento";if(n.fatigue>.68||a.energy<.3)return "Agotado";if(n.boredom>.7)return "Aburrido";if(this.socialNeed(id)>.75)return "Busca compañía";const last=this.lifeMind(id).memories.at(-1);return last?.type==="conflict"&&this.age-last.age<120?"Disgustado":"Tranquilo";}
  syncFood(){const f=this.farm;for(const [key,total,generic] of [["ingredients","produce","verduras"],["dishes","meals","estofado"]]){const bag=f[key];let sum=Object.values(bag).reduce((a,b)=>a+b,0);if(sum<f[total])bag[generic]=(bag[generic]||0)+f[total]-sum;else if(sum>f[total])for(const k of Object.keys(bag)){const take=Math.min(bag[k],sum-f[total]);bag[k]-=take;sum-=take;}}}
  recipe(){this.syncFood();const bag=this.farm.ingredients,items=Object.keys(bag).filter(k=>bag[k]>0).sort((a,b)=>bag[b]-bag[a]||a.localeCompare(b));if(this.farm.produce<2)return null;const first=items[0],second=items.find(k=>k!==first)||first;return {name:first===second?({zanahorias:"crema de zanahoria",patatas:"puré de patata",tomates:"sopa de tomate"})[first]||"estofado":"guiso de "+first+" y "+second,ingredients:[first,second]};}
  farmUse(id,actor){
    const action=this.farmAction(id);if(!action)return false;
    const f=this.farm,p=f.plots.find(p=>p.id===id),needs=actor===this?this.needs:actor,who=actor===this?"nia":actor.id;this.syncFood();const metric=({meal:"hunger",seat:"fatigue",bunk:"fatigue",wash:"hygiene",laundry:"laundry",tv:"boredom"})[id],initial=metric?needs[metric]:0;
    if(p){if(action==="Sembrar"){f.seeds--;p.stage="growing";p.growth=0;p.water=.55;}else if(action==="Regar")p.water=1;else{f.produce+=5;f.ingredients[p.crop]=(f.ingredients[p.crop]||0)+5;f.seeds+=2;f.harvests++;if(this.society.enabled)this.know(who,"Cultivo: "+p.crop);p.stage="empty";p.growth=0;p.water=0;}needs.fatigue=clamp(needs.fatigue+.06,0,1);}
    else if(id==="kitchen"){const recipe=this.recipe();if(!recipe)return false;for(const ingredient of recipe.ingredients)f.ingredients[ingredient]--;f.lastCooked=recipe.name;if(this.society.enabled)this.know(who,"Receta: "+recipe.name);f.dishes[recipe.name]=(f.dishes[recipe.name]||0)+4;f.produce-=2;f.meals+=4;f.cooked+=4;needs.fatigue=clamp(needs.fatigue+.035,0,1);}
    else if(id==="meal"){const prepared=f.meals>0,bag=prepared?f.dishes:f.ingredients,item=Object.keys(bag).find(k=>bag[k]>0);if(!item)return false;bag[item]--;this.lifeMind(who).lastMeal=item;if(prepared)f.meals--;else f.produce--;f.eaten++;if(this.communityEnabled&&actor!==this&&actor.privateFood<1&&f.meals>6){f.meals--;const reserve=Object.keys(f.dishes).find(k=>f.dishes[k]>0);if(reserve)f.dishes[reserve]--;actor.privateFood++;}needs.hunger=clamp(needs.hunger-.74,0,1);actor.energy=clamp(actor.energy+.16,0,1);if(actor!==this)actor.foodEaten++;}
    else if(id==="seat"){actor.energy=clamp(actor.energy+.3,0,1);needs.fatigue=clamp(needs.fatigue-.38,0,1);}
    else if(id==="bunk"){actor.energy=clamp(actor.energy+.7,0,1);needs.fatigue=clamp(needs.fatigue-.85,0,1);}
    else if(id==="seeds")f.seeds+=3;
    else if(id==="wash"){needs.hygiene=clamp(needs.hygiene-.70,0,1);}
    else if(id==="laundry"){needs.laundry=clamp(needs.laundry-.85,0,1);}
    else if(id==="tv"){needs.boredom=clamp(needs.boredom-.65,0,1);}
    if(this.society.enabled){this.learnOutcome(who,"use:"+id,true,action);if(metric)this.testPrediction(who,id,this.predictEffect(who,id,Math.min(initial,({meal:.74,seat:.38,bunk:.85,wash:.70,laundry:.85,tv:.65})[id])),Math.abs(initial-needs[metric]));}
    this.rememberLife(who,"activity",action+(id==="kitchen"?" "+f.lastCooked:id==="meal"?" "+this.lifeMind(who).lastMeal:" · "+objects.find(o=>o.id===id).name),p?"gardening":id==="kitchen"?"cooking":null,action==="Cosechar"?3:id==="kitchen"?2:0);
    this.emit("mission",{description:(actor===this?"NIA":actor.name)+": "+action+" ("+objects.find(o=>o.id===id).name+")"});
    return true;
  }
  tickFarm(dt){
    this.needs.hunger=clamp(this.needs.hunger+dt*.00135*NEED_RATE,0,1);this.needs.hygiene=clamp(this.needs.hygiene+dt*(this.task?.target?.id?.length ? .001 : .0005)*NEED_RATE,0,1);this.needs.laundry=clamp(this.needs.laundry+dt*.0005*NEED_RATE,0,1);
    this.needs.fatigue=clamp(this.needs.fatigue+dt*(this.task?.target?.id ? .0012 : .00065)*NEED_RATE,0,1);
    if(this.needs.hunger>.72)this.energy=clamp(this.energy-dt*.004*this.needs.hunger,0,1);if(this.needs.thirst>.75)this.energy=clamp(this.energy-dt*.003*this.needs.thirst,0,1);
    if(this.task?.object?.type==="sleep")this.needs.fatigue=clamp(this.needs.fatigue-dt*.035,0,1);
    for(const p of this.farm.plots)if(p.stage==="growing"&&(p.water>0||this.society.enabled&&this.weatherState().type==="Lluvia")){const weather=this.society.enabled?this.weatherState():null;if(weather?.type==="Lluvia")p.water=clamp(p.water+dt*.0018,0,1);const light=this.dayState().light*(weather?.type==="Lluvia"?.55:weather?.type==="Nublado"?.75:1),rate=({crop1:85,crop2:110,crop3:125})[p.id]||100;p.growth=clamp(p.growth+dt*(.20+.80*light)/rate*NEED_RATE,0,1);p.water=clamp(p.water-dt*(.45+.55*light)/115*NEED_RATE,0,1);if(p.growth>=1)p.stage="ready";}
  }
  farmReply(){const f=this.farm;return "Granja: "+f.plots.map(p=>p.crop+" "+(p.stage==="empty"?"sin sembrar":p.stage==="ready"?"listas para cosechar":Math.round(p.growth*100)+"% de crecimiento")).join(", ")+". Almacén: "+f.seeds+" semillas, "+f.produce+" verduras y "+f.meals+" comidas. Hemos cosechado "+f.harvests+" veces."+(f.lastCooked?" El último plato fue "+f.lastCooked+".":"");}
  socialActor(id){return id==="nia"?this:this.residents.find(p=>p.id===id);}
  socialPosition(id){return this.socialActor(id)?.position;}
  socialNeed(id){const a=this.socialActor(id);return id==="nia"?this.social:a.socialNeed;}
  socialComfort(id){const a=this.socialActor(id),needs=id==="nia"?a.needs:a;return a.energy>.38&&needs.hunger<.78&&needs.fatigue<.82&&needs.thirst<.88;}
  relation(a,b){return this.community.relations[[a,b].sort().join(":")];}
  saySocial(actor,text){this.community.dialogue.push({actor,text,age:this.age});if(this.community.dialogue.length>80)this.community.dialogue.shift();}
  beginConversation(a,b){
    const c=this.community,r=this.relation(a,b),p=this.socialPosition(a),q=this.socialPosition(b);if(!r||c.conversation||!p||!q||Math.hypot(p.x-q.x,p.z-q.z)>1.8||!clear(p,q,0)||this.age-r.last<65)return false;
    if(this.avoidanceEnabled&&Math.hypot(p.x-q.x,p.z-q.z)<.85)return false;
    if(!this.socialComfort(a)||!this.socialComfort(b)||Math.max(this.socialNeed(a),this.socialNeed(b))<.38)return false;
    const actorA=this.socialActor(a),actorB=this.socialActor(b);if([actorA,actorB].some(x=>x===this?!!this.task:!!(x.activity||x.path.length)))return false;
    const scarce=this.farm.meals+this.farm.produce<3,disagree=!scarce&&r.affinity<.7&&Math.abs(this.community.hobbies[a].study-this.community.hobbies[b].study)>.35&&this.random()<.25,conflict=scarce&&this.random()<.45||disagree;
    const name=id=>id==="nia"?"NIA":this.socialActor(id).name;
    let lines=disagree?["Me gustaría dedicar el tiempo libre a aprender algo.","Yo prefiero otra actividad. No tenemos por qué hacer siempre lo mismo.","De acuerdo, podemos elegir por separado."]:conflict?["Me preocupa que se esté agotando la comida.","No estoy de acuerdo con gastar más ahora. Deberíamos producir antes de repartir.","Está bien. Prefiero que lo resolvamos trabajando."]:this.farm.meals>5?["Tenemos comida suficiente. ¿Qué hacemos con nuestro tiempo?","Podríamos avanzar en un proyecto o descansar un rato.","Me gusta que podamos elegir."]:["Hola, "+name(b)+". ¿Cómo va tu día?","Estoy intentando organizar mis actividades sin agotarme.","Podemos ayudarnos cuando lo necesitemos."];
    if(!conflict){const fact=this.lifeMind(a).knowledge.find(k=>!this.lifeMind(b).knowledge.includes(k)),other=this.lifeMind(b).memories.filter(e=>e.type==="project").at(-1),memory=this.lifeMind(a).memories.filter(e=>e.type==="project").at(-1);if(fact)lines=["Aprendí algo que podría servirte: "+fact+".","Me interesa. Cuéntame más.","Lo compartiremos para los próximos trabajos."];else if(memory&&other)lines=[memory.text+". ¿Cómo te fue a ti?",other.text+".","Podríamos comparar lo que aprendimos."];else if(memory)lines=[memory.text+".","¿Necesitas ayuda con algo más?","Gracias, lo tendré en cuenta."];}
    c.conversation={actors:[a,b],lines,index:0,next:this.age+3,until:this.age+9,conflict};
    r.last=this.age;r.meetings++;this.saySocial(a,lines[0]);return true;
  }
  finishConversation(){
    const c=this.community,v=c.conversation;if(!v)return;const [a,b]=v.actors,r=this.relation(a,b);
    if(v.conflict){r.conflicts++;c.conflicts++;r.trust=clamp(r.trust-.035,0,1);r.affinity=clamp(r.affinity-.04,0,1);}
    else{r.trust=clamp(r.trust+.04,0,1);r.affinity=clamp(r.affinity+.035,0,1);}
    for(const id of v.actors){const p=this.socialActor(id);if(id==="nia")this.social=clamp(this.social-.35,0,1);else{p.socialNeed=clamp(p.socialNeed-.35,0,1);if(v.actors.includes("nia")){p.trust=r.trust;p.meetings++;p.lastMeeting=this.age;}}}
    if(this.society.enabled&&!v.conflict){this.negotiateTrade(a,b);this.exchangeBelief(a,b);this.exchangeBelief(b,a);const fact=this.teach(a,b)||this.teach(b,a);if(fact)this.saySocial(a,"Compartimos un conocimiento: "+fact);}for(const id of v.actors){const other=v.actors.find(k=>k!==id);this.rememberLife(id,v.conflict?"conflict":"social",(v.conflict?"Tuve un desacuerdo con ":"Conversé con ")+other+": "+v.lines[0],"social");}
    this.emit("meeting",{description:v.actors.join(" y ")+(v.conflict?" tuvieron un desacuerdo":" conversaron y reforzaron su relación")});c.conversation=null;
  }
  transferMeal(from,to){
    const a=this.socialActor(from),b=this.socialActor(to);if(!a||!b||a===this||b===this||a.privateFood<1||b.privateFood>=2||Math.hypot(a.position.x-b.position.x,a.position.z-b.position.z)>1.8||!clear(a.position,b.position,0))return false;
    a.privateFood--;b.privateFood++;this.community.exchanges++;this.rememberLife(from,"social","Compartí comida con "+to,"social",1);this.rememberLife(to,"social",from+" compartió comida conmigo","social");const r=this.relation(from,to);r.trust=clamp(r.trust+.05,0,1);this.saySocial(from,"Te guardé una ración.");this.emit("meeting",{description:a.name+" compartió una ración con "+b.name});return true;
  }
  communityContribution(id,projectId,site){
    const def=communityProjects.find(p=>p.id===projectId),p=this.community.projects.find(p=>p.id===projectId),step=def?.steps[p?.stage];if(!step||step.actor!==id||step.site!==site)return false;
    const a=this.socialActor(id),loc=places.find(p=>p.id===site);if(!a||Math.hypot(a.position.x-loc.x,a.position.z-loc.z)>.8||!this.socialComfort(id))return false;
    const produced=site==="taller"?1:0;if(p.stage===def.steps.length-1&&p.parts+produced<def.cost)return false;p.parts+=produced;
    if(p.stage===def.steps.length-1)p.parts-=def.cost;this.community.parts=this.community.projects.reduce((sum,x)=>sum+x.parts,0);
    p.contributions.push(id);this.rememberLife(id,"project",step.verb+" · "+def.name,"craft",2);this.lifeMind(id).projects++;if(this.society.enabled){this.know(id,"Fabricación: "+def.name);}p.stage++;p.done=p.stage===def.steps.length;this.emit("milestone",{description:(id==="nia"?"NIA":a.name)+": "+step.verb+" · "+def.name+(p.done?" · terminado":"")});return true;
  }
  communityChoice(id){
    if(!this.communityEnabled||!this.socialComfort(id))return null;
    for(const p of this.community.projects){const def=communityProjects.find(x=>x.id===p.id),step=def.steps[p.stage];if(step?.actor===id&&(p.stage!==def.steps.length-1||p.parts>=def.cost||step.site==="taller"))return {project:p.id,site:step.site,verb:step.verb};}
    return null;
  }
  decorChoice(id){const m=this.lifeMind(id);if(!m||m.credits<4&&!Object.values(m.stock).some(v=>v>0)||!this.socialComfort(id))return null;const prefs=this.community.hobbies[id],items=(this.society.enabled?Object.keys(decorGoods):["art","music","plant"]).map(key=>[key,prefs[decorGoods[key].interest]]);return items.filter(([key])=>!m.decor.includes(key)&&(m.stock[key]>0||m.credits>=(this.society.enabled?this.marketPrice(key):decorGoods[key].price)&&(!this.society.enabled||this.society.market[key]>0))).sort((a,b)=>b[1]-a[1]||decorGoods[a[0]].price-decorGoods[b[0]].price)[0]?.[0]||null;}
  installDecor(id,key){const m=this.lifeMind(id),p=this.socialPosition(id),home=places.find(p=>p.id===(id==="nia"?"cuarto":id+"Home"));if(!m||!Object.hasOwn(decorGoods,key)||m.decor.includes(key)||!m.stock[key]&&(m.credits<(this.society.enabled?this.marketPrice(key):decorGoods[key].price)||this.society.enabled&&this.society.market[key]<1)||!this.socialComfort(id)||Math.hypot(p.x-home.x,p.z-home.z)>.85)return false;const good=decorGoods[key];if(this.society.enabled){if(!m.stock[key]&&!this.buyStock(id,key))return false;m.stock[key]--;}else m.credits-=good.price;m.decor.push(key);const label=good.label;this.rememberLife(id,"project","Elegí "+label+" para mi cuarto");this.emit("milestone",{description:id+" personalizó su cuarto: "+label});return true;}
  chooseHobby(id){const prefs=this.community.hobbies[id],last=this.community.hobbyLast[id];const cog=this.lifeMind(id).cognition,score=k=>prefs[k]+(this.society.enabled?this.beliefBias(id,({music:"tv",study:"book"})[k])+this.experienceBias(id,"hobby:"+k)+this.experienceBias(id,"site:"+({music:"club",study:"biblioteca",garden:"huerto"})[k]):0)+(cog.aspiration?.status==="active"&&cog.aspiration.kind===k?.18:0);return Object.keys(prefs).filter(k=>this.age-(last[k]??-1000)>95).sort((a,b)=>score(b)-score(a))[0]||null;}
  doHobby(id,key){const h=this.community.hobbies[id];if(!h||!Object.hasOwn(h,key))return false;h[key]=clamp(h[key]+.025,.1,.95);this.community.hobbyLast[id][key]=this.age;if(this.society.enabled)this.learnOutcome(id,"hobby:"+key,true,"Disfruté mi tiempo libre");this.community.activities[id]++;this.rememberLife(id,"leisure","Dediqué tiempo a "+({music:"música",study:"lectura",garden:"jardinería"})[key],key==="study"?"study":key==="garden"?"gardening":null);if(id==="nia")this.needs.boredom=clamp(this.needs.boredom-.4,0,1);else{const a=this.socialActor(id);a.socialNeed=clamp(a.socialNeed-.08,0,1);a.boredom=clamp(a.boredom-.35,0,1);}this.emit("reflection",{description:id+" disfrutó de "+({music:"música",study:"lectura",garden:"jardinería"})[key]});return true;}
  tickCommunity(dt){
    const c=this.community;for(const p of this.residents)p.socialNeed=clamp(p.socialNeed+dt*.0016*NEED_RATE,0,1);
    if(c.conversation){const v=c.conversation;if(v.actors.some(id=>!this.socialComfort(id))){c.conversation=null;return;}if(this.age>=v.next&&v.index<v.lines.length-1){v.index++;this.saySocial(v.actors[v.index%2],v.lines[v.index]);v.next=this.age+3;}if(this.age>=v.until)this.finishConversation();return;}
    if(this.age-c.lastSocialCheck<1)return;c.lastSocialCheck=this.age;
    for(const [a,b] of [["luma","teo"],["nia","luma"],["nia","teo"]])if(this.beginConversation(a,b))break;
    for(const a of this.residents){const b=this.residents.find(p=>p!==a);if(a.privateFood&&b.hunger>.55&&this.relation(a.id,b.id).trust>.52)this.transferMeal(a.id,b.id);}
  }
  communityReply(){return this.community.projects.map(p=>communityProjects.find(x=>x.id===p.id).name+": "+p.stage+"/"+communityProjects.find(x=>x.id===p.id).steps.length+(p.done?" terminado":"")).join(". ")+". "+this.community.exchanges+" intercambios de comida.";}
  socialReply(){return Object.entries(this.community.relations).map(([k,v])=>k.replace(":"," y ")+": confianza "+Math.round(v.trust*100)+"%, afinidad "+Math.round(v.affinity*100)+"%, "+v.meetings+" conversaciones y "+v.conflicts+" desacuerdos").join(". ")+". "+(this.community.dialogue.at(-1)?.text||"Todavía no hemos hablado.");}
  residentFarmChoice(person){
    const f=this.farm;
    if(this.communityEnabled&&person.privateFood&&person.hunger>.5){person.privateFood--;person.hunger=clamp(person.hunger-.74,0,1);person.foodEaten++;f.eaten++;this.lifeMind(person.id).lastMeal="ración de reserva";this.rememberLife(person.id,"activity","Comí una ración de reserva");return null;}
    if(person.hunger>.55&&this.farmAction("meal")&&this.canReserve("meal",person.id))return "meal";
    if(person.fatigue>(this.dayState().phase==="Noche"?.40:.66))return this.communityEnabled?person.home:"bunk";
    if(person.energy<.50&&this.canReserve("seat",person.id))return "seat";
    if(person.hygiene>.66&&this.canReserve("wash",person.id))return "wash";if(person.laundry>.68&&this.canReserve("laundry",person.id))return "laundry";
    if(f.meals<4&&this.farmAction("kitchen")&&this.canReserve("kitchen",person.id))return "kitchen";
    if(f.seeds<2&&f.plots.some(p=>p.stage==="empty")&&this.canReserve("seeds",person.id))return "seeds";
    const available=f.plots.filter(p=>this.farmAction(p.id)&&(!this.residents.some(other=>other!==person&&other.activity===p.id))&&this.task?.object?.id!==p.id);
    available.sort((a,b)=>(b.stage==="ready")-(a.stage==="ready")||b.growth-a.growth);
    if(available.length&&(f.meals+f.produce<18||available[0].stage!=="empty"))return available[0].id;
    if(person.boredom>.68&&f.meals+f.produce>=5&&this.canReserve("tv",person.id))return "tv";
    return null;
  }
  agentClear(id,p){return ["nia","luma","teo"].filter(k=>k!==id).every(k=>{const q=this.socialPosition(k);return Math.hypot(p.x-q.x,p.z-q.z)>=.64;});}
  siteAvailable(id,site){return (this.blockedSites[id+":"+site]||0)<=this.age;}
  deferSite(id,site){if(site){this.blockedSites[id+":"+site]=this.age+35;if(this.society.enabled)this.learnOutcome(id,"site:"+site,false,"Recorrido ocupado o bloqueado");}}
  destinationOccupied(id,target){return !this.agentClear(id,target);}
  waitForDestination(id,holder,target){
    if(!this.avoidanceEnabled)return false;
    const p=this.socialPosition(id);
    if(Math.hypot(p.x-target.x,p.z-target.z)>1.7||!clear(p,target)||!this.destinationOccupied(id,target)){if(holder.waitSince!=null){holder.progressAt=this.age;holder.waitSince=null;}return false;}
    if(holder.waitSince==null)holder.waitSince=this.age;
    return true;
  }
  socialApproach(id,target){
    const origin=this.socialPosition(id);const candidates=Array.from({length:12},(_,i)=>({x:target.x+Math.sin(i*Math.PI/6)*1.05,z:target.z+Math.cos(i*Math.PI/6)*1.05})).filter(p=>clear(p,p)&&clear(p,target,0)&&this.agentClear(id,p)).sort((a,b)=>Math.hypot(a.x-origin.x,a.z-origin.z)-Math.hypot(b.x-origin.x,b.z-origin.z));
    for(const p of candidates){const path=route(origin,p);if(path)return path;}return null;
  }
  advanceAgent(id,target,distance){
    const actor=this.socialActor(id),pos=actor.position,dx=target.x-pos.x,dz=target.z-pos.z,d=Math.hypot(dx,dz);
    if(d<1e-6||distance<=0)return false;
    const step=Math.min(distance,d),ux=dx/d,uz=dz/d;
    if(!this.avoidanceEnabled){if(!clear(pos,{x:pos.x+ux*step,z:pos.z+uz*step}))return false;pos.x+=ux*step;pos.z+=uz*step;return true;}
    const others=["nia","luma","teo"].filter(k=>k!==id).map(k=>({id:k,p:this.socialPosition(k)}));
    const close=others.find(o=>Math.hypot(o.p.x-pos.x,o.p.z-pos.z)<1.35&&clear(pos,o.p,0));
    if(close&&this.communityEnabled){const key=[id,close.id].sort().join(":"),last=this.passing[key]??-1000;if(this.age-last>60){
      this.passing[key]=this.age;const line="Disculpa, paso por aquí.";this.saySocial(id,line);this.lastPassing={actor:id,text:line,until:this.age+3,other:close.id};
      this.emit("meeting",{description:(id==="nia"?"NIA":actor.name)+" reconoció a otro habitante al pasar"});
    }}
    for(const angle of [0,.55,1.05,1.57,2.1,-.55,-1.05,-1.57,-2.1,Math.PI]){
      const x=pos.x+(ux*Math.cos(angle)+uz*Math.sin(angle))*step,z=pos.z+(uz*Math.cos(angle)-ux*Math.sin(angle))*step;
      if(!clear(pos,{x,z}))continue;
      if(others.some(o=>{const before=Math.hypot(o.p.x-pos.x,o.p.z-pos.z),after=Math.hypot(o.p.x-x,o.p.z-z);return after<.64&&after<=before+1e-7;}))continue;
      pos.x=x;pos.z=z;return true;
    }return false;
  }
  tickHabitat(dt){
    // Other residents choose activities from independent energy and visit histories.
    for(const person of this.residents){
      if(this.farmEnabled){
        person.hunger=clamp(person.hunger+dt*.0014*NEED_RATE,0,1);person.fatigue=clamp(person.fatigue+dt*.0009*NEED_RATE,0,1);person.thirst=clamp(person.thirst+dt*.0015*NEED_RATE,0,1);person.hygiene=clamp(person.hygiene+dt*.00075*NEED_RATE,0,1);person.laundry=clamp(person.laundry+dt*.0005*NEED_RATE,0,1);person.boredom=clamp(person.boredom+dt*.0013*NEED_RATE,0,1);if(person.hunger>.72||person.thirst>.75)person.energy=clamp(person.energy-dt*.004,0,1);
        if(this.communityEnabled&&this.community.conversation?.actors.includes(person.id))continue;
        if(!person.path.length&&person.activity&&this.age>=person.actionUntil){
          if(person.activity===person.home){person.fatigue=clamp(person.fatigue-.85,0,1);person.energy=clamp(person.energy+.7,0,1);}
          else if(person.activity==="community"){if(person.communityTask)this.communityContribution(person.id,person.communityTask.project,person.goal);person.communityTask=null;}
          else if(person.activity==="hobby"){this.doHobby(person.id,person.hobby);person.hobby=null;}
          else if(person.activity==="creative"){const job=person.creativeTask;if(job)this.creativeStep(person.id,job.project,job.stage);person.creativeTask=null;}
          else if(person.activity==="build"){this.buildStep(person.id);}
          else if(person.activity==="facility"){this.useFacility(person.id,person.facilityTarget);person.facilityTarget=null;}
          else if(person.activity==="supply"){this.supplyStep(person.id);}
          else if(person.activity==="order"){this.fulfillOrder(person.id,person.orderTarget);person.orderTarget=null;}
          else if(person.activity==="decorate"){this.installDecor(person.id,person.decorTarget);person.decorTarget=null;}
          else if(person.activity==="drink"){person.thirst=clamp(person.thirst-.75,0,1);this.finishSuggestion(person.id,"completed","Bebí agua");}
          else if(person.farmVerb===this.farmAction(person.activity)){const success=this.farmUse(person.activity,person);this.finishSuggestion(person.id,success?"completed":"failed",success?"Usé "+objects.find(o=>o.id===person.activity).name:"No pude terminar la interacción");}else this.finishSuggestion(person.id,"failed","El estado de la estación cambió");
          person.activity=null;person.farmVerb=null;person.next=this.age+2;
        }
      }
      if(person.path.length){const p=person.path[0];if(this.waitForDestination(person.id,person,p)){if(this.age-person.waitSince>=12){this.finishSuggestion(person.id,"failed","El destino quedó ocupado");this.deferSite(person.id,person.goal);person.path=[];person.activity=null;person.farmVerb=null;person.communityTask=null;person.hobby=null;person.decorTarget=null;person.waitSince=null;person.next=this.age+3;}continue;}const dx=p.x-person.position.x,dz=p.z-person.position.z,d=Math.hypot(dx,dz),move=Math.min(d,dt*.66);
      if(this.avoidanceEnabled){const key=p.x+":"+p.z;if(person.progressKey!==key||d<(person.bestDistance??Infinity)-.12){person.progressKey=key;person.bestDistance=d;person.progressAt=this.age;}else if(this.age-person.progressAt>8){this.finishSuggestion(person.id,"failed","El recorrido quedó bloqueado");this.deferSite(person.id,person.goal);person.path=[];person.activity=null;person.farmVerb=null;person.communityTask=null;person.hobby=null;person.decorTarget=null;person.progressKey=null;person.waitSince=null;person.next=this.age+2;continue;}}if(d>0)this.advanceAgent(person.id,p,move);person.energy=clamp(person.energy-dt*.007*(this.farmEnabled?NEED_RATE:1),0,1);if(Math.hypot(person.position.x-p.x,person.position.z-p.z)<.015&&(!this.avoidanceEnabled||this.agentClear(person.id,p))){person.position={...p};person.path.shift();if(!person.path.length){person.visits[person.goal]=(person.visits[person.goal]||0)+1;if(this.society.enabled)this.learnOutcome(person.id,"site:"+person.goal,true,"Llegué al destino");person.next=this.age+12;if(person.activity)person.actionUntil=this.age+(person.activity===person.home?22:person.activity==="community"?7:person.activity==="decorate"?8:person.activity==="build"||person.activity==="facility"||person.activity==="creative"?12:person.activity==="supply"?8:person.activity==="order"?12:person.activity==="hobby"?12:objects.find(o=>o.id===person.activity)?.duration||3);}}}
      else{person.energy=clamp(person.energy+dt*.018,0,1);if(this.age>=person.next&&!person.activity){if(this.society.enabled&&this.farmEnabled&&person.hunger<.65&&person.thirst<.65&&person.fatigue<.62&&this.trySuggestion(person))continue;const farmId=this.farmEnabled?(person.thirst>.68&&this.canReserve("water",person.id)?"drink":this.residentFarmChoice(person)):null;
      if(farmId&&this.canReserve(farmId==="drink"?"water":farmId,person.id)){const o=objects.find(o=>o.id===(farmId==="drink"?"water":farmId)),loc=places.find(p=>p.id===(farmId===person.home?person.home:o?.place)),path=loc&&this.siteAvailable(person.id,loc.id)&&route(person.position,loc);if(path){if(this.society.enabled)this.recordDecision(person.id,"use:"+farmId,"Atender necesidades o mantener recursos");person.activity=farmId;person.farmVerb=this.farmAction(farmId);person.goal=loc.id;person.path=path;person.actionUntil=this.age+(o?.duration||22);person.next=this.age+2;continue;}}
      if(this.communityEnabled&&this.socialComfort(person.id)){
        const job=this.communityChoice(person.id);
        if(job){const loc=places.find(p=>p.id===job.site),path=this.siteAvailable(person.id,loc.id)&&route(person.position,loc);if(path){person.activity="community";person.communityTask=job;person.goal=loc.id;person.path=path;person.next=this.age+2;person.actionUntil=this.age+7;continue;}}
        const build=this.society.enabled&&this.buildingFor(person.id);if(build&&(build.stage!==1||this.canReserve("workbench",person.id))){const loc=places.find(p=>p.id===this.constructionSite(build)),path=this.siteAvailable(person.id,loc.id)&&route(person.position,loc);if(path){if(this.society.enabled)this.recordDecision(person.id,"build:"+build.id,"Completar la instalación asignada: "+build.reason);person.activity="build";person.goal=loc.id;person.path=path;person.next=this.age+2;person.actionUntil=this.age+12;continue;}}
        const facility=this.society.enabled&&this.facilityChoice(person.id);if(facility){const loc=places.find(p=>p.id===facility.site),path=this.siteAvailable(person.id,loc.id)&&route(person.position,loc);if(path){if(this.society.enabled)this.recordDecision(person.id,"facility:"+facility.id,"Usar una instalación para satisfacer mis necesidades");person.activity="facility";person.facilityTarget=facility.id;person.goal=loc.id;person.path=path;person.next=this.age+2;person.actionUntil=this.age+12;continue;}}
        const supply=this.society.enabled&&this.supplyFor(person.id);if(supply){const loc=places.find(p=>p.id===(supply.stage==="gather"?"huerto":"almacen")),path=this.siteAvailable(person.id,loc.id)&&route(person.position,loc);if(path){if(this.society.enabled)this.recordDecision(person.id,"supply:"+supply.stage,"Conseguir materiales para la comunidad");person.activity="supply";person.goal=loc.id;person.path=path;person.next=this.age+2;person.actionUntil=this.age+8;continue;}}
        const order=this.society.enabled&&this.orderFor(person.id);if(order&&this.canReserve("workbench",person.id)){const loc=places.find(p=>p.id==="taller"),path=this.siteAvailable(person.id,loc.id)&&route(person.position,loc);if(path){if(this.society.enabled)this.recordDecision(person.id,"order:"+order.good,"Abastecer el mercado y obtener salario");person.activity="order";person.orderTarget=order.id;person.goal=loc.id;person.path=path;person.next=this.age+2;person.actionUntil=this.age+12;continue;}}
        const furnishing=this.decorChoice(person.id);if(furnishing){const loc=places.find(p=>p.id===person.home),path=this.siteAvailable(person.id,loc.id)&&route(person.position,loc);if(path){if(this.society.enabled)this.recordDecision(person.id,"decor:"+furnishing,"Personalizar mi habitación");person.activity="decorate";person.decorTarget=furnishing;person.goal=loc.id;person.path=path;person.next=this.age+2;person.actionUntil=this.age+8;continue;}}
        if(person.socialNeed>.60){const other=this.residents.find(x=>x!==person&&!x.activity&&!x.path.length),target=other?.position||(!this.task?this.position:null);if(target&&Math.hypot(target.x-person.position.x,target.z-person.position.z)>1.5){const loc=places.find(p=>Math.hypot(p.x-target.x,p.z-target.z)<1.2);if(loc){const path=this.socialApproach(person.id,target);if(path){person.goal=loc.id;person.path=path;person.next=this.age+10;continue;}}}}
        const creative=this.creativeJob(person.id);if(creative){const loc=places.find(p=>p.id===creative.site),path=route(person.position,loc);if(path){person.creativeTask=creative;person.activity="creative";person.goal=loc.id;person.path=path;person.next=this.age+2;person.actionUntil=this.age+12;this.recordDecision(person.id,"creative:"+creative.project+":"+creative.stage,creative.label);continue;}}
        if(this.tryNeuralResident(person))continue;
        const hobby=this.chooseHobby(person.id);if(hobby&&(hobby!=="study"||this.canReserve("book",person.id))&&this.random()<.8){const loc=places.find(p=>p.id===({music:"club",study:"biblioteca",garden:"huerto"})[hobby]);const path=this.siteAvailable(person.id,loc.id)&&route(person.position,loc);if(path){if(this.society.enabled)this.recordDecision(person.id,"hobby:"+hobby,"Preferencia, experiencia y tiempo libre",Object.keys(this.community.hobbies[person.id]).map(k=>({key:"hobby:"+k,score:this.community.hobbies[person.id][k]})));person.hobby=hobby;person.activity="hobby";person.goal=loc.id;person.path=path;person.actionUntil=this.age+12;person.next=this.age+2;continue;}}
      }
      const ids=person.id==="luma"?["biblioteca","laboratorio","observatorio","jardin","centro"]:["taller","huerto","plaza","centro","descanso"];const options=person.energy<.45?["descanso"]:ids;const loc=places.filter(p=>options.includes(p.id)&&this.siteAvailable(person.id,p.id)&&Math.hypot(p.x-person.position.x,p.z-person.position.z)>.2).sort((a,b)=>(person.visits[a.id]||0)-(person.visits[b.id]||0)||a.id.localeCompare(b.id))[0];if(loc){if(this.society.enabled)this.recordDecision(person.id,"site:"+loc.id,"Explorar un lugar disponible");person.goal=loc.id;person.path=route(person.position,loc)||[];}person.next=this.age+10;}}
      const distance=Math.hypot(person.position.x-this.position.x,person.position.z-this.position.z);
      if(!this.communityEnabled&&distance<1.5&&clear(this.position,person.position,0)&&this.age-person.lastMeeting>55){person.lastMeeting=this.age;person.meetings++;const positive=this.energy>.4;person.trust=clamp(person.trust+(positive?.035:-.015),0,1);this.traits.cooperation=clamp(this.traits.cooperation+(positive?.012:-.007),.1,.95);this.social=clamp(this.social-.12,0,1);this.emit("meeting",{description:"Me encontré con "+person.name+(positive?"; compartimos un momento.":"; preferí descansar.")});}
    }
    if(this.age-this.lastSense>=.5){this.lastSense=this.age;if(this.society.enabled)for(const id of inhabitants)this.senseResident(id);this.visible=[];for(const o of objects){const p=places.find(p=>p.id===o.place),dx=p.x-this.position.x,dz=p.z-this.position.z,d=Math.hypot(dx,dz);if(d<=5&&(d<.4||Math.abs(angleDelta(Math.atan2(dx,dz),this.yaw))<1.15)&&clear(this.position,p,0)){this.visible.push(o.id);const m=this.percepts[o.id]||{seen:0,lastSeen:0};m.seen++;m.lastSeen=this.age;this.percepts[o.id]=m;}}}
    if(this.age>=this.nextIncident&&this.incidents.filter(i=>i.status==="open").length<2){
      this.nextIncident=this.age+100+this.random()*80;
      const options=objects.filter(o=>!o.farm&&!["bed","desk","workbench"].includes(o.id)&&!this.incidents.some(i=>i.object===o.id&&i.status==="open")&&(this.objectMemory[o.id]?.uses||0)-(this.maintenance[o.id]||0)>=2);
      const o=options[Math.min(options.length-1,Math.floor(this.random()*options.length))];
      if(o){const id="event-"+Math.floor(this.age*10);if(this.addMission({id:"repair-"+id,name:"Restaurar "+o.name,reason:"El uso acumulado produjo desgaste y redujo su eficacia",stages:["workbench",o.id],incident:id})){this.incidents.push({id,object:o.id,age:this.age,status:"open"});if(this.incidents.length>20){const old=this.incidents.findIndex(i=>i.status==="resolved");if(old>=0)this.incidents.splice(old,1);}this.emit("incident",{description:"Detecté desgaste en "+o.name+" después de varios usos."});}}
    }
    if(this.findings.length&&this.missions.filter(m=>!m.incident&&m.stage<m.stages.length).length<1){const candidates=this.findings.filter(f=>f.id!=="desk"&&!this.completedReports.includes(f.id)&&!this.missions.some(m=>m.id==="report-"+f.id));const f=candidates[0];if(f)this.addMission({id:"report-"+f.id,name:"Documentar "+objects.find(o=>o.id===f.id).name,reason:f.question,stages:[f.id,"desk"],incident:null});}
  }
  addMission(m){if(this.missions.some(x=>x.id===m.id))return false;if(this.missions.length>=24){const old=this.missions.findIndex(x=>x.stage===x.stages.length);if(old<0)return false;this.missions.splice(old,1);}this.missions.push({...m,stage:0,created:this.age});this.emit("mission",{description:"Nuevo proyecto: "+m.name});return true;}
  // Neural proposals are transient and can only select existing executable goals.
  neuralOptions(id,context={}){
    if(!inhabitants.includes(id)||!this.society.enabled||!this.communityEnabled||!this.socialComfort(id))return [];
    const a=this.socialActor(id),n=id==="nia"?this.needs:a;
    if(Math.max(n.hunger,n.thirst,n.fatigue)>.65||Number(context.drives?.amenaza)>.65)return [];
    if(id==="nia")return this.urgentNeed()?[]:this.proposeGoals(context).slice(0,6);
    const prefs=this.community.hobbies[id],last=this.community.hobbyLast[id],out=[];
    for(const [key,label,site] of [["music","Escuchar música","club"],["study","Leer y estudiar","biblioteca"],["garden","Cuidar el jardín","huerto"]]){
      const loc=places.find(p=>p.id===site);
      if(this.age-(last[key]??-1000)<=95||key==="study"&&!this.canReserve("book",id)||!this.siteAvailable(id,site)||!route(a.position,loc))continue;
      out.push({key:"hobby:"+key,label,reason:"Afición personal disponible",score:prefs[key]+this.experienceBias(id,"hobby:"+key)+(key==="study"?this.beliefBias(id,"book"):key==="music"?this.beliefBias(id,"tv"):0),site,hobby:key});
    }
    for(const site of id==="luma"?["biblioteca","laboratorio","observatorio","jardin","centro"]:["taller","huerto","plaza","centro","descanso"]){
      const loc=places.find(p=>p.id===site);
      if(!this.siteAvailable(id,site)||Math.hypot(loc.x-a.position.x,loc.z-a.position.z)<=.2||!route(a.position,loc))continue;
      out.push({key:"site:"+site,label:"Explorar "+loc.label,reason:"Exploración realizable",score:.35+.25/(1+(a.visits[site]||0))+this.experienceBias(id,"site:"+site),site});
    }
    return out.sort((a,b)=>b.score-a.score||a.key.localeCompare(b.key)).slice(0,6);
  }
  offerNeuralChoice(id,key,context={}){
    const choices=this.neuralOptions(id,context),choice=choices.find(x=>x.key===key);
    if(!choice||id==="nia"&&choice.score<choices[0].score-.35)return false;
    if(id==="nia"){this.offerAdvice(key);this.advice.source="qwen";return true;}
    this.residentAdvice[id]={key,age:this.age};return true;
  }
  clearNeuralAdvice(){if(this.advice?.source==="qwen")this.advice=null;this.residentAdvice=Object.create(null);}
  tryNeuralResident(person){
    const advice=this.residentAdvice[person.id];if(!advice)return false;
    delete this.residentAdvice[person.id];
    if(this.age-advice.age>=60)return false;
    const options=this.neuralOptions(person.id),choice=options.find(x=>x.key===advice.key);
    if(!choice)return false;
    const loc=places.find(p=>p.id===choice.site),path=route(person.position,loc);
    if(!path||!this.siteAvailable(person.id,loc.id))return false;
    person.goal=loc.id;person.path=path;person.next=this.age+(choice.hobby?2:10);
    if(choice.hobby){person.hobby=choice.hobby;person.activity="hobby";person.actionUntil=this.age+12;}
    this.recordDecision(person.id,choice.key,choice.reason+" · Elección Qwen validada",options);
    return true;
  }
  offerAdvice(key){if(typeof key!=="string"||key.length>100)return false;this.advice={key,age:this.age};return true;}
  receive(text){
    if(this.society.enabled)this.society.lastUserAt=this.age;
    const e={id:++this.turnSerial,age:this.age,text:String(text).slice(0,1200),reply:"",status:"received",recipient:"nia"};this.episodes.push(e);if(this.episodes.length>160)this.episodes.shift();return e.id;
  }
  answer(id,reply,status="answered"){
    const e=this.episodes.find(e=>e.id===id);if(!e||e.status!=="received")return false;
    e.reply=String(reply||"").slice(0,1800);e.status=["answered","deferred","failed"].includes(status)?status:"answered";return true;
  }
  recall(query=""){
    const words=norm(query).split(/\W+/).filter(w=>w.length>3&&!["recuerdas","recuerdo","dijiste","dije","sobre","cuando","algo","decir","dicho"].includes(w));
    return this.episodes.filter(e=>(!e.recipient||e.recipient==="nia")&&(e.status==="answered"||e.status==="deferred")).map(e=>({e,score:words.filter(w=>norm(e.text+" "+e.reply).includes(w)).length})).filter(x=>!words.length||x.score>0).sort((a,b)=>b.score-a.score||b.e.id-a.e.id).slice(0,3).map(x=>({...x.e}));
  }
  projectSummary(){return projects.map(p=>({id:p.id,name:p.name,stage:this.projects[p.id].stage,total:p.stages.length,next:p.stages[this.projects[p.id].stage]?.label||null,readyAt:this.projects[p.id].readyAt,done:this.projects[p.id].completedAt!==null})).concat(this.missions.map(m=>({id:m.id,name:m.name,stage:m.stage,total:m.stages.length,next:objects.find(o=>o.id===m.stages[m.stage])?.name||null,readyAt:0,done:m.stage===m.stages.length})));}
  makeFinding(id,v){const o=objects.find(o=>o.id===id),a=v.first,b=v.second;return {id,age:b.age,question:"¿Cambia el efecto de "+o.name+" según mi estado inicial?",conclusion:"Al usar "+o.name+" con "+Math.round(a.before*100)+"% de "+(o.need==="energy"?"energía":"necesidad")+", el cambio observado fue "+Math.round(a.effect*100)+" puntos; con "+Math.round(b.before*100)+"%, fue "+Math.round(b.effect*100)+" puntos. Son dos mediciones, no una regla universal."};}
  observeEffect(o,before,after){
    const sample={before,effect:Math.abs(before-after),age:this.age},old=this.research[o.id];
    if(!old){this.research[o.id]={first:sample,second:null,status:"open"};return;}
    if(old.status==="resolved"||this.age-old.first.age<15||Math.abs(sample.before-old.first.before)<.18)return;
    old.second=sample;old.status="resolved";const f=this.makeFinding(o.id,old);this.findings.push(f);this.traits.curiosity=clamp(this.traits.curiosity+.02,.1,.95);this.needs.knowledge=clamp(this.needs.knowledge-.12,0,1);this.emit("discovery",{description:f.conclusion});
  }
  useObject(o){
    if(o.farm){const m=this.objectMemory[o.id]||{uses:0,lastUsed:0,effect:0};m.uses++;m.lastUsed=this.age;this.objectMemory[o.id]=m;return;}
    const before=o.need==="energy"?this.energy:this.needs[o.need];
    const gain=o.gain*(this.incidents.some(i=>i.object===o.id&&i.status==="open")?.25:1);
    if(o.need==="energy")this.energy=clamp(this.energy+gain,0,1);
    else this.needs[o.need]=clamp(before-gain,0,1);
    if(this.society.enabled)this.testPrediction("nia",o.id,this.predictEffect("nia",o.id,Math.min(o.gain,o.need==="energy"?1-before:before)),Math.abs(before-(o.need==="energy"?this.energy:this.needs[o.need])));
    if(o.type==="study"||o.type==="test")this.inventory.notes++;
    if(o.type==="build")this.inventory.parts++;
    if(o.type==="write")this.inventory.notes++;
    const m=this.objectMemory[o.id]||{uses:0,lastUsed:0,effect:0};m.uses++;m.lastUsed=this.age;m.effect=Math.abs(before-(o.need==="energy"?this.energy:this.needs[o.need]));this.objectMemory[o.id]=m;
    this.observeEffect(o,before,o.need==="energy"?this.energy:this.needs[o.need]);
    this.emit("object-used",{object:o.id,description:"Usé "+o.name+"; efecto "+Math.round(m.effect*100)+"%"});
  }
  acknowledge(text,context={}){
    const decision=this.consider("talk",context);
    this.contact={accepted:decision.accepted,age:this.age,text:String(text).slice(0,240),reason:decision.reason};
    this.emit("contact",{reason:decision.accepted?"Decidí atender un mensaje":"Decidí aplazar la conversación"});return decision;
  }
  requestObject(id,available=["walk","interact"]){
    const o=objects.find(o=>o.id===id);if(!o||!available.includes("interact")||(o.farm&&(!this.farmEnabled||!this.farmAction(id))))return false;
    const p=places.find(p=>p.id===o.place),move=available.includes("walk")?"walk":available.includes("run")?"run":null;
    if(!this.canReserve(id)||this.nearby()?.id!==o.place&&!move)return false;
    if(this.activeGoal)this.finishGoal("interrupted","Nueva solicitud");
    if(this.task)this.emit("interrupted",{kind:this.task.kind,source:this.task.source});
    this.task=null;this.speed=0;
    const steps=[...(this.nearby()?.id===o.place?[]:[{kind:move,target:p.id}]),{kind:"interact",object:id}];
    this.activeGoal={id:++this.goalSerial,key:"use:"+id,label:"Usar "+o.name,reason:"Solicitud del jugador",score:1,steps,cursor:0,created:this.age,initialEnergy:this.energy};
    this.reference=id;this.requests[id]={status:"pending",age:this.age,goalId:this.activeGoal.id,reason:""};this.next=this.age;return true;
  }
  nearby(){return places.find(p=>Math.hypot(p.x-this.position.x,p.z-this.position.z)<.18)||null;}
  recordOutcome(t){
    const cost=t.initialEnergy-this.energy;
    const stat=this.actionMemory[t.kind]||{count:0,meanCost:0,meanDuration:0};
    stat.count++;stat.meanCost+=(cost-stat.meanCost)/stat.count;stat.meanDuration+=(t.elapsed-stat.meanDuration)/stat.count;
    this.actionMemory[t.kind]=stat;
    const p=t.target||this.nearby();
    if(p){
      const m=this.siteMemory[p.id]||{arrivals:0,observations:0,lastSeen:0,meanTravelCost:0,meanRestGain:0,rests:0};
      if(t.target){m.arrivals++;m.meanTravelCost+=(cost-m.meanTravelCost)/m.arrivals;}
      if(t.kind==="observe")m.observations++;
      if(t.kind==="rest"){m.rests++;m.meanRestGain+=(-cost-m.meanRestGain)/m.rests;}
      m.lastSeen=this.age;this.siteMemory[p.id]=m;
    }
  }
  finishGoal(status,reason){
    const g=this.activeGoal;if(!g)return;
    const result={id:g.id,key:g.key,label:g.label,status,reason,completedSteps:g.cursor,totalSteps:g.steps.length,age:this.age,energyChange:this.energy-g.initialEnergy};
    if(status==="completed"&&g.key.startsWith("compare:")){
      const ids=g.key.split(":").slice(1);
      result.evidence=ids.map(id=>({place:id,observations:this.siteMemory[id]?.observations||0,arrivals:this.siteMemory[id]?.arrivals||0,meanTravelCost:this.siteMemory[id]?.meanTravelCost||0}));
    }
    for(const req of Object.values(this.requests))if(req.goalId===g.id&&req.status==="pending"){req.status=status;req.age=this.age;req.reason=reason;}
    if(status==="completed"){this.traits.confidence=clamp(this.traits.confidence+.003,.1,.95);this.traits.patience=clamp(this.traits.patience+(g.steps.length>1?.002:0),.1,.95);}else this.traits.confidence=clamp(this.traits.confidence-.005,.1,.95);
    if(this.society.enabled&&status!=="interrupted")this.learnOutcome("nia",g.key,status==="completed",reason);
    if(status==="completed")this.goalCounts[g.key]=(this.goalCounts[g.key]||0)+1;
    this.goalLog.push(result);if(this.goalLog.length>60)this.goalLog.shift();
    this.emit("goal-result",{...result});this.activeGoal=null;
  }
  proposeGoals(context={}){
    const available=k=>k==="interact"?!!context.available?.includes(k):!context.available||context.available.includes(k);
    const move=available("walk")?"walk":available("run")?"run":null;
    const current=this.nearby(), out=[], risk=clamp(Number(context.drives?.amenaza)||0,0,1);
    const settled=available("interact")&&this.achievements.length===projects.length;
    const recent=this.goalLog.slice(-6);
    const add=(key,label,reason,score,steps)=>{
      if(!steps.length||steps.some(s=>!available(s.kind)))return;
      const family=key.split(":")[0];
      const repetition=recent.filter(g=>g.key===key).length;
      const familyRepetition=recent.filter(g=>g.key.split(":")[0]===family).length;
      const previous=this.goalLog.findLast(g=>g.key===key&&g.status==="completed");
      const freshness=previous?Math.max(0,1-(this.age-previous.age)/120):0;
      out.push({key,label,reason,score:score+(this.society.enabled?this.experienceBias("nia",key)+this.beliefBias("nia",steps.find(s=>s.object)?.object):0)-.18*repetition-.13*familyRepetition-.20*freshness-(family==="project"?0:Math.min(.38,.055*(this.goalCounts[key]||0))),steps});
    };
    const go=p=>this.avoidanceEnabled&&!this.siteAvailable("nia",p.id)?null:current?.id===p.id?[]:move?[{kind:move,target:p.id}]:null;
    for(const p of places){
      if(socialPlaces.some(x=>x.id===p.id)&&(!this.communityEnabled||p.id.endsWith("Home")))continue;
      if(!this.farmEnabled&&farmPlaces.includes(p))continue;
      if(facilities.some(f=>f.site===p.id&&!this.facilityBuilt(f.id)))continue;
      const m=this.siteMemory[p.id], route=go(p);
      if(!route)continue;
      const distance=Math.hypot(p.x-this.position.x,p.z-this.position.z);
      const observed=m?.observations||0;
      if(available("observe")&&(!settled||!observed))add("inspect:"+p.id,(observed?"Volver a examinar ":"Conocer ")+p.label,
        observed?"Contrastar con una experiencia anterior":"Lugar todavía no examinado",
        .45+.45*this.curiosity+(observed?Math.min(.30,(this.age-m.lastSeen)/180):.42)-.055*distance-.15*risk,
        [...route,{kind:"observe"}]);
      if(available("rest")&&this.energy<(settled?.46:.73))add("rest:"+p.id,"Recuperarme en "+p.label,
        "Necesidad de energía y coste de desplazamiento",
        .25+1.5*(1-this.energy)+.30*(m?.meanRestGain||0)-.15*distance+.3*risk,[...route,{kind:"rest"}]);
    }
    if(available("interact"))for(const o of objects){
      if(o.farm)continue;
      const p=places.find(p=>p.id===o.place),r=go(p);if(!r||this.farmEnabled&&!this.canReserve(o.id))continue;
      const urgency=o.need==="energy"?1-this.energy:this.needs[o.need],m=this.objectMemory[o.id];
      if(m&&urgency<(settled?.65:.35))continue;
      if(o.id==="bed"&&this.energy>.55&&(!this.farmEnabled||this.needs.fatigue<.45))continue;
      const distance=Math.hypot(p.x-this.position.x,p.z-this.position.z);
      add("use:"+o.id,"Usar "+o.name,m?"Satisfacer una necesidad mediante experiencia conocida":"Descubrir la función de un objeto",
        .48+urgency*1.2+(m?0:.2)-.035*distance-.2*risk,[...r,{kind:"interact",object:o.id}]);
    }
    if(available("interact")&&this.energy>.48&&risk<.5)for(const o of objects){
      if(o.farm)continue;
      const q=this.research[o.id],before=o.need==="energy"?this.energy:this.needs[o.need];
      if(!q||q.status!=="open"||this.age-q.first.age<70||Math.abs(before-q.first.before)<.28)continue;
      const p=places.find(p=>p.id===o.place),r=go(p);if(!r)continue;
      const distance=Math.hypot(p.x-this.position.x,p.z-this.position.z);
      add("research:"+o.id,"Investigar el efecto de "+o.name,"Tengo una medición anterior y mi estado cambió; quiero contrastarla",.72+.28*this.needs.knowledge-.03*distance,[...r,{kind:"interact",object:o.id}]);
    }
    if(available("interact")&&this.energy>.38&&risk<.7)for(const p of projects){
      const state=this.projects[p.id],stage=p.stages[state.stage];
      if(!stage||this.age<state.readyAt||this.inventory.parts<(stage.parts||0)||this.inventory.notes<(stage.notes||0))continue;
      const o=objects.find(o=>o.id===stage.object),loc=places.find(x=>x.id===o.place),r=go(loc);if(!r)continue;
      const distance=Math.hypot(loc.x-this.position.x,loc.z-this.position.z);
      add("project:"+p.id+":"+state.stage,p.name+" · "+stage.label,"Continuar un proyecto personal con un resultado duradero",1.24+.32*this.needs.purpose+.11*state.stage-.027*distance,[...r,{kind:"interact",object:o.id}]);
    }
    if(context.extended&&available("interact")&&this.energy>.38&&risk<.7)for(const m of this.missions){
      const o=objects.find(o=>o.id===m.stages[m.stage]);if(!o)continue;const p=places.find(p=>p.id===o.place),r=go(p);if(!r)continue;
      add("mission:"+m.id+":"+m.stage,m.name+" · "+o.name,m.reason,1.05+(m.incident?.3:0)+.18*this.traits.curiosity-.025*Math.hypot(p.x-this.position.x,p.z-this.position.z),[...r,{kind:"interact",object:o.id}]);
    }
    if(this.farmEnabled&&available("interact"))for(const o of farmObjects){
      const action=this.farmAction(o.id);if(!action||!this.canReserve(o.id))continue;const p=places.find(p=>p.id===o.place),r=go(p);if(!r)continue;
      const f=this.farm,stock=f.meals+f.produce;
      let score=o.id==="meal"?(this.needs.hunger>.42?.65+2.0*this.needs.hunger:0):o.id==="bunk"?(this.needs.fatigue>(this.dayState().phase==="Noche"?.32:.50)?.5+1.8*this.needs.fatigue+(this.dayState().phase==="Noche"?.45:0):0):o.id==="seat"?(this.energy<.58?.65+1.4*(1-this.energy):0):o.id==="kitchen"?(f.meals<6?.95+.6*this.needs.hunger:0):o.id==="seeds"?.9:o.id==="wash"?(this.needs.hygiene>.45?.6+1.5*this.needs.hygiene:0):o.id==="laundry"?(this.needs.laundry>.5?.5+1.5*this.needs.laundry:0):o.id==="tv"?(this.needs.boredom>.55?.45+this.needs.boredom:0):(stock<18||action!=="Sembrar")?1.0+(action==="Cosechar"?.5:0)+(stock<5?.65:0):0;
      if(score>0)add("farm:"+o.id+":"+action,action+" · "+o.name,"Necesidades, recursos y estado real de la granja",score-.025*Math.hypot(p.x-this.position.x,p.z-this.position.z),[...r,{kind:"interact",object:o.id}]);
    }
    if(this.communityEnabled&&move&&this.socialComfort("nia")){
      const job=this.communityChoice("nia");if(job){const loc=places.find(p=>p.id===job.site);add("community:"+job.project,job.verb+" · "+communityProjects.find(p=>p.id===job.project).name,"Contribuir a un proyecto de todos",1.85-.018*Math.hypot(loc.x-this.position.x,loc.z-this.position.z),[{kind:move,target:loc.id},{kind:"observe"}]);}
      const build=this.society.enabled&&this.buildingFor("nia");if(build&&available("observe")&&(build.stage!==1||this.canReserve("workbench"))){const f=facilities.find(f=>f.id===build.id),loc=places.find(p=>p.id===this.constructionSite(build)),r=go(loc);if(r)add("build:"+build.id+":"+build.stage,["Diseñar ","Fabricar ","Instalar "][build.stage]+f.name,build.reason,2.25+this.aspirationBoost("nia","craft")-.018*Math.hypot(loc.x-this.position.x,loc.z-this.position.z),[...r,{kind:"observe"}]);}
      const facility=this.society.enabled&&this.facilityChoice("nia");if(facility&&available("observe")){const loc=places.find(p=>p.id===facility.site),r=go(loc);if(r)add("facility:"+facility.id,"Usar "+facility.name,"Aprovechar una instalación construida",1.85-.02*Math.hypot(loc.x-this.position.x,loc.z-this.position.z),[...r,{kind:"observe"}]);}
      const supply=this.society.enabled&&this.supplyFor("nia");if(supply&&available("observe")){const loc=places.find(p=>p.id===(supply.stage==="gather"?"huerto":"almacen")),r=go(loc);if(r)add("supply:"+supply.stage,supply.stage==="gather"?"Recoger madera caída":"Entregar madera al almacén","Materiales para fabricar objetos y obtener créditos",2.1-.018*Math.hypot(loc.x-this.position.x,loc.z-this.position.z),[...r,{kind:"observe"}]);}
      const order=this.society.enabled&&this.orderFor("nia");if(order&&available("observe")&&this.canReserve("workbench")){const loc=places.find(p=>p.id==="taller"),r=go(loc);if(r)add("order:"+order.id,"Fabricar "+decorGoods[order.good].label,"El mercado tiene escasez; recibiré un pago por reponerla",1.9+this.aspirationBoost("nia","craft")-.02*Math.hypot(loc.x-this.position.x,loc.z-this.position.z),[...r,{kind:"observe"}]);}
      const furnishing=this.decorChoice("nia");if(furnishing&&available("observe")){const home=places.find(p=>p.id==="cuarto"),r=go(home);if(r)add("decor:"+furnishing,"Personalizar mi cuarto","Invertir mis aportes en un espacio propio",1.6-.02*Math.hypot(home.x-this.position.x,home.z-this.position.z),[...r,{kind:"observe"}]);}
      const creative=this.creativeJob("nia");if(creative&&available("observe")){const r=go(places.find(p=>p.id===creative.site));if(r)add("creative:"+creative.project+":"+creative.stage,creative.label,"Investigación propuesta por un habitante",1.55,[...r,{kind:"observe"}]);}
      const key=this.chooseHobby("nia");if(this.needs.boredom>.45&&key&&(key!=="study"||this.canReserve("book"))){add("hobby:"+key,"Disfrutar de una afición","Tiempo libre y preferencias personales",.75+this.needs.boredom*.6,[{kind:move,target:({music:"club",study:"biblioteca",garden:"huerto"})[key]},{kind:"observe"}]);}
      if(this.social>.65){for(const p of this.residents){if(p.activity||p.path.length)continue;const loc=places.find(x=>Math.hypot(x.x-p.position.x,x.z-p.position.z)<1);if(loc&&Math.hypot(loc.x-this.position.x,loc.z-this.position.z)>1.3)add("meet:"+p.id,"Buscar a "+p.name,"Necesito compañía",.8+this.social*.65+this.aspirationBoost("nia","social"),[{kind:move,target:loc.id}]);}}
    }
    // An experiment is generated by combining reachable places with previous outcomes.
    const known=places.filter(p=>(this.siteMemory[p.id]?.observations||0)>0);
    if(!settled&&move&&available("observe")&&this.energy>.55){
      for(const a of known)for(const b of known){
        if(a.id===b.id)continue;
        const route=go(a);if(!route||!go(b))continue;
        const ma=this.siteMemory[a.id],mb=this.siteMemory[b.id];
        add("compare:"+a.id+":"+b.id,"Comparar "+a.label+" y "+b.label,
          "Contrastar lugares ya conocidos mediante nuevas observaciones",
          .64+.22*this.curiosity+.12*Math.abs(ma.meanTravelCost-mb.meanTravelCost)-.055*Math.hypot(a.x-this.position.x,a.z-this.position.z)-.25*risk,
          [...route,{kind:"observe"},{kind:move,target:b.id},{kind:"observe"}]);
      }
    }
    if(available("rest")&&(!settled||this.energy<.46))add("recover","Recuperar energía aquí","Energía disponible",.18+1.6*(1-this.energy)+.45*risk,[{kind:"rest"}]);
    if(settled&&move&&this.energy>.45&&this.nearby()?.id!=="cuarto"&&Math.hypot(this.position.x-12,this.position.z)>.5&&Object.values(this.needs).every(v=>v<.6))add("home","Volver a mi cuarto","He terminado mis proyectos; quiero un lugar propio para descansar",this.dayState().phase==="Noche"?.60:.36,[{kind:move,target:"cuarto"}]);
    for(const k of ["dance","jump","run"]){
      if(!available(k)||this.energy<.55||settled)continue;
      const stat=this.actionMemory[k];
      add("practice:"+k,"Experimentar: "+labels[k].toLowerCase(),stat?"Repetir una habilidad y comprobar su coste":"Probar una capacidad todavía poco conocida",
        .42+.25*this.preferences[k]+(stat?.count?0:.20)-.5*Math.max(0,stat?.meanCost||0)-.25*risk,
        [{kind:k},{kind:"observe"}].filter(s=>available(s.kind)));
    }
    return out.sort((a,b)=>b.score-a.score||a.key.localeCompare(b.key));
  }
  urgentNeed(){if(!this.farmEnabled)return null;if(this.needs.thirst>.83)return "water";if(this.needs.hunger>.83&&this.farmAction("meal"))return "meal";if(this.needs.fatigue>.82)return "bed";return null;}
  deliberate(context={}){
    const available=k=>k==="interact"?!!context.available?.includes(k):!context.available||context.available.includes(k);
    const risk=clamp(Number(context.drives?.amenaza)||0,0,1);
    const need=this.urgentNeed();
    if(this.activeGoal&&need&&this.canReserve(need)&&available("interact")&&!this.activeGoal.steps.slice(this.activeGoal.cursor).some(s=>s.object===need)&&this.energy>.30)this.finishGoal("interrupted","Prioridad vital: "+need);
    if(this.activeGoal){
      const step=this.activeGoal.steps[this.activeGoal.cursor];
      if(!step||!available(step.kind))this.finishGoal("interrupted","Capacidad no disponible");
      else if((this.energy<.30||risk>.85)&&step.kind!=="rest"&&!(step.kind==="interact"&&objects.some(o=>o.id===step.object&&o.need==="energy")))this.finishGoal("interrupted","Necesidad urgente");
    }
    if(!this.activeGoal){
      const choices=this.proposeGoals(context);
      const urgent=(this.energy<.30||risk>.85)&&available("rest");
      let best=urgent?{key:"recover",label:"Recuperar energía aquí",reason:"Necesidad urgente",score:2,steps:[{kind:"rest"}]}:choices[0];
      if(!urgent&&need&&this.canReserve(need)&&available("interact")){const obj=objects.find(o=>o.id===need),p=places.find(p=>p.id===obj.place),move=available("walk")?"walk":available("run")?"run":null;if(move||this.nearby()?.id===p.id)best={key:"vital:"+need,label:"Atender "+obj.name,reason:"Necesidad vital prioritaria",score:4,steps:[...(this.nearby()?.id===p.id?[]:[{kind:move,target:p.id}]),{kind:"interact",object:need}]};}
      if(!urgent&&!need&&this.advice){const choice=choices.find(c=>c.key===this.advice.key);if(choice&&this.age-this.advice.age<(this.advice.source==="qwen"?60:25)&&choice.score>=((choices[0]?.score||0)-.35)&&(this.advice.source!=="qwen"||this.socialComfort("nia")&&Math.max(this.needs.hunger,this.needs.thirst,this.needs.fatigue)<=.65&&risk<=.65)){best=this.advice.source==="qwen"?{...choice,reason:choice.reason+" · Elección Qwen validada"}:choice;this.lastAdvice={key:choice.key,age:this.age};}this.advice=null;}
      if(!urgent&&!best&&available("interact")&&this.achievements.length===projects.length){this.goal="Tiempo libre";if(this.age-this.lastReflection>90){this.lastReflection=this.age;this.reflection="Mis proyectos están terminados. No necesito inventarme otra tarea ahora; esperaré hasta que cambie algo.";this.emit("reflection",{description:this.reflection});}this.next=this.age+8;return;}
      if(best){
        if(this.society.enabled)this.recordDecision("nia",best.key,best.reason,choices);
        this.activeGoal={...best,id:++this.goalSerial,cursor:0,created:this.age,initialEnergy:this.energy};
        this.emit("goal-created",{id:this.goalSerial,label:best.label,reason:best.reason,steps:best.steps.map(s=>({...s}))});
      }
    }
    if(this.activeGoal){
      const g=this.activeGoal,step=g.steps[g.cursor];
      this.lastDecision={kind:step.kind,target:step.target||null,score:g.score,reason:g.reason,goal:g.label,step:g.cursor+1,total:g.steps.length,age:this.age};
      if(!this.start(step.kind,"auto",step.target,true,step.object))this.finishGoal("failed","No se pudo iniciar la acción");
      return;
    }
    const best=this.rank(context)[0];
    if(best){this.lastDecision={kind:best.kind,score:best.score,reason:best.reason,age:this.age};this.start(best.kind,"auto");}
    else this.next=this.age+1;
  }
  rank(context={}){
    const d=context.drives||{},v=k=>clamp(Number(d[k])||0,0,1),risk=v("amenaza");
    const energy=this.energy, novelty=places.filter(p=>!this.visits[p.id]).length/places.length;
    const scores=[
      ["walk",.30+.35*this.curiosity+.18*novelty+.10*v("curiosidad"),"explorar lugares"],
      ["rest",.14+1.20*(1-energy)+.25*v("fatiga")+.45*risk,"recuperar energía"],
      ["observe",.32+.18*this.curiosity+.14*v("proposito"),"examinar el lugar"],
      ["dance",.25+.34*energy,"actividad recreativa"],
      ["jump",.15+.28*energy,"experimentar con el cuerpo"],
      ["run",.18+.35*energy+.12*novelty,"explorar con movimiento rápido"]
    ];
    return scores.filter(([k])=>(!context.available||context.available.includes(k))&&(k==="rest"||k==="observe"||energy>.22))
      .map(([kind,score,reason])=>({kind,reason,score:score+.25*this.preferences[kind]-.12*this.recent.filter(k=>k===kind).length+(kind==="rest"?0:-.35*risk)+.035*this.random()}))
      .sort((a,b)=>b.score-a.score);
  }
  commitment(){
    if(!this.task)return 0;
    const t=this.task;
    const remaining=t.target?Math.hypot(t.target.x-this.position.x,t.target.z-this.position.z)/this.gait[t.kind]:Math.max(0,t.duration-t.elapsed);
    return clamp(.35+(this.activeGoal?.steps.length>1?.08:0)+.22*this.preferences[t.kind]+(remaining<1.5?.23:0)+(t.kind==="rest"&&this.energy<.35?.28:0),0,1);
  }
  consider(kind="talk",context={}){
    const d=context.drives||{},social=clamp(Number(d.social)||0,0,1);
    const affinity=clamp(Number(context.affinity)||0,0,1);
    const urgency=context.query?.13:0;
    const value=kind==="talk"?.23+.36*this.social+.14*social+.12*affinity+urgency+.10*(this.traits.cooperation-.55):
      .27+.34*this.preferences[kind]+.16*this.energy+(kind==="rest"?.40*(1-this.energy):0);
    const commitment=this.commitment(), cooldown=this.age-this.lastSocial<1.5;
    const accepted=context.override===true||((kind!=="talk"||!cooldown)&&value>=Math.max(.34,commitment)&&(kind==="talk"||kind==="rest"||this.energy>.22));
    this.lastEncounter={kind,accepted,value,commitment,age:this.age,reason:accepted?"Interacción elegida":cooldown&&kind==="talk"?"Necesito un momento":"Prefiero continuar mi actividad"};
    if(accepted&&kind==="talk"){this.lastSocial=this.age;this.social=clamp(this.social-.18,0,1);}
    this.emit("encounter",{...this.lastEncounter});
    return this.lastEncounter;
  }
  describe(){const s=this.snapshot();return this.task?labels[this.task.kind]+(s.target?" hacia "+s.target:"")+". Mi objetivo es "+s.goal.toLowerCase()+".": "Estoy en reposo. Mi último resultado: "+s.last.toLowerCase()+". Mi próximo objetivo es "+s.goal.toLowerCase()+".";}
 }
 function pageText(text,limit=150){const words=String(text||"").trim().split(/\s+/).filter(Boolean),out=[];let page="";for(let word of words){while(word.length>limit){if(page){out.push(page);page="";}out.push(word.slice(0,limit));word=word.slice(limit);}if(!word)continue;if(page&&page.length+word.length+1>limit){out.push(page);page="";}page+=(page?" ":"")+word;}if(page)out.push(page);return out;}
 function smooth(current,target,dt,k=9){return current+(target-current)*(1-Math.exp(-k*Math.max(0,dt)));}
 const api={World,facilities,modularDesigns,modularLots,shelterModules,decorGoods,DAY_SECONDS,NEED_RATE,intent,mention,places,rooms,trees,objects,farmPlaces,farmObjects,socialPlaces,communityProjects,projects,obstacles,route,clear,BOUNDS,labels,pageText,smooth,GAIT,angleDelta};
 if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.NpcIntWorld=api;
})(typeof globalThis!=="undefined"?globalThis:this);
