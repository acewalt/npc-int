"use strict";
(function(){
  const host=document.getElementById("npc-avatar"), transcript=document.getElementById("terminal");
  if(!host||!transcript||!window.NpcAvatarPolicy||typeof host.querySelector!=="function"||typeof MutationObserver!=="function")return;
  const policy=window.NpcAvatarPolicy, W=window.NpcIntWorld;
  if(!W)return;
  const world=new W.World(), LIFE_KEY="npc-int.life.v1";
  let lifeStorage="local", lastSave=0, modelFacing=0;
  try{const raw=localStorage.getItem(LIFE_KEY);if(raw){const saved=JSON.parse(raw);if(world.restore(saved)&&Number.isFinite(saved.modelFacing))modelFacing=W.angleDelta(saved.modelFacing,0);}}catch{lifeStorage="no disponible";}
  function saveLife(){try{localStorage.setItem(LIFE_KEY,JSON.stringify({...world.save(),modelFacing}));lifeStorage="local";return true;}catch{lifeStorage="no disponible";return false;}}
  window.addEventListener("pagehide",saveLife);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)saveLife();});
  let pages=[],pageIndex=0,pageAt=0,bx=null,by=null,worldOn=true,worldKind="",follow=true,attentionUntil=0,replyPending=false,activeTurn=null,queued=0,turnChain=Promise.resolve(),roomLamp=null,roomPlant=null,roomAtlas=null,dayLight=null,nightSky=null,planningJob=null,lastPlanning=0,rigIK=null,heldCup=null,ikEnabled=true;
  const residentNeural=window.NpcIntResidentNeural?.create();
  const residentMeshes=new Map(),stationMeshes=new Map(),labels3D=[],farmMeshes=new Map(),communityMeshes=new Map();
  let habitatAssets=null,foodDisplay=null,assetInitError="",niaPose=null,niaSeatBlend=0;const roomLights=[],farmSoils=new Map();let ambientLight=null;let simRate=1;
  const DEFAULT_FBX="NPC.fbx";
  const FBX_CANDIDATES=[DEFAULT_FBX,"npc.fbx"];
  world.farmEnabled=true;world.communityEnabled=true;
  host.innerHTML='<header class="npc-avatar-head"><strong>NIA-01 / HÁBITAT</strong><label class="npc-avatar-upload">Cambiar modelo<input type="file" accept=".fbx" aria-label="Importar personaje FBX"></label><button data-reset type="button">Restaurar cuerpo</button><button data-life type="button" aria-pressed="true">Vida autónoma</button><button data-follow type="button" aria-pressed="true">Seguir cámara</button><button data-map type="button">Vista general</button><label class="nia-speed-label">Tiempo <select data-speed aria-label="Velocidad del tiempo"><option value="1">1×</option><option value="2">2×</option><option value="4">4×</option></select></label><button data-room type="button">Cuarto</button><button data-farm type="button">Granja</button><button data-community type="button">Comunidad</button><button data-ik type="button" aria-pressed="true" title="Ajuste procedural experimental de manos y pies">IK activo</button><span class="npc-avatar-status" role="status">Cargando cuerpo 3D de NIA-01…</span></header><div class="npc-avatar-stage"><div class="npc-avatar-placeholder">NIA-01<br>Personaje 3D · FBX</div><div class="npc-contact" role="status" data-contact>Disponible</div><canvas class="npc-minimap" width="180" height="180" aria-label="Mapa del hábitat"></canvas><div class="npc-world-hud"><strong data-goal>Reconocer el entorno</strong><span data-world-status>Inicio de vida</span><span data-energy></span></div><div class="npc-social-bubble" hidden role="status"></div><div class="npc-avatar-bubble" hidden><span data-speech></span><small data-page></small></div></div><details class="npc-animation-panel"><summary>Biblioteca de animaciones</summary><div class="npc-avatar-controls"><button data-auto type="button" aria-pressed="true">Auto</button><button data-preview type="button">Previsualizar</button><button data-play type="button">Pausa</button><button data-frame type="button">Encuadrar</button><label><input type="checkbox" data-loop checked> Loop</label><input type="search" placeholder="Buscar acción…" aria-label="Buscar acción"><select size="4" aria-label="Acciones del FBX"></select><input data-time type="range" min="0" max="1" step="0.01" value="0" aria-label="Tiempo de animación"><span data-duration>0.00 s</span></div><div class="npc-avatar-info">Sin modelo</div></details>';
  const $=s=>host.querySelector(s);
  const stage=$(".npc-avatar-stage"), bubble=$(".npc-avatar-bubble"), placeholder=$(".npc-avatar-placeholder"), status=$(".npc-avatar-status"), info=$(".npc-avatar-info"), list=$(".npc-animation-panel select"), file=$('input[type="file"]'), time=$("[data-time]"), duration=$("[data-duration]"), autoButton=$("[data-auto]"), playButton=$("[data-play]"), loop=$("[data-loop]");
  const panel=document.createElement("aside");panel.className="nia-inspector";
  panel.innerHTML='<header><strong>Estado de NIA</strong><span data-life-age>0 s</span><span data-assets-summary role="status">GLB: preparando</span></header><div class="nia-tabs" role="tablist" aria-label="Estado interno"><button type="button" role="tab" aria-selected="true" data-tab="mind">Mente</button><button type="button" role="tab" aria-selected="false" data-tab="world">Mundo</button><button type="button" role="tab" aria-selected="false" data-tab="projects">Proyectos</button><button type="button" role="tab" aria-selected="false" data-tab="farm">Granja</button><button type="button" role="tab" aria-selected="false" data-tab="residents">Residentes</button><button type="button" role="tab" aria-selected="false" data-tab="economy">Economía</button><button type="button" role="tab" aria-selected="false" data-tab="journal">Diario</button></div><section data-panel="mind"><div class="nia-meters"></div><h4>Plan actual</h4><p data-reason></p><ol data-plan></ol><h4>Experiencia acumulada</h4><p data-inventory></p><p data-mind-life></p></section><section data-panel="world" hidden><h4>Estaciones del hábitat</h4><p data-assets-status>Biblioteca 3D pendiente</p><div data-objects></div><details class="nia-catalog"><summary>Catálogo de modelos</summary><input type="search" data-assets-search placeholder="Buscar: cama, asiento, alimentos…" aria-label="Buscar modelos"><div data-assets-results></div></details></section><section data-panel="projects" hidden><h4>Propósito personal</h4><p data-purpose></p><p data-reflection></p><div data-projects></div></section><section data-panel="farm" hidden><h4>Despensa comunitaria</h4><p data-food></p><div data-crops></div><h4>Producción acumulada</h4><p data-production></p><p data-food-detail></p></section><section data-panel="residents" hidden><h4>Habitantes del mundo</h4><div data-residents></div><h4>Historias individuales</h4><div data-life-minds></div><h4>Relaciones</h4><div data-relations></div><h4>Proyectos colectivos</h4><div data-community-projects></div><h4>Investigaciones autónomas</h4><div data-creative-projects></div><h4>Ampliaciones del hábitat</h4><div data-expansions></div><h4>Conversaciones del mundo</h4><div data-social-dialogue></div><h4>Personalidad adaptativa</h4><div data-traits></div><h4>Acontecimientos</h4><div data-incidents></div></section><section data-panel="economy" hidden><h4>Mercado comunitario</h4><p data-market-summary></p><div data-market-items></div><h4>Historial de aportes y compras</h4><div data-market-ledger></div><h4>Encargos de fabricación</h4><div data-market-orders></div><h4>Abastecimiento de materiales</h4><p data-supply></p><h4>Clima y estación</h4><p data-weather></p></section><section data-panel="journal" hidden><h4>Descubrimientos</h4><div data-findings></div><h4>Experiencias recientes</h4><div data-journal></div><h4>Conversaciones recordadas</h4><div data-episodes></div></section>';
  host.parentElement.append(panel);
  const inspectToggle=document.createElement("button");inspectToggle.type="button";inspectToggle.textContent="Mente / chat";inspectToggle.className="nia-inspect-toggle";inspectToggle.setAttribute("aria-pressed","false");host.querySelector(".npc-avatar-head").append(inspectToggle);inspectToggle.addEventListener("click",()=>{const active=host.parentElement.classList.toggle("inspect-mode");inspectToggle.setAttribute("aria-pressed",String(active));});
  const debugBtn=document.getElementById("nia-debug");debugBtn?.addEventListener("click",()=>{const active=transcript.classList.toggle("show-debug");debugBtn.setAttribute("aria-pressed",String(active));});
  const q=s=>panel.querySelector(s);
  const meters=[["energy","Energía"],["hunger","Hambre"],["fatigue","Cansancio"],["hygiene","Necesidad de higiene"],["laundry","Ropa por lavar"],["curiosity","Curiosidad"],["social","Interés social"],["thirst","Sed"],["boredom","Aburrimiento"],["knowledge","Deseo de aprender"],["purpose","Necesidad de propósito"]];
  for(const [key,name] of meters){const row=document.createElement("div");row.className="nia-meter";const label=document.createElement("span");label.textContent=name;const progress=document.createElement("progress");progress.max=1;progress.value=0;progress.dataset.meter=key;const val=document.createElement("small");val.dataset.value=key;row.append(label,progress,val);q(".nia-meters").append(row);}
  panel.querySelectorAll("[data-tab]").forEach(btn=>btn.addEventListener("click",()=>{panel.querySelectorAll("[data-tab]").forEach(b=>b.setAttribute("aria-selected",String(b===btn)));panel.querySelectorAll("[data-panel]").forEach(p=>p.hidden=p.dataset.panel!==btn.dataset.tab);}));
  const objRows=new Map();
  for(const o of W.objects){const row=document.createElement("div");row.className="nia-object";const name=document.createElement("strong");name.textContent=o.name;const detail=document.createElement("small");const btn=document.createElement("button");btn.type="button";btn.textContent="Sugerir uso";btn.addEventListener("click",()=>send("usa "+o.name));row.append(name,detail,btn);q("[data-objects]").append(row);objRows.set(o.id,detail);}
  function showAssetCatalog(){
    if(!habitatAssets)return;const search=q("[data-assets-search]"),results=q("[data-assets-results]");results.replaceChildren();
    for(const a of habitatAssets.search(search.value,30)){const row=document.createElement("p");row.textContent=a.nombre_original+" · "+a.categoria+" · "+a.triangulos+" triángulos"+(a.componente_revisar?" · componente por revisar":"");results.append(row);}
  }
  q("[data-assets-search]").addEventListener("input",showAssetCatalog);
  function drawMap(s){
    const canvas=$(".npc-minimap"),ctx=canvas.getContext("2d");if(!ctx)return;
    const size=canvas.width, scale=size/(W.BOUNDS*2+1), pos=(x,z)=>[size/2+x*scale,size/2+z*scale];
    ctx.clearRect(0,0,size,size);ctx.fillStyle="#122333";ctx.fillRect(0,0,size,size);
    ctx.fillStyle="#33495a";for(const o of W.obstacles){const [x,y]=pos(o.x-o.hx,o.z-o.hz);ctx.fillRect(x,y,o.hx*2*scale,o.hz*2*scale);}
    for(const person of s.residents){const [x,y]=pos(person.position.x,person.position.z);ctx.fillStyle=person.id==="luma"?"#e5a9cf":"#e6bc75";ctx.fillRect(x-3,y-3,6,6);}
    for(const p of W.places){const [x,y]=pos(p.x,p.z);ctx.fillStyle=s.siteMemory[p.id]?.observations?"#70e0be":"#7394ac";ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.fill();}
    if(s.route.length){ctx.strokeStyle="#f3c682";ctx.lineWidth=2;ctx.setLineDash([4,3]);ctx.beginPath();ctx.moveTo(...pos(s.position.x,s.position.z));for(const p of s.route)ctx.lineTo(...pos(p.x,p.z));ctx.stroke();ctx.setLineDash([]);}
    const [x,y]=pos(s.position.x,s.position.z);ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#fff";ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+Math.sin(s.yaw)*11,y+Math.cos(s.yaw)*11);ctx.stroke();
  }
  let lastPanel=0;
  let panelSignature="";
  function updatePanel(s){
    const signature=JSON.stringify([s.projects.map(p=>[p.stage,p.readyAt]),s.reflection,s.findings.map(f=>f.id),s.episodes.map(e=>[e.id,e.status]),s.journal.slice(-12)]);
    if(signature!==panelSignature){panelSignature=signature;
      q("[data-purpose]").textContent=s.identity.purpose;
      q("[data-reflection]").textContent=s.reflection;
      const projectList=q("[data-projects]");projectList.replaceChildren();
      for(const p of s.projects){const row=document.createElement("article");row.className="nia-project";const title=document.createElement("strong");title.textContent=p.name;const bar=document.createElement("progress");bar.max=p.total;bar.value=p.stage;const detail=document.createElement("small");detail.textContent=p.done?"Completado":p.stage+"/"+p.total+" · "+p.next+(p.readyAt>s.age?" · esperando resultado":"");row.append(title,bar,detail);projectList.append(row);}
      const findings=q("[data-findings]");findings.replaceChildren();for(const f of s.findings.slice().reverse()){const row=document.createElement("p");row.textContent=f.conclusion;findings.append(row);}if(!s.findings.length){const row=document.createElement("p");row.textContent="Aún no hay mediciones contrastadas.";findings.append(row);}
      const memory=q("[data-episodes]");memory.replaceChildren();for(const e of s.episodes.slice(-6).reverse()){const row=document.createElement("p");row.textContent="Tú: "+e.text+(e.reply?" · NIA: "+e.reply:" · "+e.status);memory.append(row);}
    }
    if(dayLight){const brightness=s.day.light*(s.society.weather.type==="Lluvia"?.55:s.society.weather.type==="Nublado"?.75:1);dayLight.intensity=.08+brightness*2.4;dayLight.position.set(Math.cos((s.day.hour-6)*Math.PI/12)*18,Math.max(2,brightness*20),-9);if(ambientLight)ambientLight.intensity=.24+brightness*1.65;for(const light of roomLights)light.intensity=(1-brightness)*3.2;if(renderer&&nightSky){nightSky.setRGB(.018+.30*brightness,.035+.42*brightness,.085+.52*brightness);renderer.setClearColor(nightSky);}}
    if(roomLamp)roomLamp.visible=s.achievements.some(a=>a.id==="lamp");
    if(roomAtlas)roomAtlas.visible=s.achievements.some(a=>a.id==="atlas");
    if(roomPlant){const p=s.projects.find(p=>p.id==="garden");roomPlant.scale.setScalar(.35+.65*(p?.stage||0)/4);}

    q("[data-life-age]").textContent="Día "+s.day.number+" · "+s.day.clock+" · "+s.day.phase+" · "+s.society.weather.type+" · "+Math.floor(s.age/60)+" min de simulación";
    for(const [key] of meters){const v=s[key]??s.needs[key]??0;q('[data-meter="'+key+'"]').value=v;q('[data-value="'+key+'"]').textContent=Math.round(v*100)+"%";}
    q("[data-reason]").textContent=s.plan?.reason||"Evaluando la próxima actividad.";
    const plan=q("[data-plan]");plan.replaceChildren();for(const [j,step] of (s.plan?.steps||[]).entries()){const li=document.createElement("li");li.className=j<s.plan.cursor?"done":j===s.plan.cursor?"active":"";li.textContent=W.labels[step.kind]+(step.target?" → "+W.places.find(p=>p.id===step.target)?.label:step.object?" → "+W.objects.find(o=>o.id===step.object)?.name:"");plan.append(li);}
    q("[data-inventory]").textContent=s.inventory.notes+" registros de estudio · "+s.inventory.parts+" piezas producidas";
    for(const o of W.objects){const m=s.objectMemory[o.id],binding=habitatAssets?.statusFor(o.id);const owner=world.stationOwner(o.id);objRows.get(o.id).textContent=(owner?"Reservado por "+owner+" · ":"")+(m?"Usos: "+m.uses+" · efecto último: "+Math.round(m.effect*100)+"%":"Aún no utilizado")+(binding?" · "+(binding.state==="ready"?"Modelo GLB":binding.state==="failed"?"Modelo de respaldo":"Modelo pendiente"):"");}
    if(habitatAssets){const stats=habitatAssets.info(),failure=assetInitError||stats.error;const label=stats.loaded+"/"+stats.total+" GLB"+(stats.loading?" · cargando "+stats.loading:"")+(stats.failed?" · "+stats.failed+" errores":"")+(failure?" · ERROR: "+failure:"");q("[data-assets-summary]").textContent=label;q("[data-assets-status]").textContent=stats.catalog+" modelos disponibles · "+label+(stats.waiting?" · pendientes "+stats.waiting:"")+(stats.failed?" · "+[...habitatAssets.failures.entries()].slice(0,3).map(([id,error])=>id+": "+error).join("; "):"");if(!failure)habitatAssets.pump();}
    if(foodDisplay)foodDisplay.visible=s.farm.meals>0||s.farm.produce>0;
    const journal=q("[data-journal]");journal.replaceChildren();for(const e of s.journal.slice(-12).reverse()){const p=document.createElement("p");p.textContent=Math.floor(e.age)+" s · "+e.text;journal.append(p);}
    drawMap(s);
    q("[data-food]").textContent=s.farm.seeds+" semillas · "+s.farm.produce+" verduras · "+s.farm.meals+" comidas";
    const crops=q("[data-crops]");crops.replaceChildren();for(const plot of s.farm.plots){const row=document.createElement("article");row.className="nia-project";const title=document.createElement("strong");title.textContent=plot.crop;const bar=document.createElement("progress");bar.max=1;bar.value=plot.growth;const detail=document.createElement("small");detail.textContent=(plot.stage==="empty"?"Sin sembrar":plot.stage==="ready"?"Lista para cosechar":plot.water<=0?"Seca · necesita riego":plot.growth<.18?"Germinación":plot.growth<.72?"Desarrollo "+Math.round(plot.growth*100)+"%":"Maduración "+Math.round(plot.growth*100)+"%")+" · humedad "+Math.round(plot.water*100)+"% · luz "+Math.round(s.day.light*100)+"%";row.append(title,bar,detail);crops.append(row);}
    const rel=q("[data-relations]");rel.replaceChildren();for(const [key,v] of Object.entries(s.community.relations)){const el=document.createElement("p");el.textContent=key.replace("nia","NIA").replace("luma","Luma").replace("teo","Teo").replace(":"," ↔ ")+" · confianza "+Math.round(v.trust*100)+"% · afinidad "+Math.round(v.affinity*100)+"% · "+v.meetings+" conversaciones · "+v.conflicts+" desacuerdos";rel.append(el);}
    const cp=q("[data-community-projects]");cp.replaceChildren();for(const proj of s.community.projects){const def=W.communityProjects.find(p=>p.id===proj.id),el=document.createElement("article"),title=document.createElement("strong"),progress=document.createElement("progress"),detail=document.createElement("small");el.className="nia-project";title.textContent=def.name;progress.max=def.steps.length;progress.value=proj.stage;detail.textContent=proj.done?"Terminado por "+proj.contributions.join(", "):def.steps[proj.stage].actor+" · "+def.steps[proj.stage].verb;el.append(title,progress,detail);cp.append(el);}
    const creative=q("[data-creative-projects]");creative.replaceChildren();if(!s.society.creative.length)creative.textContent="Aún no hay propuestas propias.";for(const p of s.society.creative.slice(-6).reverse()){const el=document.createElement("article"),title=document.createElement("strong"),progress=document.createElement("progress"),detail=document.createElement("small"),evidence=document.createElement("p");el.className="nia-project";title.textContent=p.question;progress.max=3;progress.value=p.stage;detail.textContent="Autor: "+p.author.toUpperCase()+" · Contraste: "+p.reviewer.toUpperCase()+" · Publicación: "+p.publisher.toUpperCase()+" · "+({active:["Medición inicial","Contraste","Publicación"][p.stage],done:"Publicado",expired:"Aplazado"})[p.status];evidence.textContent=p.result||p.samples.map(s=>s.actor.toUpperCase()+": "+s.site+" = "+s.value+(p.metric==="access"?" u":" estaciones")).join(" · ")||p.approval;el.append(title,progress,detail,evidence);creative.append(el);}
    const talk=q("[data-social-dialogue]");talk.replaceChildren();for(const e of s.community.dialogue.slice(-8).reverse()){const line=document.createElement("p");line.textContent=e.actor.toUpperCase()+": "+e.text;talk.append(line);}
    const mind=s.community.minds.nia;q("[data-mind-life]").textContent=world.mood("nia")+" · "+mind.credits+" aportes · "+(mind.memories.at(-1)?.text||"Sin experiencias todavía");
    const food=q("[data-food-detail]");food.textContent="Ingredientes: "+(Object.entries(s.farm.ingredients).filter(([,v])=>v>0).map(([k,v])=>k+" ×"+v).join(", ")||"ninguno")+" · Platos: "+(Object.entries(s.farm.dishes).filter(([,v])=>v>0).map(([k,v])=>k+" ×"+v).join(", ")||"ninguno");
    const market=s.society,marketItems=q("[data-market-items]"),marketLedger=q("[data-market-ledger]");q("[data-market-summary]").textContent="Tesorería: "+market.treasury+" créditos · "+market.materials+" materiales · "+market.trades+" ventas entre habitantes · "+market.knowledge+" conocimientos compartidos";q("[data-weather]").textContent=market.weather.season+" · "+market.weather.type+" · "+market.weather.temperature+" °C";marketItems.replaceChildren();for(const [key,g] of Object.entries(W.decorGoods)){const line=document.createElement("p");line.textContent=g.label+" · "+world.marketPrice(key)+" créditos · "+market.market[key]+" disponibles";marketItems.append(line);}marketLedger.replaceChildren();for(const entry of market.ledger.slice(-8).reverse()){const line=document.createElement("p");line.textContent=entry.actor.toUpperCase()+" · "+(({purchase:"Compra",earned:"Aporte",sale:"Venta",wage:"Salario",materials:"Materiales","peer-buy":"Compra a residente"})[entry.type]+": "+(W.decorGoods[entry.item]?.label||entry.item))+" · "+entry.amount+" créditos";marketLedger.append(line);}
    const expansions=q("[data-expansions]");expansions.replaceChildren();for(const f of W.facilities){const b=s.society.buildings.find(b=>b.id===f.id),el=document.createElement("article"),heading=document.createElement("strong"),detail=document.createElement("small"),progress=document.createElement("progress");el.className="nia-project";const design=world.modularBlueprint(f.id);heading.textContent=design?.name||f.name;progress.max=3;progress.value=b?.stage||0;detail.textContent=b?(b.stage===3?"Disponible · usos: "+(s.society.facilityUses[f.id]||0):b.actor.toUpperCase()+" · "+["Diseño","Fabricación","Instalación"][b.stage])+" · "+b.reason:f.modular?"Parcela disponible · diseño según necesidades":"Pendiente de una necesidad · coste: "+f.cost+" materiales";if(design){detail.textContent+=" · "+design.cost+" materiales · Autor: "+b.author.toUpperCase()+" · Equipo: "+b.team.map(x=>x.toUpperCase()).join(", ")+" · Etapas: "+b.contributions.map(x=>x.actor.toUpperCase()).join(" → ");}el.append(heading,progress,detail);expansions.append(el);}
    const orders=q("[data-market-orders]");orders.replaceChildren();for(const order of market.orders.slice(-8).reverse()){const el=document.createElement("p");el.textContent=W.decorGoods[order.good].label+" · "+order.actor.toUpperCase()+" · "+(order.status==="done"?"Entregado":"Pendiente")+" · 2 créditos";orders.append(el);}if(!market.orders.length)orders.textContent="No hay encargos todavía.";q("[data-supply]").textContent="Madera disponible: "+market.rawWood+" · Entregas: "+market.deliveries+" · "+(market.supply?market.supply.actor.toUpperCase()+" · "+(market.supply.stage==="gather"?"Recogiendo madera":"Transportando al almacén"):"Sin encargo de recolección");
    const minds=q("[data-life-minds]"),openReasoning=new Set(Array.from(minds.querySelectorAll("details[data-reasoning-id][open]")).map(e=>e.dataset.reasoningId));minds.replaceChildren();for(const id of ["nia","luma","teo"]){const data=s.community.minds[id],article=document.createElement("article"),heading=document.createElement("strong"),summary=document.createElement("p");article.className="nia-life-card";heading.textContent=id.toUpperCase()+" · "+world.mood(id)+" · "+world.profession(id);summary.textContent="Cocina "+data.skills.cooking+" · Agricultura "+data.skills.gardening+" · Construcción "+data.skills.craft+" · Estudio "+data.skills.study+" · Social "+data.skills.social+" · Créditos "+data.credits+" · Decoración "+data.decor.length+"/"+Object.keys(W.decorGoods).length;article.append(heading,summary);const req=s.society.suggestions[id];if(req){const request=document.createElement("small");request.textContent="Sugerencia: "+(W.objects.find(o=>o.id===req.object)?.name||req.object)+" · "+req.reason;article.append(request);}const wellness=document.createElement("small");wellness.textContent="Salud "+Math.round(data.health*100)+"% · Comodidad "+Math.round(data.comfort*100)+"% · Estrés "+Math.round(data.stress*100)+"% · Conocimientos "+data.knowledge.length+" · Confianza contigo "+Math.round(data.relationships.user.trust*100)+"%";article.append(wellness);const cognitive=document.createElement("small");cognitive.textContent="Aspiración: "+world.aspirationText(id)+" · Archivo: "+data.cognition.archive.length+" recuerdos · Reflexiones: "+data.cognition.reflections.length;cognitive.title=Object.entries(data.cognition.traits).map(([key,value])=>key+": "+Math.round(value*100)+"%").join(" · ");article.append(cognitive);const reasoning=document.createElement("details"),title=document.createElement("summary"),reason=document.createElement("p"),beliefs=document.createElement("small");reasoning.dataset.reasoningId=id;reasoning.open=openReasoning.has(id);title.textContent="Razonamiento y evidencia";reason.textContent=world.reasoningReply(id);beliefs.textContent=Object.entries(data.cognition.beliefs).sort((a,b)=>b[1].age-a[1].age).slice(0,4).map(([key,b])=>(W.objects.find(o=>o.id===key)?.name||key)+": "+b.state+" ("+Math.round(world.beliefAt(id,key).confidence*100)+"%, "+(b.source==="self"?"observado":b.source)+")").join(" · ")||"Sin observaciones todavía.";const neuralStatus=document.createElement("small"),ns=residentNeural?.status(id),applied=data.cognition.decisions.at(-1),proposal=id==="nia"?world.advice:world.residentAdvice[id];neuralStatus.textContent=!neuralActive()?"Motor simbólico · Qwen no activo":ns?.phase==="proposed"?(applied?.chosen===ns.key&&applied.age>=ns.age&&applied.reason.includes("Elección Qwen validada")?"Qwen · Ejecutada: "+ns.key:proposal?.key===ns.key&&world.age-ns.age<60?ns.text+" (pendiente)":ns.text+" (sin ejecución confirmada)"):ns?.text||"Qwen disponible";reasoning.append(title,reason,beliefs,neuralStatus);article.append(reasoning);const reflection=data.cognition.reflections.at(-1);if(reflection){const line=document.createElement("small");line.textContent=reflection.text;article.append(line);}const stock=document.createElement("small");stock.textContent="Inventario para vender: "+(Object.entries(data.stock).filter(([,qty])=>qty>0).map(([key,qty])=>W.decorGoods[key].label+" ×"+qty).join(", ")||"vacío");article.append(stock);for(const e of data.memories.slice(-3).reverse()){const line=document.createElement("small");line.textContent=e.text;article.append(line);}minds.append(article);}
    q("[data-production]").textContent=s.farm.harvests+" cosechas · "+s.farm.cooked+" raciones preparadas · "+s.farm.eaten+" consumidas";
    q("[data-residents]").textContent=s.residents.map(p=>p.name+" · "+p.role+" · confianza "+Math.round(p.trust*100)+"% · encuentros "+p.meetings+" · hambre "+Math.round(p.hunger*100)+"% · cansancio "+Math.round(p.fatigue*100)+"% · higiene "+Math.round(p.hygiene*100)+"% pendiente · ropa "+Math.round(p.laundry*100)+"% pendiente · "+(p.activity?world.farmAction(p.activity)||p.activity:"")+" · "+(p.goal?W.places.find(x=>x.id===p.goal)?.label:"en reposo")).join("\n");
    q("[data-traits]").textContent=Object.entries(s.traits).map(([k,v])=>({curiosity:"Curiosidad",patience:"Paciencia",cooperation:"Cooperación",confidence:"Confianza"}[k]||k)+" "+Math.round(v*100)+"%").join(" · ");
    q("[data-incidents]").textContent=s.incidents.slice(-8).reverse().map(i=>W.objects.find(o=>o.id===i.object)?.name+" · "+(i.status==="open"?"avería pendiente":"reparado")).join("\n")||"Sin incidencias.";
  }
  updatePanel(world.snapshot());
  let THREE, FBXLoader, OrbitControls, SkeletonUtils, renderer, scene, camera, controls, mixer, body, model, head, clips=[], current=null, generation=0, automatic=true, paused=false, timer=0, latest="", speechUntil=0, waitingUntil=0, autoState="idle", rigHeight=1.8, resizeObserver;
  const fading=new Map();
  let currentGait=null;
  const api={get clips(){return clips.slice()},get current(){return current?.getClip().name||null},get automatic(){return automatic},preview:name=>preview(clips.find(c=>c.name===name)),setAuto,load:file=>load(file,true)};
  window.NpcIntAvatar=api;
  window.NpcIntEmbodiedWorld={snapshot:()=>world.snapshot(),history:()=>world.history.slice(),request:kind=>requestAction({kind}),describe:()=>world.describe(),decision:()=>world.lastDecision,encounter:()=>world.lastEncounter,assets:()=>habitatAssets?.info()||null,affordances:()=>W.objects.map(o=>({id:o.id,name:o.name,model:habitatAssets?.statusFor(o.id)||null}))};
  // Avoid the terminal's global click-to-focus handler stealing viewport controls.
  host.addEventListener("click",e=>e.stopPropagation());
  function setStatus(s){status.textContent=s}
  function db(){return new Promise((resolve,reject)=>{
    if(!window.indexedDB)return reject(Error("IndexedDB no disponible"));
    const request=indexedDB.open("npc-int-avatar",1);
    request.onupgradeneeded=()=>request.result.createObjectStore("files");
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  })}
  async function storage(mode,value){
    const database=await db();
    return new Promise((resolve,reject)=>{
      const tx=database.transaction("files",mode==="get"?"readonly":"readwrite"), store=tx.objectStore("files");
      const req=mode==="get"?store.get("body"):mode==="put"?store.put(value,"body"):store.delete("body");
      tx.oncomplete=()=>{database.close();resolve(req.result)};
      tx.onabort=tx.onerror=()=>{database.close();reject(tx.error||req.error)};
    });
  }
  let initPromise;
  function init(){
    if(initPromise)return initPromise;
    initPromise=(async()=>{
      const [t,f,o,k]=await Promise.all([import("three"),import("three/addons/loaders/FBXLoader.js"),import("three/addons/controls/OrbitControls.js"),import("three/addons/utils/SkeletonUtils.js")]);
      THREE=t;FBXLoader=f.FBXLoader;OrbitControls=o.OrbitControls;SkeletonUtils=k;
      renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});
      renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,matchMedia("(max-width: 760px)").matches?1.25:1.75));
      renderer.setClearColor(0x101918);
      renderer.outputColorSpace=THREE.SRGBColorSpace;
      stage.prepend(renderer.domElement);
      scene=new THREE.Scene();
      camera=new THREE.PerspectiveCamera(40,1,.1,100);
      camera.position.set(2,1.5,4);
      controls=new OrbitControls(camera,renderer.domElement);
      controls.enableDamping=true;controls.target.set(0,.9,0);
      ambientLight=new THREE.HemisphereLight(0xe5fff6,0x384740,2.1);scene.add(ambientLight);
      const light=new THREE.DirectionalLight(0xfff1df,2.3);dayLight=light;nightSky=new THREE.Color(0x101918);light.position.set(3,5,4);scene.add(light);
      const rim=new THREE.DirectionalLight(0xa8cbff,1);rim.position.set(-3,2,-3);scene.add(rim);
      buildWorld();
      initializeHabitatAssets();
      resizeObserver=new ResizeObserver(resize);resizeObserver.observe(stage);resize();
      let last=performance.now();
      function frame(now){
        requestAnimationFrame(frame);
        const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;
        if(body&&automatic&&!paused)advanceWorld(dt,now);
        if(mixer&&!paused){
          rigIK?.restore();mixer.update(dt);
          for(const [action,end] of fading)if(mixer.time>=end){if(action!==current)action.stop();fading.delete(action);}
        }
        if(automatic&&!world.task&&now>=attentionUntil&&autoState!=="idle"&&((autoState==="listening"&&now>=waitingUntil)||(autoState!=="listening"&&now>=speechUntil)))state("idle");
        if(now>=speechUntil&&!replyPending){bubble.hidden=true;bx=by=null;}
        else if(!replyPending&&!bubble.hidden&&now>=pageAt&&pageIndex<pages.length-1){pageIndex++;showPage(now);}
        if(current){time.value=String(current.time);duration.textContent=current.time.toFixed(2)+" / "+current.getClip().duration.toFixed(2)+" s"}
        controls.update();scene.updateMatrixWorld(true);if(body&&automatic&&!paused){body.position.y=0;const p=niaPose;if(p?.seat&&world.task){const weight=Math.min(1,Math.max(0,(world.task.duration-world.task.elapsed)/1.15));niaSeatBlend=W.smooth(niaSeatBlend,weight,dt,5);alignSeat(body,model,p.seat,dt,niaSeatBlend);}else niaSeatBlend=0;}updateEmbodiment(dt);camera.updateMatrixWorld(true);anchor(dt);renderer.render(scene,camera);
      }
      requestAnimationFrame(frame);
    })().catch(e=>{initPromise=null;throw e});
    return initPromise;
  }
  function resize(){
    const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  }
  async function initializeHabitatAssets(){
    const A=window.NpcIntHabitatAssets;if(!A){q("[data-assets-summary]").textContent="GLB: falta el cargador";return;}
    try{
      const [{GLTFLoader},{NiaAssetLibrary}]=await Promise.all([import("three/addons/loaders/GLTFLoader.js"),import("./NIA_Biblioteca_Web_optimizada/asset-library.js?v=20261201-fix1")]);
      habitatAssets=A.create(THREE,new NiaAssetLibrary(new GLTFLoader(),A.BASE));
      for(const slot of assetSlots){try{habitatAssets.add(slot);}catch(e){console.error("NIA invalid placement",slot.id,e);}}
      await habitatAssets.init();habitatAssets.pump();showAssetCatalog();
    }catch(e){assetInitError=String(e?.message||e);q("[data-assets-status]").textContent="Biblioteca no disponible: "+assetInitError;q("[data-assets-summary]").textContent="GLB: "+assetInitError;console.warn("NIA assets",e);}
  }
  const assetSlots=[];

  function buildWorld(){
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(36,36),new THREE.MeshStandardMaterial({color:0x687f57,roughness:.96}));floor.rotation.x=-Math.PI/2;floor.position.y=-.035;scene.add(floor);
    const box=(x,y,z,w,h,d,color,parent=scene)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,roughness:.83}));m.position.set(x,y,z);parent.add(m);return m;};
    const slabs=[];const slab=(x,z,w,d,color)=>slabs.push({x,z,w,d,color});
    const cyl=(x,y,z,rt,rb,h,color,parent=scene)=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,20),new THREE.MeshStandardMaterial({color,roughness:.7}));m.position.set(x,y,z);parent.add(m);return m;};
    const slot=(id,asset,position,size,parent=scene,fallback=null,enabled=null,station=null,yaw=0,support=null,lift=0)=>assetSlots.push({id,asset,position,size,parent,fallback,enabled,station,yaw,support,lift});
    const place=id=>W.places.find(p=>p.id===id);
    const decor=(id,asset,x,z,w,h,d,yaw=0,parent=scene,y=0,enabled=null,station=null)=>{const fallback=box(x,y+h*.32,z,w*.9,h*.64,d*.9,0xa99d8a,parent);slot(id,asset,[x,y,z],[w,h,d],parent,fallback,enabled,station,yaw);};
    // Continuous landscaped paths connect every district. The actual route solver uses the same wall rectangles.
    slab(0,0,3.1,33,0xb9ac94);slab(0,0,33,2.5,0xb9ac94);slab(0,10.3,32,2.2,0xb9ac94);slab(0,-9.8,32,2.1,0xb9ac94);slab(10,0,2.2,26,0xb9ac94);slab(-10,0,2.2,26,0xb9ac94);
    slab(0,0,6,6,0xc8bca5);slab(-11.5,9.2,6.2,8.3,0x8b7650);
    for(const room of W.rooms){
      slab(room.x,room.z,room.w,room.d,room.color);const vertical=room.door==="west"||room.door==="east";
      const x=vertical?room.x+(room.door==="west"?-room.w/2:room.w/2):room.x,z=vertical?room.z:room.z+(room.door==="north"?-room.d/2:room.d/2);
      slab(x,z,vertical?1.35:1.8,vertical?1.8:1.35,0xd4b48a);
      // Cutaway architecture retains a clear view of characters and furniture.
      const light=new THREE.PointLight(0xffd8a1,0,5.8);light.position.set(room.x,2.2,room.z);scene.add(light);roomLights.push(light);
    }
    for(const o of W.obstacles)if(o.wall){const height=1.65;box(o.x,height/2,o.z,o.hx*2,height,o.hz*2,0xd9d0bf);box(o.x,height+.035,o.z,o.hx*2+.035,.07,o.hz*2+.035,0x80776b);}
    for(const sign of [-1,1]){box(sign*18,.25,0,.15,.5,36,0x7e8c72);box(0,.25,sign*18,36,.5,.15,0x7e8c72);}
    for(const p of W.places){
      const canvas=document.createElement("canvas");canvas.width=512;canvas.height=96;const ctx=canvas.getContext("2d");ctx.fillStyle="#20372fdd";ctx.fillRect(0,0,512,96);ctx.fillStyle="#f1f5f9";ctx.font="bold 32px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(p.label,256,48);
      const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,depthWrite:false}));sprite.position.set(p.x,.12,p.z);sprite.scale.set(1.5,.27,1);scene.add(sprite);labels3D.push({sprite,p});
    }
    const station=(id,asset,x,z,w,h,d,yaw=0)=>decor("station-"+id,asset,x,z,w,h,d,yaw,scene,0,null,id);
    station("book","interiors/cabinet_2",-6,-7.02,1.05,1.1,.38);
    station("workbench","deds_others/table_38",6,-7.02,1.2,.85,.7);
    station("kitchen","electronics_kitchen/stove_04",0,14.7,.94,1.1,.78);
    station("meal","deds_others/table_38",5,14.7,1.35,.78,.85);
    station("wash","bath_hygiene/washbasin_04",-13.3,-13,.85,1,.55);
    station("laundry","bath_hygiene/washing_machine_03",-8.6,-13.1,.85,1.15,.85);
    station("bench","chairs/chair_08",-1.9,1.35,.62,1.05,.65,0);
    station("seat","armchair/armchair_03",9,10.2,1.1,.98,.75,Math.PI);
    station("bunk","deds_others/bed_08",14,-13.8,1.1,.8,2.1);
    station("seeds","interiors/storage_box_1",-13,4.1,.85,.7,.65);
    decor("radio-stand","interiors/cabinet_1",0,7.4,.78,.75,.55);
    slot("station-music","entertainment/radio_03",[0,.75,7.4],[.66,.38,.45],scene,null,null,"music",0,"radio-stand");
    slot("station-tv","entertainment/tv_03",[-3.8,.75,14.6],[.95,.75,.35],scene,null,null,"tv",0,"club-cabinet");
    const nia=place("cuarto");
    station("bed","interiors/bed",14.5,1.15,1.1,.9,2.04);
    station("desk","deds_others/table_38",14.5,-1.15,.76,.76,1.3);
    for(const [id,x,z,bed,chair] of [["nia",13,0,"interiors/bed","chairs/chair_08"],["luma",-14,-1.2,"deds_others/bed_03","chairs/chair_04"],["teo",13,-8.5,"deds_others/bed_04","chairs/chair_12"]]){
      const sign=id==="luma"?-1:1;
      if(id!=="nia"){decor(id+"-bed",bed,x+sign*1.45,z+.75,1.1,.9,2.1);decor(id+"-desk","deds_others/table_42",x+sign*1.45,z-1.15,.76,.76,1.24);}
      decor(id+"-cabinet","interiors/cabinet_1",x-sign*1.45,z-1.65,.7,.76,.65);
      decor(id+"-chair",chair,x+sign*.7,z-1.15,.5,.9,.53,sign*Math.PI/2);
      decor(id+"-plant","interiors/plant_1",x-sign*1.7,z+1.75,.48,.75,.48);
      decor(id+"-art","interiors/painting_1",x+sign*2.36,z-.25,.52,.58,.08,Math.PI/2,scene,1.0);
      const unlock=key=>()=>world.lifeMind(id).decor.includes(key),support=id==="nia"?"station-desk":id+"-desk";
      slot(id+"-personal-art",id==="luma"?"interiors/painting_3":"interiors/painting_2",[x+sign*2.36,1.05,z-1.45],[.55,.65,.08],scene,null,unlock("art"),null,Math.PI/2);
      slot(id+"-personal-music","interiors/vinyl_player",[x+sign*1.45,.75,z-1.62],[.27,.16,.26],scene,null,unlock("music"),null,0,support);
      slot(id+"-personal-plant","interiors/flower",[x-sign*1.45,.8,z-1.65],[.23,.48,.23],scene,null,unlock("plant"),null,0,id+"-cabinet");
      slab(x,z,1.55,2.1,id==="luma"?0x9c88ad:id==="teo"?0x729f98:0xb18a64);
      const bedSupport=id==="nia"?"station-bed":id+"-bed";
      slot(id+"-personal-lamp","deds_others/lamps_03",[x-sign*1.61,.8,z-1.83],[.18,.28,.18],scene,null,unlock("lamp"),null,0,id+"-cabinet");
      slot(id+"-personal-radio","entertainment/radio_02",[x+sign*1.45,.75,z-.66],[.30,.19,.19],scene,null,unlock("radio"),null,0,support);
      slot(id+"-personal-pillow","interiors/pillow_2",[x+sign*1.45,.66,z+.3],[.42,.13,.36],scene,null,unlock("pillow"));
      slot(id+"-personal-books","entertainment/book_07",[x-sign*1.25,.8,z-1.65],[.21,.12,.20],scene,null,unlock("books"),null,0,id+"-cabinet");
      slot(id+"-personal-teapot","interiors/teapot",[x-sign*1.47,.8,z-1.43],[.16,.19,.16],scene,null,unlock("teapot"),null,0,id+"-cabinet");
      if(id!=="nia")decor(id+"-lamp","interiors/lamp",x+sign*1.45,z-1.15,.28,.45,.28,0,scene,.72);
    }
    decor("fridge","electronics_kitchen/refrigerator_03",1.45,14.65,.8,1.85,.86);
    decor("kitchen-cabinet","interiors/cabinet_1",-1.5,15,.65,.8,.65);
    slot("pot","electronics_kitchen/cooking_pot_02",[0,1.07,14.7],[.3,.22,.3],scene,null,null,null,0,"station-kitchen");
    for(const [j,x,z,yaw] of [[0,3.95,14.7,Math.PI/2],[1,6.05,14.7,-Math.PI/2],[2,5,15.55,Math.PI]])decor("dining-chair-"+j,"chairs/chair_08",x,z,.48,.94,.52,yaw);
    foodDisplay=new THREE.Group();scene.add(foodDisplay);
    slot("plate","interiors/plate",[5,.79,14.7],[.3,.06,.3],foodDisplay,null,()=>foodDisplay.visible,null,0,"station-meal");
    slot("food","foods/bread_03",[5,.83,14.7],[.18,.10,.18],foodDisplay,null,()=>foodDisplay.visible,null,0,"plate",.005);
    decor("dining-chair-front","chairs/chair_08",5,13.85,.48,.94,.52,0);
    decor("club-sofa","interiors/couch",-5.7,15.35,1.7,.95,.86,Math.PI/2);
    decor("club-table","deds_others/table_42",-6.4,14.35,.62,.62,.6);
    decor("club-cabinet","interiors/cabinet_1",-3.8,14.6,.75,.75,.55);
    decor("bath-mirror","interiors/mirror",-15.1,-13,.55,1.3,.25);
    decor("bath-toilet","bath_hygiene/toilet_02",-14.9,-11,.65,.8,.75);
    decor("bath-paper","bath_hygiene/toilet_paper_01",-15.4,-11,.14,.14,.14,0,scene,.72);
    decor("kitchen-bowl","electronics_kitchen/bowl",-1.5,15,.25,.12,.25,0,scene,.8);
    decor("laundry-storage","interiors/cabinet_1",-7.2,-13.2,.75,.8,.7);
    decor("library-chair","chairs/chair_04",-7.4,-7.2,.52,.95,.55,0);
    decor("library-table","deds_others/table_42",-7.45,-5.65,.7,.7,.65);
    decor("workshop-storage","interiors/cabinet_2",7.5,-7.7,1.15,1.1,.62);
    decor("sensor-table","interiors/table",6,4.5,1.2,.75,.72,0,scene,0,null,"sensor");
    slot("reading-book","entertainment/book_01",[-7.45,.70,-5.65],[.25,.08,.28],scene,null,null,null,0,"library-table");
    const water={x:0,z:-7.3};cyl(water.x,.15,water.z,.65,.7,.3,0x879e9a);cyl(water.x,.31,water.z,.56,.56,.04,0x60b8d4);cyl(water.x,.55,water.z,.08,.18,.5,0xa5b7b0);cyl(water.x,.79,water.z,.2,.1,.12,0x8dd3e3);
    for(const o of W.objects){
      const p=place(o.place);if(o.type==="farm"){
        const soil=box(p.x,.06,p.z-.95,2.4,.12,1.6,0x755138);const plants=[];
        for(let j=0;j<8;j++){const stem=new THREE.Group();stem.position.set(p.x-.85+(j%4)*.56,.14,p.z-1.4+Math.floor(j/4)*.75);scene.add(stem);
          const stalk=cyl(0,.22,0,.025,.035,.44,0x518646,stem);
          for(let k=0;k<3;k++){const leaf=new THREE.Mesh(new THREE.SphereGeometry(.13,8,6),new THREE.MeshStandardMaterial({color:0x72ad51}));leaf.scale.set(1.55,.38,.75);leaf.rotation.y=k*2.1;leaf.position.set(Math.sin(k*2.1)*.12,.19+k*.07,Math.cos(k*2.1)*.12);stem.add(leaf);}
          const fruit=new THREE.Mesh(o.id==="crop1"?new THREE.ConeGeometry(.11,.29,9):new THREE.SphereGeometry(.13,10,8),new THREE.MeshStandardMaterial({color:o.id==="crop1"?0xe99841:o.id==="crop2"?0xd4bd70:0xdd604f}));fruit.position.set(.08,.13,0);if(o.id==="crop1")fruit.rotation.z=Math.PI;stem.add(fruit);plants.push({stem,fruit});}
        farmMeshes.set(o.id,plants);farmSoils.set(o.id,soil);
      }
      const indicator=new THREE.Mesh(new THREE.SphereGeometry(.055,8,6),new THREE.MeshStandardMaterial({color:0x72d6b0,emissive:0x72d6b0,emissiveIntensity:.5}));indicator.position.set(p.x,1.18,p.z);scene.add(indicator);stationMeshes.set(o.id,indicator);
    }
    for(const person of world.residents){
      const group=new THREE.Group(),fallback=new THREE.Group(),col=person.id==="luma"?0xb68bdc:0x59a9ae,mat=new THREE.MeshStandardMaterial({color:col});group.add(fallback);group.position.set(person.position.x,0,person.position.z);
      const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.18,.55,4,12),mat);torso.position.y=.9;fallback.add(torso);
      const head=new THREE.Mesh(new THREE.SphereGeometry(.19,16,12),mat);head.position.y=1.48;fallback.add(head);
      const legs=[];for(const dx of [-.11,.11]){const leg=new THREE.Group();leg.position.set(dx,.65,0);const limb=new THREE.Mesh(new THREE.CapsuleGeometry(.075,.42,4,8),mat);limb.position.y=-.27;leg.add(limb);fallback.add(leg);legs.push(leg);}
      const canvas=document.createElement("canvas");canvas.width=256;canvas.height=64;const ctx=canvas.getContext("2d");ctx.fillStyle="#182b39";ctx.fillRect(0,0,256,64);ctx.font="bold 30px system-ui";ctx.fillStyle="#edf4fa";ctx.textAlign="center";ctx.fillText(person.name,128,43);const tag=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(canvas),depthWrite:false}));tag.position.y=1.95;tag.scale.set(.8,.2,1);group.add(tag);scene.add(group);residentMeshes.set(person.id,{group,fallback,legs,color:col,avatar:null});
    }

    const commons=place("community");
    const project=(id,asset,x,z,w,h,d)=>{const group=new THREE.Group();group.visible=false;scene.add(group);communityMeshes.set(id,group);decor("project-"+id,asset,x,z,w,h,d,0,group,0,()=>group.visible);return group;};
    const table=project("table","interiors/table",13.9,7.5,1.5,.8,.9);decor("community-chair-1","chairs/chair_08",12.8,7.5,.5,.95,.55,Math.PI/2,table,0,()=>table.visible);decor("community-chair-2","chairs/chair_04",15,7.5,.5,.95,.55,-Math.PI/2,table,0,()=>table.visible);
    project("library","interiors/cabinet_2",14.7,5.1,1.1,1.2,.6);project("garden","deds_others/plants_02",11.6,8,.55,.85,.55);
    for(const id of ["nia","luma","teo"])for(const [key,asset,size] of [["water","interiors/cup",[.12,.15,.12]],["meal","electronics_kitchen/bowl",[.19,.09,.19]],["book","entertainment/book_01",[.27,.07,.21]],["kitchen","electronics_kitchen/spoon_02",[.08,.25,.07]],["laundry","interiors/t_shirt",[.34,.25,.14]],["garden","bath_hygiene/watering_can_01",[.28,.28,.16]],["harvest","interiors/storage_box_2",[.24,.18,.20]],["workbench","interiors/storage_box_1",[.24,.16,.20]],["supply","interiors/storage_box_2",[.29,.23,.23]]])slot("held-"+id+"-"+key,asset,[0,-5,0],size,scene,null,()=>heldActivity(id)===key);
    heldCup=new THREE.Mesh(new THREE.CylinderGeometry(.065,.047,.12,12),new THREE.MeshStandardMaterial({color:0x77c7e8}));heldCup.visible=false;scene.add(heldCup);
    roomLamp=new THREE.Group();roomLamp.position.set(14.5,.65,-1.15);scene.add(roomLamp);roomLamp.visible=false;decor("nia-lamp","interiors/lamp",0,0,.35,.45,.35,0,roomLamp,0,()=>roomLamp.visible);
    const glow=new THREE.PointLight(0xffbf75,1.1,3);glow.position.y=.38;roomLamp.add(glow);
    roomAtlas=new THREE.Group();scene.add(roomAtlas);roomAtlas.visible=false;decor("nia-atlas","entertainment/book_03",14.5,-.8,.28,.09,.38,0,roomAtlas,.67,()=>roomAtlas.visible);
    roomPlant=new THREE.Group();roomPlant.position.set(-6.8,0,5.4);scene.add(roomPlant);decor("garden-project-plant","interiors/plant_1",0,0,.55,.95,.55,0,roomPlant);
    for(const [id,asset,x,z,support,size] of [["nia-monitor","interiors/pc_monitor",14.5,-1.15,"station-desk",[.48,.44,.22]],["nia-keyboard","interiors/keyboard",14.25,-.85,"station-desk",[.35,.05,.15]],["luma-study-book","entertainment/book_04",-15.45,-2.35,"luma-desk",[.26,.08,.24]],["teo-study-book","entertainment/book_02",14.45,-9.65,"teo-desk",[.25,.07,.22]],["radio-record","interiors/vinyl_record",.12,7.45,"radio-stand",[.23,.04,.23]],["kitchen-jar","interiors/jar_1",-1.6,15,"kitchen-cabinet",[.14,.23,.14]],["kitchen-bottle","interiors/bottle_1",-1.34,15,"kitchen-cabinet",[.12,.25,.12]]])slot(id,asset,[x,.7,z],size,scene,null,null,null,0,support,.005);
    slot("workbench-materials","interiors/storage_box_1",[5.69,.85,-7.02],[.31,.20,.24],scene,null,null,null,0,"station-workbench",.01);
    slot("workbench-parts","interiors/storage_box_2",[6.29,.85,-7.02],[.27,.15,.22],scene,null,null,null,0,"station-workbench",.01);
    slot("library-reading-book","entertainment/book_03",[-7.45,.7,-5.65],[.23,.06,.20],scene,null,null,null,0,"library-table",.01);
    slot("supply-store-box","interiors/storage_box_2",[-13,0.75,4.1],[.34,.22,.28],scene,null,null,null,0,"station-seeds",.01);
    for(const f of W.facilities){const group=new THREE.Group();group.visible=false;scene.add(group);communityMeshes.set("expansion-"+f.id,group);
      if(f.modular){for(const d of W.modularDesigns){const variant=new THREE.Group();variant.visible=false;group.add(variant);communityMeshes.set("design-"+f.id+"-"+d.id,variant);for(const [i,p] of d.parts.entries())decor("design-"+f.id+"-"+d.id+"-"+i,p.asset,f.x+p.dx,f.z+p.dz,...p.size,p.yaw,variant,0,()=>group.visible&&variant.visible);}}
      else decor("expansion-"+f.id,f.asset,f.x,f.z,...f.size,f.yaw,group,0,()=>group.visible);
    }
    const shelter=communityMeshes.get("expansion-shelter");box(-3,.025,-12,3,.04,3.1,0xc1b095,shelter);for(const o of W.shelterModules){box(o.x,.9,o.z,o.hx*2,1.8,o.hz*2,0xd4c9b7,shelter);box(o.x,1.835,o.z,o.hx*2+.035,.07,o.hz*2+.035,0x80776b,shelter);}
    slot("expansion-reading-book","entertainment/book_05",[3,.8,-12],[.26,.07,.22],scene,null,()=>world.facilityBuilt("reading"),null,0,"expansion-reading",.01);
    const tiles=window.NpcIntHabitatAssets.partitionSlabs(slabs),floorMaterials=new Map();for(const t of tiles){if(!floorMaterials.has(t.color))floorMaterials.set(t.color,new THREE.MeshStandardMaterial({color:t.color,roughness:.94}));const mesh=new THREE.Mesh(new THREE.PlaneGeometry(t.w,t.d),floorMaterials.get(t.color));mesh.rotation.x=-Math.PI/2;mesh.position.set(t.x,.027,t.z);scene.add(mesh);}
    for(const [x,z] of W.trees){cyl(x,.7,z,.16,.22,1.4,0x786344);const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(.85,1),new THREE.MeshStandardMaterial({color:0x547c48}));crown.position.set(x,1.9,z);scene.add(crown);}
  }
  function clearResidentAvatars(){
    for(const m of residentMeshes.values()){
      if(m.avatar){window.NpcIntResidentRig.dispose(m.avatar);m.group.remove(m.avatar.root);m.avatar=null;}
      m.ik=null;m.fallback.visible=true;
    }
  }
  function loadResidentAvatars(size,center,minY){
    if(!window.NpcIntResidentRig||!SkeletonUtils)return;
    for(const m of residentMeshes.values()){
      try{
        m.avatar=window.NpcIntResidentRig.create(THREE,SkeletonUtils.clone,model,clips,{scale:1.8/size.y,offset:{x:-center.x,y:-minY,z:-center.z},color:m.color,idle:policy.choose(clips,"idle"),walk:locomotionClip("walk"),run:locomotionClip("run"),sit:policy.chooseExact(clips,"chairSit"),talk:policy.chooseExact(clips,"talking")});
        m.group.add(m.avatar.root);m.ik=window.NpcIntRigIK?.create(THREE,m.avatar.model)||null;m.fallback.visible=false;
      }catch(e){console.warn("Resident FBX",e);m.fallback.visible=true;}
    }
  }
  // Seat coordinates are render-space contact targets, not walkable destinations.
  const seatSlots={seat:"station-seat",bench:"station-bench",meal:"dining-chair-front",tv:"club-sofa",desk:"nia-chair",book:"library-chair",hobbyStudy:"library-chair",restGarden:"expansion-restGarden",shelter:"expansion-shelter"};
  const seatCalibration={seat:{height:.46,back:.10},bench:{height:.46,back:.08},meal:{height:.46,back:.08},tv:{height:.47,back:.10},desk:{height:.46,back:.08},book:{height:.46,back:.08},hobbyStudy:{height:.46,back:.08},restGarden:{height:.46,back:.08},shelter:{height:.46,back:.08}};
  function seatContact(activity){
    const entry=habitatAssets?.loaded.get(seatSlots[activity]);if(!entry)return null;
    const m=entry.mesh,sz=m.userData.fittedSize;if(!sz)return null;
    const pos=m.getWorldPosition(new THREE.Vector3()),yaw=m.userData.facingYaw||0,cal=seatCalibration[activity],back=sz[2]*cal.back;
    return {x:pos.x-Math.sin(yaw)*back,z:pos.z-Math.cos(yaw)*back,y:pos.y+Math.min(.53,Math.max(.32,sz[1]*cal.height)),yaw};
  }
  function interactionYaw(id,activity){
    const actor=world.socialActor(id),slot=habitatAssets?.loaded.get("station-"+activity)||habitatAssets?.loaded.get("expansion-"+activity);
    const p=slot?.mesh?.getWorldPosition(new THREE.Vector3());
    if(p&&Math.hypot(p.x-actor.position.x,p.z-actor.position.z)>.1)return Math.atan2(p.x-actor.position.x,p.z-actor.position.z);
    return null;
  }
  function activityPose(id,activity,remaining){
    if(!activity)return null;
    const phase=remaining<1.15&&remaining>=0?"exit":"work";
    const seated=seatSlots[activity]&&seatContact(activity);
    if(seated){const actor=world.socialActor(id);if(Math.hypot(seated.x-actor.position.x,seated.z-actor.position.z)>2.3)return null;
      if(["book","hobbyStudy"].includes(activity)&&id!=="nia"&&(world.task?.object?.id==="book"||world.residents.some(p=>p.id!==id&&p.id<id&&p.hobby==="study"&&!p.path.length)))return null;}
    const variant=Math.floor(world.age/30)%3;
    const clip=policy.activityClip(clips,["restGarden","shelter"].includes(activity)?"seat":activity==="hobbyStudy"?"book":activity,phase,variant);
    if(!clip)return null;
    if(seatSlots[activity]&&!seated)return null;
    return {activity,phase,clip,seat:seated||null};
  }
  function alignSeat(root,rig,contact,dt,weight=1){
    if(!root||!rig||!contact)return;
    const hip=rig.getObjectByName("mixamorigHips")||rig.getObjectByName("Hips")||rig.getObjectByName("pelvis")||(()=>{let bone=null;rig.traverse(n=>{if(!bone&&n.isBone&&/(hips|pelvis)$/i.test(n.name))bone=n;});return bone;})();
    if(!hip)return;
    root.updateMatrixWorld(true);const p=hip.getWorldPosition(new THREE.Vector3());
    root.position.x+=(contact.x-p.x)*weight;root.position.z+=(contact.z-p.z)*weight;root.position.y+=(contact.y+.07-p.y)*weight;
  }
  function activeInteraction(id){
    const supply=world.supplyFor(id);if(supply?.stage==="deliver")return {key:"supply",elapsed:2,duration:4,carry:true};if(supply?.stage==="gather"){if(id==="nia"&&world.task?.kind==="observe"&&world.activeGoal?.key==="supply:gather")return {key:"supply",elapsed:world.task.elapsed,duration:world.task.duration};const actor=world.socialActor(id);if(id!=="nia"&&actor.activity==="supply"&&!actor.path.length)return {key:"supply",elapsed:Math.max(0,8-(actor.actionUntil-world.age)),duration:8};}
    if(id==="nia"){const t=world.task;if(t?.kind==="interact")return {key:t.object.id,verb:t.farmAction,elapsed:t.elapsed,duration:t.duration};
      if(t?.kind==="observe"&&world.activeGoal?.key==="facility:reading")return {key:"book",elapsed:t.elapsed,duration:t.duration};if(t?.kind==="observe"&&world.activeGoal?.key.startsWith("build:")&&world.buildingFor(id)?.stage===1)return {key:"workbench",elapsed:t.elapsed,duration:t.duration};
      if(t?.kind==="observe"&&world.activeGoal?.key.startsWith("order:"))return {key:"workbench",elapsed:t.elapsed,duration:t.duration};
      if(t?.kind==="observe"&&world.activeGoal?.key==="hobby:study")return {key:"book",elapsed:t.elapsed,duration:t.duration};return null;}
    const p=world.socialActor(id);if(!p?.activity||p.path.length)return null;
    const key=p.activity==="facility"&&p.facilityTarget==="reading"?"book":p.activity==="build"&&world.buildingFor(id)?.stage===1?"workbench":p.activity==="order"?"workbench":p.activity==="drink"?"water":p.activity==="hobby"&&p.hobby==="study"?"book":p.activity;
    const duration=key==="book"?12:W.objects.find(o=>o.id===key)?.duration||12;
    return {key,verb:p.farmVerb,elapsed:Math.max(0,duration-(p.actionUntil-world.age)),duration};
  }
  function heldActivity(id){
    const a=activeInteraction(id);if(!a)return null;
    if(a.key.startsWith("crop"))return a.verb==="Regar"?"garden":a.verb==="Cosechar"?"harvest":null;
    return ["water","meal","book","kitchen","laundry","workbench","supply"].includes(a.key)?a.key:null;
  }
  function updateHeld(id,root,ik){
    const action=activeInteraction(id),key=heldActivity(id);
    for(const k of ["water","meal","book","kitchen","laundry","garden","harvest","workbench","supply"]){const m=habitatAssets?.loaded.get("held-"+id+"-"+k)?.mesh;if(m)m.visible=false;}
    if(!automatic||paused||!ikEnabled||!ik||!root||!action||!key)return;
    const mesh=habitatAssets?.loaded.get("held-"+id+"-"+key)?.mesh;
    const progress=Math.max(0,Math.min(1,action.elapsed/Math.max(.01,action.duration))),envelope=Math.min(1,progress*5,(1-progress)*5);
    if(envelope<.08)return;
    const phase=action.elapsed*4,drink=key==="water"||key==="meal",both=key==="book"||key==="laundry"||key==="garden"||key==="workbench"||key==="supply";
    const lift=drink?.28+.18*Math.sin(phase*.55):key==="book"?.08:["kitchen","workbench"].includes(key)?.03*Math.sin(phase):key==="garden"?-.16:0;
    const height=drink?1.07+lift:key==="book"?1.04:key==="garden"?.83:key==="harvest"?.86:key==="supply"?.92:1.02+lift;
    const yaw=id==="nia"?root.rotation.y-modelFacing:root.rotation.y;
    const local=(x,y,z)=>new THREE.Vector3(x,y,z).applyAxisAngle(new THREE.Vector3(0,1,0),yaw).add(root.position);
    const goal=local(both?.12:.22,height,drink?.29:.40+(["kitchen","workbench"].includes(key)?.06*Math.sin(phase):0));
    const hand=ik.reach(goal,.72*envelope);
    if(!hand)return;
    if(both)ik.reach(local(-.13,height,.40),.6*envelope,"left");
    if(mesh){mesh.position.copy(hand);mesh.position.y-=mesh.userData.fittedSize[1]*.35;mesh.rotation.set(key==="garden"?.7*envelope:drink?-.22*Math.sin(phase*.55):0,yaw,0);mesh.visible=true;}
  }
  function updateEmbodiment(dt){
    for(const person of world.residents){
      const m=residentMeshes.get(person.id);if(!m)continue;
      const last=m.logicalPosition||person.position,dx=person.position.x-last.x,dz=person.position.z-last.z,distance=Math.hypot(dx,dz),speed=dt>0?distance/dt:0;m.logicalPosition={...person.position};
      if(distance>.0001&&distance<.3){const heading=Math.atan2(dx,dz);m.group.rotation.y+=W.angleDelta(heading,m.group.rotation.y)*(1-Math.exp(-dt*10));}
      m.group.position.set(person.position.x,0,person.position.z);
      const moving=person.path.length>0&&person.waitSince==null&&distance>.0001&&distance<.3;
      if(m.avatar){
        const act=!person.path.length?(person.activity==="facility"?person.facilityTarget:person.activity==="build"&&world.buildingFor(person.id)?.stage===1?"workbench":person.activity==="hobby"?({music:"hobbyMusic",study:"hobbyStudy",garden:"hobbyGarden"})[person.hobby]:person.activity==="order"?"workbench":person.activity==="drink"?"water":person.activity===person.home?"bed":person.activity):null;
        const pose=activityPose(person.id,act,person.actionUntil-world.age);
        const social=world.community.conversation,partner=social?.actors.includes(person.id)?social.actors.find(id=>id!==person.id):null;
        if(partner){const p=world.socialPosition(partner);m.group.rotation.y+=W.angleDelta(Math.atan2(p.x-person.position.x,p.z-person.position.z),m.group.rotation.y)*(1-Math.exp(-dt*10));}
        else if(pose?.seat)m.group.rotation.y+=W.angleDelta(pose.seat.yaw,m.group.rotation.y)*(1-Math.exp(-dt*10));else if(act){const yaw=interactionYaw(person.id,act);if(Number.isFinite(yaw))m.group.rotation.y+=W.angleDelta(yaw,m.group.rotation.y)*(1-Math.exp(-dt*10));}
        m.avatar.root.rotation.y=modelFacing;
        const talking=!moving&&social?.actors[social.index%2]===person.id;
        m.ik?.restore();window.NpcIntResidentRig.update(m.avatar,dt,moving?speed:0,world.gait,talking?"talk":pose?"activity":null,talking?null:pose?.clip);
        m.seatBlend=W.smooth(m.seatBlend||0,pose?.seat?Math.min(1,Math.max(0,(person.actionUntil-world.age)/1.15)):0,dt,5);if(pose?.seat)alignSeat(m.group,m.avatar.model,pose.seat,dt,m.seatBlend);updateHeld(person.id,m.group,m.ik);
      }
      else{const swing=moving?Math.sin(world.age*8)*.45:0;m.legs[0].rotation.x=swing;m.legs[1].rotation.x=-swing;}
    }
    for(const id of ["nia","luma","teo"])for(const key of Object.keys(W.decorGoods)){const mesh=habitatAssets?.loaded.get(id+"-personal-"+key)?.mesh;if(mesh)mesh.visible=world.lifeMind(id).decor.includes(key);}
    for(const f of W.facilities){const group=communityMeshes.get("expansion-"+f.id);if(group)group.visible=world.facilityBuilt(f.id);if(f.modular)for(const d of W.modularDesigns){const v=communityMeshes.get("design-"+f.id+"-"+d.id);if(v)v.visible=!!group?.visible&&world.modularBlueprint(f.id)?.id===d.id;}const accessory=habitatAssets?.loaded.get("expansion-reading-book")?.mesh;if(accessory)accessory.visible=world.facilityBuilt("reading");}
    for(const project of world.community.projects){const m=communityMeshes.get(project.id);if(m)m.visible=project.done;}
    const conversation=world.community.conversation,live=$(".npc-social-bubble");if(conversation){const speaker=conversation.actors[conversation.index%2],name=speaker==="nia"?"NIA":world.residents.find(p=>p.id===speaker)?.name;live.textContent=name+": "+conversation.lines[conversation.index];live.hidden=false;}else if(world.lastPassing?.until>world.age){live.textContent=world.lastPassing.actor.toUpperCase()+": "+world.lastPassing.text;live.hidden=false;}else live.hidden=true;
    for(const plot of world.farm.plots){for(const part of farmMeshes.get(plot.id)||[]){part.stem.visible=plot.stage!=="empty";part.stem.scale.setScalar(.12+.88*plot.growth);part.fruit.visible=plot.stage==="ready"||plot.growth>.72;part.fruit.scale.setScalar(Math.max(.2,Math.min(1,(plot.growth-.65)/.35)));}}
    for(const plot of world.farm.plots){const soil=farmSoils.get(plot.id);if(soil)soil.material.color.setRGB(.46-.20*plot.water,.32-.13*plot.water,.18-.07*plot.water);}
    for(const [id,mesh] of stationMeshes){const fault=world.incidents.some(i=>i.object===id&&i.status==="open");mesh.material.color.setHex(fault?0xf7a05b:world.stationOwner(id)?0xf3d18d:0x72d6b0);mesh.material.emissive.setHex(fault?0xf7a05b:world.stationOwner(id)?0xf3d18d:0x72d6b0);}
    for(const {sprite,p} of labels3D)sprite.visible=Math.hypot(camera.position.x-p.x,camera.position.z-p.z)>3||camera.position.y>5;
    if(heldCup)heldCup.visible=false;updateHeld("nia",body,rigIK);
    if(automatic&&!paused&&ikEnabled&&rigIK&&body&&world.speed<.03&&!niaPose?.seat&&!["jump","dance"].includes(world.task?.kind))rigIK.ground();
  }
  function neuralActive(){const n=window.NpcIntNeuralWeb?.state,q=window.NpcIntQwenBrowser;return !!(worldOn&&n?.enabled&&n.mode==="qwen"&&q?.state?.ready);}
  function scheduleDeliberation(now,available){
    if(!residentNeural||activeTurn||queued||planningJob)return;
    const job=residentNeural.tick({now,world,context:{extended:true,available,drives:brain.drives},backend:window.NpcIntQwenBrowser,enabled:neuralActive(),isCurrent:()=>neuralActive()&&automatic&&!paused&&!activeTurn&&!queued});
    if(job)planningJob=job.finally(()=>{planningJob=null;});
  }
  function availableActions(){return ["rest","observe","interact",...["walk","run"].filter(k=>locomotionClip(k)),...["dance","jump"].filter(k=>policy.chooseExact(clips,k))];}
  function contact(msg){if($("[data-contact]").textContent!==msg)$("[data-contact]").textContent=msg;const el=document.getElementById("nia-chat-status");if(el&&el.textContent!==msg)el.textContent=msg;}
  function locomotionClip(kind){
    const names=kind==="run"?["Running","Run","Run_Forward","Fast_Run"]:["Walking","Walking_(2)","Walking_(3)","Walking_with_style"];
    for(const n of names){const c=clips.find(c=>policy.normalize(c.name)===policy.normalize(n));if(c)return c;}
    return null;
  }
  // The supplied FBX contains authored in-place clips; do not strip hip tracks.
  function inPlace(clip){return clip;}
  function requestAction(intent){
    if(!body||!mixer||!automatic||paused)return {ok:false,reply:"Mi cuerpo aún no está disponible o está en modo de previsualización. Activa Auto para que pueda moverme."};
    const kind=intent.kind;
    if(kind==="interact"){
      const obj=W.objects.find(o=>o.id===intent.object),action=obj?.farm?world.farmAction(obj.id):null;
      if(obj?.farm&&!action)return {ok:false,reply:"Ahora no puedo utilizar "+obj.name+": el cultivo o los recursos no están listos."};
      if(intent.farmVerb&&intent.farmVerb!=="cultiva"&&!({siembra:"Sembrar",riega:"Regar",cosecha:"Cosechar"}[intent.farmVerb]===action))return {ok:false,reply:"En esa parcela la acción disponible es "+action+". No puedo hacer esa otra todavía."};
      if(!world.consider(kind,{drives:brain.drives}).accepted)return {ok:false,reply:"He recibido la sugerencia, pero prefiero terminar mi actividad."};
      if(!world.requestObject(intent.object,availableActions()))return {ok:false,reply:"No puedo acceder a ese objeto ahora."};
      worldKind="";return {ok:true,reply:action?"Voy a intentar "+action.toLowerCase()+" en "+obj.name+".":"Voy a acercarme y probar "+obj.name+"."};
    }
    const clip=kind==="walk"||kind==="run"?locomotionClip(kind):kind==="rest"?policy.choose(clips,"idle"):policy.chooseExact(clips,kind);
    if(!clip)return {ok:false,reply:"No tengo una animación compatible para esa acción."};
    if(!world.consider(kind,{drives:brain.drives}).accepted)return {ok:false,reply:"Ahora prefiero continuar con mi actividad."};
    if(!world.start(kind,"user",intent.target))return {ok:false,reply:"No puedo ejecutar esa acción aquí."};
    if(kind==="jump")world.task.duration=Math.max(.1,clip.duration);
    worldKind="";waitingUntil=0;return {ok:true,reply:({walk:"Voy a caminar por el entorno.",run:"Voy a correr hasta otro punto.",jump:"Voy a saltar.",dance:"Voy a bailar un momento.",rest:"Voy a detenerme y descansar."})[kind]};
  }
  function advanceWorld(dt,now){
    const before={...world.position}, busy=now<waitingUntil||now<speechUntil;
    let drives={};try{drives=brain.drives||{}}catch{}
    const available=availableActions(), attentive=now<attentionUntil;
    if(!neuralActive())world.clearNeuralAdvice();
    const snap=world.step(dt*simRate,{compact:true,extended:true,farm:true,community:true,society:true,avoidance:true,busy,attentive,autonomous:worldOn||world.activeGoal?.reason==="Solicitud del jugador",drives,available});
    if(world.task?.kind==="jump"&&world.task.elapsed===0){const clip=policy.chooseExact(clips,"jump");if(clip)world.task.duration=Math.max(.1,clip.duration);}
    const deltaX=snap.position.x-before.x,deltaZ=snap.position.z-before.z;
    const actualSpeed=dt>0?Math.hypot(deltaX,deltaZ)/dt:0;
    body.position.x=snap.position.x;body.position.z=snap.position.z;body.position.y=0;
    const conversation=world.community.conversation,partner=conversation?.actors.includes("nia")?world.socialPosition(conversation.actors.find(id=>id!=="nia")):null;
    const seatYaw=niaPose?.seat?.yaw,objectYaw=world.task?.object?interactionYaw("nia",world.task.object.id):world.task?.kind==="observe"&&(world.activeGoal?.key.startsWith("order:")||world.activeGoal?.key.startsWith("build:")&&world.buildingFor("nia")?.stage===1)?interactionYaw("nia","workbench"):world.task?.kind==="observe"&&world.activeGoal?.key.startsWith("facility:")?interactionYaw("nia",world.activeGoal.key.split(":")[1]):null;const look=partner?Math.atan2(partner.x-world.position.x,partner.z-world.position.z):Number.isFinite(seatYaw)?seatYaw:Number.isFinite(objectYaw)?objectYaw:attentive&&!["jump","interact"].includes(world.task?.kind)&&camera?Math.atan2(camera.position.x-body.position.x,camera.position.z-body.position.z):actualSpeed>.04?Math.atan2(deltaX,deltaZ):snap.yaw;
    body.rotation.y+=W.angleDelta(look+modelFacing,body.rotation.y)*(1-Math.exp(-dt*11));
    if(follow&&(deltaX||deltaZ)){controls.target.x+=deltaX;controls.target.z+=deltaZ;camera.position.x+=deltaX;camera.position.z+=deltaZ;}
    const task=world.task,kind=task?.kind||"";
    const gait=kind==="walk"||kind==="run"?kind:null;
    // Keep a standing pose while pivoting, then blend into the gait.
    const activity=task?.kind==="observe"&&world.activeGoal?.key.startsWith("facility:")?world.activeGoal.key.split(":")[1]:task?.kind==="observe"&&world.activeGoal?.key.startsWith("build:")&&world.buildingFor("nia")?.stage===1?"workbench":task?.kind==="observe"&&world.activeGoal?.key.startsWith("order:")?"workbench":task?.kind==="interact"?task.object?.id:task?.kind==="observe"&&world.activeGoal?.key.startsWith("hobby:")?({music:"hobbyMusic",study:"hobbyStudy",garden:"hobbyGarden"})[world.activeGoal.key.split(":")[1]]:task?.kind==="rest"?"floorRest":null;
    const pose=activityPose("nia",activity,task?task.duration-task.elapsed:0);
    niaPose=pose;
    const social=world.community.conversation, socialTalking=social?.actors.includes("nia"),visual=socialTalking?(social.actors[social.index%2]==="nia"?"talking":"listening"):pose?"activity:"+pose.activity+":"+pose.phase+":"+pose.clip.name:attentive&&!["jump","interact"].includes(kind)?(now<speechUntil?"talking":"listening"):gait&&actualSpeed<.09?"pivot":kind;
    if(visual!==worldKind){worldKind=visual;
      if(visual){
        const c=pose&&visual.startsWith("activity:")?pose.clip:visual==="walk"||visual==="run"?inPlace(locomotionClip(visual)):["pivot","rest","observe","interact"].includes(visual)?policy.choose(clips,"idle"):["talking","listening"].includes(visual)?policy.choose(clips,visual):policy.chooseExact(clips,visual);
        if(c){autoState="world";play(c,visual!=="jump"&&!(pose?.phase==="exit"&&visual.startsWith("activity:")),visual==="walk"||visual==="run"?visual:null);}
      }else state(now<speechUntil?"talking":now<waitingUntil?"listening":"idle");
    }
    if(current&&currentGait){
      const rate=Math.max(.25,Math.min(1.25,actualSpeed/world.gait[currentGait]));
      current.setEffectiveTimeScale(W.smooth(current.getEffectiveTimeScale(),rate,dt,12));
    }
    if(now-lastSave>=3000){lastSave=now;saveLife();}

    for(const e of world.drain()){if(e.type==="resident-request"){if(!activeTurn&&!replyPending&&!queued)print("initiative",world.socialActor(e.actor).name+">",e.description);}else if(e.type==="resident-initiative"){if(!activeTurn&&!replyPending&&!queued)print("initiative",e.actor==="nia"?brain.identity.name+">":world.socialActor(e.actor).name+">",e.description);}else if(e.type==="complete"){try{brain.remember("world",e.description,.44);}catch{} }else if(e.type==="goal-result"){try{brain.remember("world-goal",e.label+" — "+e.status+" ("+e.completedSteps+"/"+e.totalSteps+")",.55);}catch{}} }
    $("[data-goal]").textContent=snap.goal+(snap.plan?" · "+Math.min(snap.plan.cursor+1,snap.plan.steps.length)+"/"+snap.plan.steps.length:"");
    $("[data-world-status]").textContent=(task?.object?(task.farmAction||"Usando")+" · "+task.object.name:task?W.labels[task.kind]:busy?"En conversación":"En reposo")+(task?.waitSince!=null?" · Esperando paso":task&&!task.target&&task.duration?" · "+Math.min(100,Math.round(task.elapsed/task.duration*100))+"%":"")+" · "+world.dayState().clock;
    $("[data-energy]").textContent="Energía "+Math.round(snap.energy*100)+"% · interés social "+Math.round(snap.social*100)+"% · lugares observados "+Object.values(snap.siteMemory).filter(m=>m.observations>0).length+"/"+W.places.length+" · metas "+snap.goalHistory.filter(g=>g.status==="completed").length;
    if(now-lastPanel>=300){lastPanel=now;updatePanel(world.snapshot());scheduleDeliberation(now,available);}
    if(attentive)$("[data-world-status]").textContent="Atendiendo · "+Math.floor(snap.age)+" s de vida";
    if(replyPending&&now>=waitingUntil){contact("Procesamiento prolongado · "+(queued?queued+" mensajes en espera":"esperando al motor"));}else if(!replyPending&&now>=speechUntil&&now>=attentionUntil&&!activeTurn)contact("Disponible");
  }
  function frameBody(){
    if(!body)return;
    controls.target.set(body.position.x,rigHeight*.62,body.position.z);
    const fov=camera.fov*Math.PI/180, fit=rigHeight/(2*Math.tan(fov/2))*1.45/Math.min(1,camera.aspect);
    camera.position.set(body.position.x+fit*.5,rigHeight*1.22,body.position.z+fit*1.25);camera.lookAt(controls.target);
    controls.minDistance=.35;controls.maxDistance=fit*4;controls.update();
  }
  function dispose(obj){
    const geometries=new Set(),materials=new Set(),textures=new Set();
    obj.traverse(n=>{
      if(n.geometry)geometries.add(n.geometry);
      if(n.skeleton)n.skeleton.dispose();
      for(const m of Array.isArray(n.material)?n.material:[n.material])if(m){
        materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);
      }
    });
    textures.forEach(t=>t.dispose());materials.forEach(m=>m.dispose());geometries.forEach(g=>g.dispose());
  }
  function clearModel(){
    clearResidentAvatars();
    if(mixer&&model){mixer.stopAllAction();mixer.uncacheRoot(model)}
    if(body){scene.remove(body);dispose(body)}
    rigIK=null;fading.clear();currentGait=null;mixer=body=model=head=current=null;clips=[];time.value="0";duration.textContent="0.00 s";fillList();
    placeholder.hidden=false;bubble.hidden=true;info.textContent="Sin modelo";
  }
  async function load(source,remember){
    const token=++generation;
    setStatus("Cargando FBX…");
    let parsed;
    try{
      await init();
      const bytes=await source.arrayBuffer();
      if(token!==generation)return;
      const manager=new THREE.LoadingManager();
      let missing=false;
      manager.onError=()=>{missing=true;if(token===generation)setStatus("FBX cargado; faltan una o más texturas externas.")};
      parsed=new FBXLoader(manager).parse(bytes,"");
      if(token!==generation){dispose(parsed);return}
      parsed.updateMatrixWorld(true);
      let hasMesh=false;parsed.traverse(n=>{if(n.isMesh)hasMesh=true});
      if(!hasMesh)throw Error("El FBX no contiene una malla visible");
      const box=new THREE.Box3().setFromObject(parsed);
      const size=box.getSize(new THREE.Vector3()), center=box.getCenter(new THREE.Vector3());
      if(!Number.isFinite(size.y)||size.y<1e-6)throw Error("Dimensiones del personaje inválidas");
      clearModel();model=parsed;parsed=null;
      // Keep the imported hierarchy and original animation binding intact.
      body=new THREE.Group();const offset=new THREE.Group();
      offset.add(model);body.add(offset);scene.add(body);
      const scale=1.8/size.y;body.scale.setScalar(scale);
      offset.position.set(-center.x,-box.min.y,-center.z);rigHeight=1.8;
      model.traverse(n=>{if(n.isBone&&/(?:^|[:_]|[0-9])head$/i.test(n.name))head=n});
      if(!head)model.traverse(n=>{if(n.isBone&&/head$/i.test(n.name))head=n});
      clips=(model.animations||[]).filter(c=>c.tracks.length>0&&c.duration>0);
      loadResidentAvatars(size,center,box.min.y);
      mixer=new THREE.AnimationMixer(model);rigIK=window.NpcIntRigIK?.create(THREE,model)||null;
      mixer.addEventListener("finished",e=>{
        if(e.action!==current||!automatic||world.task)return;
        if(performance.now()<speechUntil&&autoState!=="idle")state("talking");
        else state("idle");
      });
      placeholder.hidden=true;body.position.set(world.position.x,0,world.position.z);body.rotation.y=world.yaw+modelFacing;worldKind="";fillList();frameBody();setAuto(true);
      if(latest&&performance.now()<speechUntil){showPage(performance.now());bubble.hidden=false;state("talking")}
      setStatus(clips.length+" acciones · "+[...residentMeshes.values()].filter(m=>m.avatar).length+" residentes FBX · "+(head?"Head detectado":"anclaje por altura")+" · IK "+(rigIK?.capabilities.hand?"mano":"sin mano")+"/"+(rigIK?.capabilities.feet||0)+" pies · "+(source.name||"FBX"));
      if(missing)setStatus("Modelo cargado; faltan texturas externas.");
      if(remember){
        try{await storage("put",source);if(token===generation&&!missing)setStatus(clips.length+" acciones · FBX guardado localmente")}
        catch(e){if(token===generation)setStatus("Modelo cargado; no se pudo guardar en caché local.")}
      }
    }catch(e){
      if(parsed)dispose(parsed);
      if(token===generation)setStatus("No se pudo cargar el FBX: "+String(e.message||e));
    }
  }
  function fillList(){
    const old=list.value,q=policy.normalize($('input[type="search"]').value);
    list.replaceChildren();
    clips.forEach((c,i)=>{
      if(q&&!policy.normalize(c.name+" "+policy.category(c.name)).includes(q))return;
      const option=document.createElement("option");option.value=String(i);
      option.textContent=c.name+" · "+c.duration.toFixed(2)+" s · "+c.tracks.length+" tracks";
      list.append(option);
    });
    if(Array.from(list.options).some(o=>o.value===old))list.value=old;
    info.textContent=clips.length+" acciones · "+list.options.length+" visibles";
    $("[data-preview]").disabled=!list.options.length;
  }
  function play(clip,repeat,gait=null){
    if(!clip||!mixer)return;
    const next=mixer.clipAction(clip);
    if(current===next&&repeat&&automatic&&next.isRunning()&&currentGait===gait)return;
    const previous=current, phase=previous&&currentGait&&gait?previous.time/previous.getClip().duration:0;
    const blend=currentGait&&gait ? .35 : .28;
    fading.delete(next);
    next.reset();next.enabled=true;next.setEffectiveWeight(1);next.setEffectiveTimeScale(gait ? .35 : 1);
    next.setLoop(repeat?THREE.LoopRepeat:THREE.LoopOnce,repeat?Infinity:1);
    next.clampWhenFinished=!repeat;
    if(phase&&gait)next.time=(phase%1)*clip.duration;
    if(previous&&previous!==next){previous.crossFadeTo(next,blend,false);fading.set(previous,mixer.time+blend+.02);}
    next.play();
    currentGait=gait;current=next;time.max=String(clip.duration);paused=false;playButton.textContent="Pausa";
    info.textContent=(automatic?"Auto · ":"Preview · ")+clip.name+" · "+clip.tracks.length+" tracks";
  }
  function state(s){
    autoState=s;
    if(!automatic||!mixer)return;
    const c=policy.choose(clips,s);
    if(c)play(c,s==="idle"||s==="listening"||s==="talking"||s==="sad"||s==="happy");
  }
  function setAuto(on){
    automatic=Boolean(on);autoButton.setAttribute("aria-pressed",String(automatic));
    if(automatic){worldKind="";state(performance.now()<speechUntil?"talking":performance.now()<waitingUntil?"listening":"idle");}
  }
  function preview(c){if(!c||!mixer)return;setAuto(false);play(c,loop.checked)}
  function anchor(dt){
    if(bubble.hidden||!body)return;
    const pos=new THREE.Vector3();
    if(head){head.getWorldPosition(pos);pos.y+=rigHeight*.16}
    else pos.set(body.position.x,rigHeight*1.10,body.position.z);
    pos.project(camera);
    if(pos.z<-1||pos.z>1||Math.abs(pos.x)>1.2||Math.abs(pos.y)>1.2){bubble.style.visibility="visible";bubble.style.left="50%";bubble.style.top="42%";return}
    bubble.style.visibility="visible";
    const w=stage.clientWidth,h=stage.clientHeight,half=Math.min(bubble.offsetWidth/2,w/2);
    const x=Math.max(half+10,Math.min(w-half-10,(pos.x+1)*w/2));
    const y=Math.max(bubble.offsetHeight+14,Math.min(h-10,(1-pos.y)*h/2));
    bx=bx===null?x:W.smooth(bx,x,dt);by=by===null?y:W.smooth(by,y,dt);
    bubble.style.left=bx+"px";bubble.style.top=by+"px";
    bubble.style.setProperty("--tail-x",Math.max(20,Math.min(bubble.offsetWidth-20,(pos.x+1)*w/2-bx+bubble.offsetWidth/2))+"px");
  }
  function showPage(now){
    $("[data-speech]").textContent=pages[pageIndex]||"";$("[data-page]").textContent=pages.length>1?(pageIndex+1)+" / "+pages.length:"";pageAt=now+Math.max(3200,(pages[pageIndex]||"").length*55);
  }
  function say(text){
    latest=String(text||"").trim();if(!latest)return;
    pages=W.pageText(latest,125);pageIndex=0;const now=performance.now();speechUntil=now+pages.reduce((sum,p)=>sum+Math.max(3200,p.length*55),0)+900;
    waitingUntil=0;replyPending=false;attentionUntil=Math.max(attentionUntil,now+Math.min(5500,speechUntil-now));contact("NIA está respondiendo");showPage(now);bubble.hidden=false;
    let mood="";try{mood=typeof brain!=="undefined"?brain.moodLabel():""}catch{}
    if(!["jump","interact"].includes(world.task?.kind)){state(policy.classify(latest,mood));worldKind="talking";}
    clearTimeout(timer);
    timer=setTimeout(()=>{bubble.hidden=true;if(automatic&&!world.task)state("idle")},speechUntil-performance.now());
  }
  function handleLine(line){
    if(!(line instanceof HTMLElement)||!line.classList.contains("line"))return;
    if(line.classList.contains("user")){
      waitingUntil=performance.now()+90000;speechUntil=0;clearTimeout(timer);replyPending=true;attentionUntil=performance.now()+2200;$("[data-speech]").textContent="Te escucho…";$("[data-page]").textContent="";bubble.hidden=false;contact("Mensaje recibido · procesando");if(!["jump","interact"].includes(world.task?.kind)){worldKind="";state("listening");}
    }else if(line.classList.contains("npc")||line.classList.contains("initiative")){
      const clone=line.cloneNode(true);clone.querySelector(".prefix")?.remove();say(clone.textContent);
    }
  }
  const observer=new MutationObserver(records=>records.forEach(r=>r.addedNodes.forEach(handleLine)));
  observer.observe(transcript,{childList:true});
  const lastLine=transcript.querySelectorAll(".line.npc,.line.initiative");
  if(lastLine.length)handleLine(lastLine[lastLine.length-1]);
  file.addEventListener("change",()=>{if(file.files[0])load(file.files[0],true);file.value=""});
  $("[data-reset]").addEventListener("click",async()=>{
    ++generation;if(body)clearModel();try{await storage("delete")}catch{}
    await loadDefault();
  });
  autoButton.addEventListener("click",()=>setAuto(!automatic));
  $("[data-preview]").addEventListener("click",()=>preview(clips[Number(list.value)]));
  list.addEventListener("dblclick",()=>preview(clips[Number(list.value)]));
  $('input[type="search"]').addEventListener("input",fillList);
  playButton.addEventListener("click",()=>{if(!current)return;paused=!paused;playButton.textContent=paused?"Reanudar":"Pausa"});
  loop.addEventListener("change",()=>{if(current&&!automatic){current.setLoop(loop.checked?THREE.LoopRepeat:THREE.LoopOnce,loop.checked?Infinity:1);current.clampWhenFinished=!loop.checked}});
  $("[data-frame]").addEventListener("click",frameBody);
  time.addEventListener("input",()=>{if(current&&mixer){setAuto(false);paused=true;playButton.textContent="Reanudar";current.time=Number(time.value);mixer.update(0)}});
  $("[data-life]").addEventListener("click",()=>{worldOn=!worldOn;$("[data-life]").setAttribute("aria-pressed",String(worldOn));if(!worldOn){world.clearNeuralAdvice();if(world.activeGoal)world.finishGoal("interrupted","Autonomía desactivada");if(world.task?.source==="auto"){world.task=null;world.speed=0;worldKind="";state("idle");}saveLife();}});
  $("[data-speed]").addEventListener("change",e=>{simRate=[1,2,4].includes(Number(e.target.value))?Number(e.target.value):1;});
  $("[data-map]").addEventListener("click",()=>{if(!camera||!controls)return;follow=false;$("[data-follow]").setAttribute("aria-pressed","false");controls.target.set(0,0,0);controls.maxDistance=65;camera.position.set(0,49,32);controls.update();});
  $("[data-ik]").addEventListener("click",()=>{ikEnabled=!ikEnabled;$("[data-ik]").setAttribute("aria-pressed",String(ikEnabled));if(!ikEnabled)rigIK?.restore();for(const m of residentMeshes.values())m.ik?.restore();$("[data-ik]").textContent=ikEnabled?"IK activo":"IK desactivado";contact(ikEnabled?"IK experimental activado":"IK experimental desactivado");});
  $("[data-farm]").addEventListener("click",()=>{if(!camera||!controls)return;follow=false;$("[data-follow]").setAttribute("aria-pressed","false");controls.target.set(-11,0,9.5);controls.maxDistance=70;camera.position.set(-8,13,20);controls.update();});
  $("[data-community]").addEventListener("click",()=>{if(!camera||!controls)return;follow=false;$("[data-follow]").setAttribute("aria-pressed","false");controls.target.set(13,.4,6.5);controls.maxDistance=70;camera.position.set(7,10,13);controls.update();});
  $("[data-room]").addEventListener("click",()=>{if(!camera||!controls)return;follow=false;$("[data-follow]").setAttribute("aria-pressed","false");controls.target.set(13,.55,0);controls.maxDistance=70;camera.position.set(7.8,7,6.5);controls.update();});
  $("[data-follow]").addEventListener("click",()=>{follow=!follow;$("[data-follow]").setAttribute("aria-pressed",String(follow));if(follow)frameBody();});
  // Physical requests and grounded world questions bypass neural paraphrasing.
  // The same action executor serves symbolic and Qwen modes.
  if(typeof send==="function"){
    const originalCommand=command;
    command=function(raw){
      const cmd=String(raw).trim();
      if(/^\/gait(?:\s|$)/i.test(cmd)){
        const [,kind,value]=cmd.split(/\s+/);
        if(kind==="facing"&&value!==undefined&&Number.isFinite(Number(value))){modelFacing=W.angleDelta(Number(value)*Math.PI/180,0);if(body)body.rotation.y=world.yaw+modelFacing;saveLife();}
        else if(kind&&value!==undefined&&!world.setGait(kind,Number(value))){print("system","GAIT>","Uso: /gait walk 0.82 · /gait run 1.65 · /gait facing 180. Velocidad entre 0.25 y 4 m/s.");return;}
        else if(kind&&value!==undefined)saveLife();
        print("system","GAIT>","Walk "+world.gait.walk+" m/s · Run "+world.gait.run+" m/s · Frente "+Math.round(modelFacing*180/Math.PI)+"°");return;
      }
      if(/^\/projects(?:\s|$)/i.test(cmd)){print("system","PROYECTOS>",world.projectSummary().map(p=>p.name+" · "+p.stage+"/"+p.total+" · "+(p.done?"completado":p.next)).join("\n"));return;}
      if(/^\/life(?:\s|$)/i.test(cmd)){
        const s=world.snapshot(), p=s.plan;
        const steps=p?p.steps.map((x,j)=>(j<p.cursor?"✓":j===p.cursor?"→":"·")+" "+W.labels[x.kind]+(x.target?" → "+x.target:"")).join(" | "):"Sin plan activo";
        const recent=s.goalHistory.slice(-4).map(g=>g.label+" ["+g.status+"]").join(" | ")||"Sin resultados";
        print("system","LIFE>","Meta: "+s.goal+" · Motivo: "+(p?.reason||"Sin meta activa")+" · Plan: "+steps+" · Experiencias recientes: "+recent+" · Memoria: "+lifeStorage);
        return;
      }
      const result=originalCommand(raw);if(/^\/reset(?:\s|$)/i.test(String(raw))){world.reset();activeTurn=null;saveLife();worldKind="";speechUntil=0;waitingUntil=0;attentionUntil=0;replyPending=false;bubble.hidden=true;if(body){body.position.set(0,0,0);body.rotation.y=modelFacing;frameBody();state("idle");}}return result;};
    const originalSend=send;
    async function processTurn(text,id){
      activeTurn={id,answered:false};replyPending=true;waitingUntil=performance.now()+90000;
      const addressed=world.addressUser(text);const episode=world.episodes.find(e=>e.id===id);if(episode)episode.recipient=addressed.id;
      if(addressed.id!=="nia"){markHumanActivity();print("user",brain.relation.name+">",text);print("npc",world.socialActor(addressed.id).name+">",world.residentReply(addressed.id,addressed.text));activeTurn=null;saveLife();replyPending=false;return;}
      const intent=world.interpret(addressed.text), affinity=brain.relationshipModel?.trust??brain.relation?.trust??0;
      // Attention is negotiable, but direct messages are never silently discarded.
      world.acknowledge(text,{drives:brain.drives,affinity,query:!!intent?.query,override:!!intent?.query});
      if((!intent||intent.query&&!intent.topic)&&/gustaria hacer|quisieras hacer|quieres hacer|planes para hoy|por que decidiste|por que elegiste|razonamiento|como decides|hipotesis|aspiracion|meta personal|sueno a futuro|proposito personal|personalidad|como has cambiado|credito|dinero|inventario|compr|decor|profesi|habilidad|clima|lluvia|temperatura|gracias|bien hecho/i.test(addressed.text.normalize("NFD").replace(/[\u0300-\u036f]/g,""))){markHumanActivity();print("user",brain.relation.name+">",text);print("npc",brain.identity.name+">",world.residentReply("nia",addressed.text));activeTurn=null;saveLife();replyPending=false;return;}
      if(intent){
        markHumanActivity();print("user",brain.relation.name+">",text);
        let reply;
        if(intent.query){
          if(intent.topic==="community")reply=world.communityReply();
          else if(intent.topic==="social")reply=world.socialReply();
          else if(intent.topic==="hobby")reply="Mis aficiones actuales son "+Object.entries(world.community.hobbies.nia).sort((a,b)=>b[1]-a[1]).map(([k,v])=>({music:"música",study:"lectura",garden:"jardinería"})[k]+" "+Math.round(v*100)+"%").join(", ")+". He dedicado tiempo libre a "+world.community.activities.nia+" actividades.";
          else if(intent.topic==="farm")reply=world.farmReply();
          else if(intent.topic==="object"){reply=world.objectReply(intent.object);const binding=habitatAssets?.statusFor(intent.object);if(binding?.state==="ready"&&binding.actions.length)reply+=" En esta estación puedo "+binding.actions.join(" o ")+".";}
          else if(intent.topic==="perception")reply=world.visible.length?"Ahora percibo "+world.visible.map(id=>W.objects.find(o=>o.id===id).name).join(", ")+".":"No detecto ninguna estación dentro de mi campo de percepción actual.";
          else if(intent.topic==="residents")reply=world.residents.map(p=>p.name+" es "+p.role.toLowerCase()+"; nos hemos encontrado "+p.meetings+" veces y nuestra confianza es "+Math.round(p.trust*100)+"%").join(". ")+".";
          else if(intent.topic==="events")reply=world.incidents.length?world.incidents.slice(-3).map(i=>W.objects.find(o=>o.id===i.object).name+" está "+(i.status==="open"?"averiada":"reparada")).join(". "):"No he registrado ninguna avería todavía.";
          else if(intent.topic==="personality")reply="Mis experiencias cambian mis tendencias: cooperación "+Math.round(world.traits.cooperation*100)+"%, paciencia "+Math.round(world.traits.patience*100)+"%, confianza "+Math.round(world.traits.confidence*100)+"%.";
          else if(intent.topic==="purpose"){const plans=world.projectSummary();reply="Mi propósito es "+world.identity.purpose.toLowerCase()+". "+plans.map(p=>p.done?p.name+": terminado":p.name+": "+p.stage+"/"+p.total+", siguiente paso: "+p.next).join(". ")+". "+world.reflection;}
          else if(intent.topic==="memory"){const records=world.recall(text);reply=records.length?"Recuerdo estos mensajes tuyos: "+records.map(e=>"«"+e.text+"»").join("; ")+".":"No encuentro un recuerdo previo relacionado con eso.";}
          else if(intent.topic==="map")reply="Hay "+W.places.length+" zonas, incluido mi cuarto con cama y escritorio. He observado "+Object.values(world.siteMemory).filter(m=>m.observations>0).length+".";
          else if(intent.topic==="learning")reply=world.findings.length?world.findings.slice(-2).map(f=>f.conclusion).join(" ")+" "+world.reflection:"Tengo "+world.inventory.notes+" registros y "+world.inventory.parts+" piezas. "+world.reflection;
          else if(intent.detail)reply="Hambre "+Math.round(world.needs.hunger*100)+"%, cansancio "+Math.round(world.needs.fatigue*100)+"%, energía "+Math.round(world.energy*100)+"%, necesidad de higiene "+Math.round(world.needs.hygiene*100)+"%, ropa por lavar "+Math.round(world.needs.laundry*100)+"%, sed "+Math.round(world.needs.thirst*100)+"%, aburrimiento "+Math.round(world.needs.boredom*100)+"%, interés por aprender "+Math.round(world.needs.knowledge*100)+"%.";
          else reply=world.describe();
        }else reply=requestAction(intent).reply;
        try{brain.remember("world-interaction",String(text)+" → "+reply,.48);}catch{}
        print("npc",brain.identity.name+">",reply);
      }else{
        try{if(planningJob)await planningJob;await Promise.resolve(originalSend(text));}
        catch(e){console.warn("NIA turn",e);}
        if(activeTurn?.id===id&&!activeTurn.answered){
          activeTurn.failed=true;print("npc",brain.identity.name+">","Recibí tu mensaje, pero no conseguí formular una respuesta fiable. "+world.describe());
        }
      }
      if(activeTurn?.id===id&&!activeTurn.answered)world.answer(id,"","failed");
      if(activeTurn?.id===id)activeTurn=null;
      saveLife();replyPending=false;
    }
    send=function(raw){
      const text=String(raw||"").trim();if(!text)return;
      if(text.startsWith("/")){if(/^\/reset(?:\s|$)/i.test(text)&&(activeTurn||queued)){contact("Hay una respuesta en curso; termina antes de reiniciar");return;}transcript.classList.add("show-debug");document.getElementById("nia-debug")?.setAttribute("aria-pressed","true");return originalSend(text);}
      const id=world.receive(text);saveLife();queued++;contact(queued>1?"Mensaje recibido · "+queued+" en espera":"Mensaje recibido");
      turnChain=turnChain.catch(()=>{}).then(async()=>{queued--;await processTurn(text,id);}).catch(err=>{world.answer(id,"","failed");activeTurn=null;replyPending=false;saveLife();contact("Error al procesar el mensaje");console.warn(err);});
      return turnChain;
    };
  }
  const previousPrint=print;
  // Restore recent chat visually without replaying speech animations.
  if(world.age>0){const startup=transcript.querySelectorAll(".line.npc");for(const line of startup)if(line.textContent.includes("Estoy activo. Puedes hablarme."))line.remove();}
  for(const e of world.episodes.slice(-12)){if(e.status==="answered"||e.status==="deferred"||(e.status==="failed"&&e.reply)){previousPrint("user",brain.relation.name+">",e.text);if(e.reply)previousPrint("npc",e.recipient&&e.recipient!=="nia"?world.socialActor(e.recipient).name+">":brain.identity.name+">",e.reply);}}
  observer.takeRecords();
  for(const e of world.episodes.filter(e=>e.status==="received")){world.answer(e.id,"El mensaje quedó pendiente al cerrar la sesión.","failed");previousPrint("user",brain.relation.name+">",e.text);previousPrint("system","MEMORIA>","Mensaje pendiente de la sesión anterior. Puedes volver a enviarlo.");}
  observer.takeRecords();saveLife();
  print=function(kind,prefix,text){
    if(kind==="initiative"&&(activeTurn||replyPending||queued||(world.task&&world.commitment()>.48))&&!/peligro|amenaza|auxilio/i.test(String(text)))return;
    if(kind==="npc"&&activeTurn?.answered)return;
    if(kind==="npc"&&activeTurn&&!activeTurn.answered){world.answer(activeTurn.id,text,activeTurn.failed?"failed":"answered");activeTurn.answered=true;}
    return previousPrint(kind,prefix,text);
  };
  fillList();
  // The canonical NIA body is served by GitHub Pages, not selected by each user.
  async function loadDefault(){
    const token=++generation;
    setStatus("Cargando cuerpo 3D de NIA-01…");
    try{
      let blob=null,loadedName=DEFAULT_FBX;
      for(const name of FBX_CANDIDATES){const response=await fetch(new URL(encodeURIComponent(name),document.baseURI),{cache:"default"});if(!response.ok)continue;const candidate=await response.blob();if(candidate.size>=27&&!candidate.type.includes("text/html")){blob=candidate;loadedName=name;break;}}
      if(!blob)throw Error("FBX no encontrado");
      if(token!==generation)return;
      if(blob.size<27||blob.type.includes("text/html"))throw Error("El recurso no es un FBX");
      await load(new File([blob],loadedName,{type:"application/octet-stream"}),false);
    }catch(e){
      if(token!==generation)return;
      // Preserve compatibility with the previous local-import version.
      try{const saved=await storage("get");if(token!==generation)return;if(saved){await load(saved,false);return}}catch{}
      if(token===generation)setStatus("Cuerpo predeterminado no disponible ("+String(e.message||e)+"). Falta publicar "+DEFAULT_FBX+" en la raíz del repositorio.");
    }
  }
  loadDefault();
})();
