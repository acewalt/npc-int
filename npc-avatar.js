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
  let pages=[],pageIndex=0,pageAt=0,bx=null,by=null,worldOn=true,worldKind="",follow=true,attentionUntil=0,replyPending=false,activeTurn=null,queued=0,turnChain=Promise.resolve(),roomLamp=null,roomPlant=null,roomAtlas=null,dayLight=null,nightSky=null,planningJob=null,lastPlanning=0,rigIK=null,heldCup=null,ikEnabled=false;
  const residentMeshes=new Map(),stationMeshes=new Map(),labels3D=[],farmMeshes=new Map(),communityMeshes=new Map();
  let habitatAssets=null,foodDisplay=null;
  const DEFAULT_FBX="NPC.fbx";
  const FBX_CANDIDATES=[DEFAULT_FBX,"npc.fbx"];
  world.farmEnabled=true;world.communityEnabled=true;
  host.innerHTML='<header class="npc-avatar-head"><strong>NIA-01 / HÁBITAT</strong><label class="npc-avatar-upload">Cambiar modelo<input type="file" accept=".fbx" aria-label="Importar personaje FBX"></label><button data-reset type="button">Restaurar cuerpo</button><button data-life type="button" aria-pressed="true">Vida autónoma</button><button data-follow type="button" aria-pressed="true">Seguir cámara</button><button data-map type="button">Vista general</button><button data-room type="button">Cuarto</button><button data-farm type="button">Granja</button><button data-community type="button">Comunidad</button><button data-ik type="button" aria-pressed="false" title="IK experimental: activa solo para comprobar el rig">IK prueba</button><span class="npc-avatar-status" role="status">Cargando cuerpo 3D de NIA-01…</span></header><div class="npc-avatar-stage"><div class="npc-avatar-placeholder">NIA-01<br>Personaje 3D · FBX</div><div class="npc-contact" role="status" data-contact>Disponible</div><canvas class="npc-minimap" width="180" height="180" aria-label="Mapa del hábitat"></canvas><div class="npc-world-hud"><strong data-goal>Reconocer el entorno</strong><span data-world-status>Inicio de vida</span><span data-energy></span></div><div class="npc-social-bubble" hidden role="status"></div><div class="npc-avatar-bubble" hidden><span data-speech></span><small data-page></small></div></div><details class="npc-animation-panel"><summary>Biblioteca de animaciones</summary><div class="npc-avatar-controls"><button data-auto type="button" aria-pressed="true">Auto</button><button data-preview type="button">Previsualizar</button><button data-play type="button">Pausa</button><button data-frame type="button">Encuadrar</button><label><input type="checkbox" data-loop checked> Loop</label><input type="search" placeholder="Buscar acción…" aria-label="Buscar acción"><select size="4" aria-label="Acciones del FBX"></select><input data-time type="range" min="0" max="1" step="0.01" value="0" aria-label="Tiempo de animación"><span data-duration>0.00 s</span></div><div class="npc-avatar-info">Sin modelo</div></details>';
  const $=s=>host.querySelector(s);
  const stage=$(".npc-avatar-stage"), bubble=$(".npc-avatar-bubble"), placeholder=$(".npc-avatar-placeholder"), status=$(".npc-avatar-status"), info=$(".npc-avatar-info"), list=$("select"), file=$('input[type="file"]'), time=$("[data-time]"), duration=$("[data-duration]"), autoButton=$("[data-auto]"), playButton=$("[data-play]"), loop=$("[data-loop]");
  const panel=document.createElement("aside");panel.className="nia-inspector";
  panel.innerHTML='<header><strong>Estado de NIA</strong><span data-life-age>0 s</span></header><div class="nia-tabs" role="tablist" aria-label="Estado interno"><button type="button" role="tab" aria-selected="true" data-tab="mind">Mente</button><button type="button" role="tab" aria-selected="false" data-tab="world">Mundo</button><button type="button" role="tab" aria-selected="false" data-tab="projects">Proyectos</button><button type="button" role="tab" aria-selected="false" data-tab="farm">Granja</button><button type="button" role="tab" aria-selected="false" data-tab="residents">Residentes</button><button type="button" role="tab" aria-selected="false" data-tab="journal">Diario</button></div><section data-panel="mind"><div class="nia-meters"></div><h4>Plan actual</h4><p data-reason></p><ol data-plan></ol><h4>Experiencia acumulada</h4><p data-inventory></p></section><section data-panel="world" hidden><h4>Estaciones del hábitat</h4><p data-assets-status>Biblioteca 3D pendiente</p><div data-objects></div><details class="nia-catalog"><summary>Catálogo de modelos</summary><input type="search" data-assets-search placeholder="Buscar: cama, asiento, alimentos…" aria-label="Buscar modelos"><div data-assets-results></div></details></section><section data-panel="projects" hidden><h4>Propósito personal</h4><p data-purpose></p><p data-reflection></p><div data-projects></div></section><section data-panel="farm" hidden><h4>Despensa comunitaria</h4><p data-food></p><div data-crops></div><h4>Producción acumulada</h4><p data-production></p></section><section data-panel="residents" hidden><h4>Habitantes del mundo</h4><div data-residents></div><h4>Relaciones</h4><div data-relations></div><h4>Proyectos colectivos</h4><div data-community-projects></div><h4>Conversaciones del mundo</h4><div data-social-dialogue></div><h4>Personalidad adaptativa</h4><div data-traits></div><h4>Acontecimientos</h4><div data-incidents></div></section><section data-panel="journal" hidden><h4>Descubrimientos</h4><div data-findings></div><h4>Experiencias recientes</h4><div data-journal></div><h4>Conversaciones recordadas</h4><div data-episodes></div></section>';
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
    if(dayLight){const brightness=.28+.72*Math.max(0,Math.sin(Math.PI*Math.min(1,s.day.fraction/.75)));dayLight.intensity=brightness*2.3;if(renderer&&nightSky){nightSky.setRGB(.04+.12*brightness,.07+.13*brightness,.10+.15*brightness);renderer.setClearColor(nightSky);}}
    if(roomLamp)roomLamp.visible=s.achievements.some(a=>a.id==="lamp");
    if(roomAtlas)roomAtlas.visible=s.achievements.some(a=>a.id==="atlas");
    if(roomPlant){const p=s.projects.find(p=>p.id==="garden");roomPlant.scale.setScalar(.35+.65*(p?.stage||0)/4);}

    q("[data-life-age]").textContent="Día "+s.day.number+" · "+s.day.phase+" · "+Math.floor(s.age/60)+" min de vida";
    for(const [key] of meters){const v=s[key]??s.needs[key]??0;q('[data-meter="'+key+'"]').value=v;q('[data-value="'+key+'"]').textContent=Math.round(v*100)+"%";}
    q("[data-reason]").textContent=s.plan?.reason||"Evaluando la próxima actividad.";
    const plan=q("[data-plan]");plan.replaceChildren();for(const [j,step] of (s.plan?.steps||[]).entries()){const li=document.createElement("li");li.className=j<s.plan.cursor?"done":j===s.plan.cursor?"active":"";li.textContent=W.labels[step.kind]+(step.target?" → "+W.places.find(p=>p.id===step.target)?.label:step.object?" → "+W.objects.find(o=>o.id===step.object)?.name:"");plan.append(li);}
    q("[data-inventory]").textContent=s.inventory.notes+" registros de estudio · "+s.inventory.parts+" piezas producidas";
    for(const o of W.objects){const m=s.objectMemory[o.id],binding=habitatAssets?.statusFor(o.id);objRows.get(o.id).textContent=(m?"Usos: "+m.uses+" · efecto último: "+Math.round(m.effect*100)+"%":"Aún no utilizado")+(binding?" · "+(binding.state==="ready"?"Modelo GLB":binding.state==="failed"?"Modelo de respaldo":"Modelo pendiente"):"");}
    if(habitatAssets){const stats=habitatAssets.info();q("[data-assets-status]").textContent=stats.catalog+" modelos disponibles · "+stats.loaded+"/"+stats.total+" colocaciones cargadas"+(stats.failed?" · "+stats.failed+" con respaldo":"")+(stats.disabled?" · catálogo no disponible":"");habitatAssets.pump();}
    if(foodDisplay)foodDisplay.visible=s.farm.meals>0||s.farm.produce>0;
    const journal=q("[data-journal]");journal.replaceChildren();for(const e of s.journal.slice(-12).reverse()){const p=document.createElement("p");p.textContent=Math.floor(e.age)+" s · "+e.text;journal.append(p);}
    drawMap(s);
    q("[data-food]").textContent=s.farm.seeds+" semillas · "+s.farm.produce+" verduras · "+s.farm.meals+" comidas";
    const crops=q("[data-crops]");crops.replaceChildren();for(const plot of s.farm.plots){const row=document.createElement("article");row.className="nia-project";const title=document.createElement("strong");title.textContent=plot.crop;const bar=document.createElement("progress");bar.max=1;bar.value=plot.growth;const detail=document.createElement("small");detail.textContent=(plot.stage==="empty"?"Sin sembrar":plot.stage==="ready"?"Lista para cosechar":"Crecimiento "+Math.round(plot.growth*100)+"%")+" · humedad "+Math.round(plot.water*100)+"%";row.append(title,bar,detail);crops.append(row);}
    const rel=q("[data-relations]");rel.replaceChildren();for(const [key,v] of Object.entries(s.community.relations)){const el=document.createElement("p");el.textContent=key.replace("nia","NIA").replace("luma","Luma").replace("teo","Teo").replace(":"," ↔ ")+" · confianza "+Math.round(v.trust*100)+"% · afinidad "+Math.round(v.affinity*100)+"% · "+v.meetings+" conversaciones · "+v.conflicts+" desacuerdos";rel.append(el);}
    const cp=q("[data-community-projects]");cp.replaceChildren();for(const proj of s.community.projects){const def=W.communityProjects.find(p=>p.id===proj.id),el=document.createElement("article"),title=document.createElement("strong"),progress=document.createElement("progress"),detail=document.createElement("small");el.className="nia-project";title.textContent=def.name;progress.max=def.steps.length;progress.value=proj.stage;detail.textContent=proj.done?"Terminado por "+proj.contributions.join(", "):def.steps[proj.stage].actor+" · "+def.steps[proj.stage].verb;el.append(title,progress,detail);cp.append(el);}
    const talk=q("[data-social-dialogue]");talk.replaceChildren();for(const e of s.community.dialogue.slice(-8).reverse()){const line=document.createElement("p");line.textContent=e.actor.toUpperCase()+": "+e.text;talk.append(line);}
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
      camera=new THREE.PerspectiveCamera(40,1,.01,100);
      camera.position.set(2,1.5,4);
      controls=new OrbitControls(camera,renderer.domElement);
      controls.enableDamping=true;controls.target.set(0,.9,0);
      scene.add(new THREE.HemisphereLight(0xe5fff6,0x384740,2.1));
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
        controls.update();scene.updateMatrixWorld(true);updateEmbodiment(dt);camera.updateMatrixWorld(true);anchor(dt);renderer.render(scene,camera);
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
    const A=window.NpcIntHabitatAssets;if(!A)return;
    try{
      const [{GLTFLoader},{NiaAssetLibrary}]=await Promise.all([import("three/addons/loaders/GLTFLoader.js"),import("./NIA_Biblioteca_Web_optimizada/asset-library.js")]);
      habitatAssets=A.create(THREE,new NiaAssetLibrary(new GLTFLoader(),A.BASE));
      for(const slot of assetSlots)habitatAssets.add(slot);
      await habitatAssets.init();habitatAssets.pump();showAssetCatalog();
    }catch(e){q("[data-assets-status]").textContent="Biblioteca no disponible; se mantienen los modelos procedurales.";console.warn("NIA assets",e);}
  }
  const assetSlots=[];
  function buildWorld(){
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(28,28),new THREE.MeshStandardMaterial({color:0x52676a,roughness:.95}));floor.rotation.x=-Math.PI/2;floor.position.y=-.025;scene.add(floor);
    scene.add(new THREE.GridHelper(28,56,0x729094,0x4c6669));
    const box=(x,y,z,w,h,d,color)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,roughness:.8}));m.position.set(x,y,z);scene.add(m);return m;};
    for(const o of W.obstacles)box(o.x,.55,o.z,o.hx*2,1.1,o.hz*2,0x596e77);
    for(const sign of [-1,1]){box(sign*14,.25,0,.15,.5,28,0x465c66);box(0,.25,sign*14,28,.5,.15,0x465c66);}
    const colors=[0x7bb8db,0x83bd92,0xe5c18a,0xb0a1d7,0x8bc7c9,0xd4a978,0x6bbbe2,0xcc9564,0x85c18b,0xb391d6,0x8ec1d8,0xbfae97,0xc6a781,0xaaa6d7,0x93b775,0xb6a279,0xc58a80,0xd0b38a,0x86b4bd,0xc0a8ca,0x9eabc8,0xa58d70,0xb68bdc,0x59a9ae,0xd2ab79,0x90b8a0,0x9eb6d1,0x84a8b5];
    W.places.forEach((p,i)=>{
      const pad=new THREE.Mesh(new THREE.CylinderGeometry(.75,.75,.04,40),new THREE.MeshStandardMaterial({color:colors[i%colors.length],roughness:.9}));pad.position.set(p.x,.003,p.z);scene.add(pad);
      const canvas=document.createElement("canvas");canvas.width=512;canvas.height=96;const ctx=canvas.getContext("2d");ctx.fillStyle="#152836";ctx.fillRect(0,0,512,96);ctx.fillStyle="#f1f5f9";ctx.font="bold 32px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(p.label,256,48);
      const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
      const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,depthWrite:false}));sprite.position.set(p.x,.16,p.z);sprite.scale.set(1.32,.25,1);scene.add(sprite);labels3D.push({sprite,p});
    });
    const slot=(id,asset,position,size,parent=scene,fallback=null,enabled=null,station=null,yaw=0,support=null,lift=0)=>assetSlots.push({id,asset,position,size,parent,fallback,enabled,station,yaw,support,lift});
    const groupSince=(before,parent=scene)=>{const g=new THREE.Group();for(const n of [...parent.children])if(!before.has(n))g.add(n);parent.add(g);return g;};
    const cyl=(x,y,z,rt,rb,h,color)=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,24),new THREE.MeshStandardMaterial({color,roughness:.7}));m.position.set(x,y,z);scene.add(m);return m;};
    for(const o of W.objects){
      const p=W.places.find(p=>p.id===o.place),color=colors[W.places.indexOf(p)%colors.length],z=p.z-.72,x=p.x,before=new Set(scene.children);
      if(o.id==="water"){cyl(x,.15,z,.46,.5,.3,0x7795a3);cyl(x,.31,z,.41,.41,.04,0x4db9df);cyl(x,.55,z,.07,.13,.5,0x8da8b2);cyl(x,.79,z,.14,.08,.11,0x6fb8d2);}
      else if(o.id==="book"){box(x,.48,z,.95,.96,.27,0x8c6748);for(let j=0;j<4;j++)box(x-.32+j*.19,.65,z+.16,.12,.32,.17,[0x92b8c9,0xc9a469,0x9e98cf,0x81a995][j]);}
      else if(o.id==="workbench"||o.id==="sensor"){box(x,.75,z,.9,.12,.52,0x926d50);for(const dx of [-.36,.36])box(x+dx,.37,z,.13,.74,.16,0x485965);box(x,.91,z,.28,.2,.28,color);}
      else if(o.id==="music"){box(x,.53,z,.55,1.06,.35,0x323d55);for(const y of [.35,.78])cyl(x,y,z+.18,.16,.16,.06,0x91a5b6).rotation.x=Math.PI/2;}
      else if(o.id==="bench"){box(x,.43,z,.88,.13,.46,0x9b795e);for(const dx of [-.32,.32])box(x+dx,.2,z,.12,.4,.38,0x5b6d72);}
      if(o.type==="farm"){
        box(x,.06,z-.25,1.8,.12,1.45,0x755138);
        const plants=[];for(let j=0;j<6;j++){const stem=new THREE.Group();stem.position.set(x-.52+(j%3)*.52,.15,z-.65+Math.floor(j/3)*.65);const leaf=new THREE.Mesh(new THREE.ConeGeometry(.16,.42,9),new THREE.MeshStandardMaterial({color:0x68a74d}));leaf.position.y=.21;stem.add(leaf);const fruit=new THREE.Mesh(new THREE.SphereGeometry(.11,10,8),new THREE.MeshStandardMaterial({color:o.id==="crop1"?0xe99841:o.id==="crop2"?0xd4bd70:0xdd604f}));fruit.position.y=.12;stem.add(fruit);scene.add(stem);plants.push({stem,fruit});}farmMeshes.set(o.id,plants);
      }else if(o.id==="kitchen"){box(x,.5,z-.20,1.4,1,.65,0xb9b6a8);box(x,1.03,z-.20,1.45,.08,.69,0x4e5962);for(const dx of [-.4,.4])cyl(x+dx,1.09,z-.20,.19,.19,.045,0x292d32);}
      else if(o.id==="meal"){box(x,.72,z-.20,1.35,.13,.85,0x96734e);for(const dx of [-.5,.5])for(const dz of [-.45,.05])box(x+dx,.36,z+dz,.13,.72,.13,0x675441);cyl(x,.81,z-.05,.22,.22,.035,0xe9e5d8);}
      else if(o.id==="seat"){box(x,.025,p.z,1.45,.05,1.35,0x7e9d94);box(x,.45,z-.30,1.35,.15,.48,0x9c7b58);box(x,.74,z-.52,1.35,.42,.10,0x9c7b58);}
      else if(o.id==="bunk"){box(x,.24,z-.25,1.1,.48,1.6,0x856e58);box(x,.51,z-.25,1.1,.15,1.6,0xb5bcca);box(x,.64,z-.82,.85,.12,.35,0xeee8d7);}
      else if(o.id==="seeds"){box(x,.32,z,.85,.64,.65,0x9a7951);box(x,.67,z,.9,.12,.7,0xc3a06d);}
      if(o.id==="wash"){box(x,.40,z,.65,.80,.45,0xdddcd5);box(x,.84,z,.75,.10,.52,0xf3f3ea);}
      if(o.id==="laundry"){box(x,.50,z-.1,.76,1,.70,0xe2e1da);cyl(x,.53,z+.25,.25,.25,.08,0x526471).rotation.x=Math.PI/2;}
      if(o.id==="tv"){box(x+1.2,.30,z-.18,.9,.6,.35,0x9f7c57);before.add(scene.children.at(-1));box(x+1.2,.96,z-.18,.82,.65,.1,0x303b48);}
      const binding=window.NpcIntHabitatAssets?.stations[o.id];if(binding){const fallback=binding.keep?null:groupSince(before);slot("station-"+o.id,binding.asset,[x+binding.shift[0],binding.shift[1],z+binding.shift[2]],binding.size,scene,fallback,null,o.id);}
      const indicator=new THREE.Mesh(new THREE.SphereGeometry(.08,10,8),new THREE.MeshStandardMaterial({color:0x72d6b0,emissive:0x72d6b0,emissiveIntensity:.5}));indicator.position.set(x,1.18,z);scene.add(indicator);stationMeshes.set(o.id,indicator);
    }
    const kitchen=W.places.find(p=>p.id==="cocina"),meal=W.places.find(p=>p.id==="comedor"),book=W.places.find(p=>p.id==="biblioteca");
    slot("fridge","electronics_kitchen/refrigerator_03",[kitchen.x+1.15,0,kitchen.z-1.0],[.77,1.8,.80]);
    slot("pot","electronics_kitchen/cooking_pot_02",[kitchen.x,1.07,kitchen.z-.92],[.3,.22,.3],scene,null,null,null,0,"station-kitchen");
    foodDisplay=new THREE.Group();scene.add(foodDisplay);
    slot("plate","interiors/plate",[meal.x,.79,meal.z-.92],[.3,.06,.3],foodDisplay,null,()=>foodDisplay.visible,null,0,"station-meal");
    slot("food","foods/bread_03",[meal.x,.83,meal.z-.92],[.18,.10,.18],foodDisplay,null,()=>foodDisplay.visible,null,0,"plate",.005);
    slot("book","entertainment/book_01",[book.x,.96,book.z-.72],[.25,.09,.28],scene,null,null,null,0,"station-book");
    slot("table-chair","chairs/chair_08",[meal.x+1.15,0,meal.z-.92],[.52,.95,.55]);
    for(const person of world.residents){
      const group=new THREE.Group(),fallback=new THREE.Group(),col=person.id==="luma"?0xb68bdc:0x59a9ae,mat=new THREE.MeshStandardMaterial({color:col});group.add(fallback);group.position.set(person.position.x,0,person.position.z);
      const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.18,.55,4,12),mat);torso.position.y=.9;fallback.add(torso);
      const head=new THREE.Mesh(new THREE.SphereGeometry(.19,16,12),mat);head.position.y=1.48;fallback.add(head);
      const legs=[];for(const dx of [-.11,.11]){const leg=new THREE.Group();leg.position.set(dx,.65,0);const limb=new THREE.Mesh(new THREE.CapsuleGeometry(.075,.42,4,8),mat);limb.position.y=-.27;leg.add(limb);fallback.add(leg);legs.push(leg);}
      const canvas=document.createElement("canvas");canvas.width=256;canvas.height=64;const ctx=canvas.getContext("2d");ctx.fillStyle="#182b39";ctx.fillRect(0,0,256,64);ctx.font="bold 30px system-ui";ctx.fillStyle="#edf4fa";ctx.textAlign="center";ctx.fillText(person.name,128,43);const tag=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(canvas),depthWrite:false}));tag.position.y=1.95;tag.scale.set(.8,.2,1);group.add(tag);scene.add(group);residentMeshes.set(person.id,{group,fallback,legs,color:col,avatar:null});
    }
    // Private rooms with clear aisles; walls are shared with the navigation model.
    for(const id of ["lumaHome","teoHome"]){const p=W.places.find(x=>x.id===id),sign=id==="lumaHome"?-1:1,col=id==="lumaHome"?0xb68bdc:0x59a9ae;
      box(p.x+sign*.7,.03,p.z,2.45,.06,3.05,0x9d8b78);const bedBefore=new Set(scene.children);box(p.x+sign*1.25,.24,p.z+.70,.72,.48,1.3,0x775e4b);box(p.x+sign*1.25,.52,p.z+.70,.72,.16,1.3,col);box(p.x+sign*1.25,.64,p.z+.21,.67,.12,.34,0xe9e4d9);
      const bedFallback=groupSince(bedBefore);slot(id+"-bed",id==="lumaHome"?"deds_others/bed_03":"deds_others/bed_04",[p.x+sign*1.25,.06,p.z+.70],[.72,.8,1.5],scene,bedFallback);
      const deskBefore=new Set(scene.children);box(p.x+sign*1.25,.65,p.z-.85,.7,.12,.65,0x966d4c);box(p.x+sign*1.25,.31,p.z-.85,.14,.62,.48,0x6a5748);slot(id+"-desk","deds_others/table_42",[p.x+sign*1.25,.06,p.z-.85],[.7,.65,.65],scene,groupSince(deskBefore));
    }
    const club=W.places.find(p=>p.id==="club");box(club.x,.04,club.z,2.3,.08,1.6,0x756a8c);box(club.x,.55,club.z-.8,.65,1.1,.35,0x303b50);
    slot("club-couch","interiors/couch",[club.x-1.1,0,club.z-.9],[1.2,.9,.72]);
    const commons=W.places.find(p=>p.id==="community");
    const projectMesh=(id,build)=>{const before=new Set(scene.children);build();const group=new THREE.Group();for(const node of [...scene.children])if(!before.has(node))group.add(node);group.visible=false;scene.add(group);communityMeshes.set(id,group);};
    projectMesh("table",()=>{box(commons.x,.75,commons.z-.85,1.65,.13,.8,0xa9845b);for(const x of [-.65,.65])for(const z of [-1.12,-.58])box(commons.x+x,.35,commons.z+z,.13,.7,.13,0x66513e);});
    projectMesh("library",()=>{box(commons.x+1.25,.72,commons.z,.5,1.44,1.05,0x8b674b);for(let j=0;j<4;j++)box(commons.x+1.0,.9,commons.z-.36+j*.23,.19,.31,.13,[0x7396ae,0xb9a167,0x8dba90,0xa296c3][j]);});
    projectMesh("garden",()=>{box(commons.x-1.1,.18,commons.z,.6,.36,1.3,0x926b46);for(let j=0;j<3;j++){const leaf=new THREE.Mesh(new THREE.ConeGeometry(.18,.5,9),new THREE.MeshStandardMaterial({color:0x76a955}));leaf.position.set(commons.x-1.1,.60,commons.z-.38+j*.38);scene.add(leaf);}});
    const projectAsset=(id,asset,position,size)=>{const group=communityMeshes.get(id),fallback=groupSince(new Set(),group);slot("project-"+id,asset,position,size,group,fallback,()=>group.visible);};
    projectAsset("table","interiors/table",[commons.x,0,commons.z-.85],[1.65,.88,.8]);
    projectAsset("library","interiors/cabinet_2",[commons.x+1.25,0,commons.z],[.5,1.44,1.05]);
    projectAsset("garden","deds_others/plants_02",[commons.x-1.1,0,commons.z],[.6,.85,1.3]);
    heldCup=new THREE.Mesh(new THREE.CylinderGeometry(.065,.047,.12,12),new THREE.MeshStandardMaterial({color:0x77c7e8}));heldCup.visible=false;scene.add(heldCup);
    // A roofless, furnished personal room. Interaction points remain on the free aisle.
    box(7.25,.018,0,2.35,.06,3.95,0x9a806c);
    box(6.98,.058,0,1.0,.028,2.1,0x506e78);
    // Bed and desk are against the rear wall, away from the route anchors.
    const niaBedBefore=new Set(scene.children);
    box(8.07,.24,1.02,.55,.48,1.5,0x715d50);
    box(8.07,.52,1.02,.56,.16,1.45,0xc8c7bc);
    box(8.07,.63,.55,.54,.13,.4,0xf4e9d9);
    slot("nia-bed","interiors/bed",[8.02,.06,1.02],[.65,.82,1.55],scene,groupSince(niaBedBefore),null,"bed");
    const niaDeskBefore=new Set(scene.children);box(8.07,.62,-1.05,.54,.10,1.28,0x987555);
    for(const z of [-1.56,-.54])box(8.07,.30,z,.12,.60,.12,0x624a40);
    box(8.07,.35,-.12,.47,.7,.38,0x6d5143);
    slot("nia-desk","deds_others/table_38",[8.04,.06,-1.05],[1.28,.7,.54],scene,groupSince(niaDeskBefore),null,"desk",Math.PI/2);
    roomLamp=new THREE.Group();roomLamp.position.set(8.03,.7,-1.48);scene.add(roomLamp);
    const stem=new THREE.Mesh(new THREE.CylinderGeometry(.035,.055,.34,12),new THREE.MeshStandardMaterial({color:0x8b6f52}));stem.position.y=.17;roomLamp.add(stem);
    const shade=new THREE.Mesh(new THREE.ConeGeometry(.19,.25,18),new THREE.MeshStandardMaterial({color:0xf7c875,emissive:0xffb963,emissiveIntensity:.6}));shade.position.y=.38;roomLamp.add(shade);const glow=new THREE.PointLight(0xffbf75,1.2,3);glow.position.y=.38;roomLamp.add(glow);roomLamp.visible=false;
    const lampFallback=new THREE.Group();lampFallback.add(stem,shade);roomLamp.add(lampFallback);slot("nia-lamp","interiors/lamp",[0,0,0],[.38,.53,.38],roomLamp,lampFallback,()=>roomLamp.visible);
    const atlasFallback=box(8.05,.72,-.78,.28,.07,.38,0x527d9e);roomAtlas=new THREE.Group();roomAtlas.add(atlasFallback);scene.add(roomAtlas);roomAtlas.visible=false;slot("nia-atlas","entertainment/book_03",[8.05,.72,-.78],[.28,.09,.38],roomAtlas,atlasFallback,()=>roomAtlas.visible);
    roomPlant=new THREE.Group();roomPlant.position.set(-6.8,.25,5.4);scene.add(roomPlant);const pot=new THREE.Mesh(new THREE.CylinderGeometry(.18,.12,.28,12),new THREE.MeshStandardMaterial({color:0x9a6f50}));roomPlant.add(pot);const leaf=new THREE.Mesh(new THREE.ConeGeometry(.33,.8,12),new THREE.MeshStandardMaterial({color:0x639b62}));leaf.position.y=.48;roomPlant.add(leaf);
    const plantFallback=new THREE.Group();plantFallback.add(pot,leaf);roomPlant.add(plantFallback);slot("nia-plant","interiors/plant_1",[0,-.25,0],[.55,.95,.55],roomPlant,plantFallback);
    for(const x of [-8.65,8.65])for(const z of [-7.5,-3,3,7.5]){box(x,.45,z,.22,.9,.22,0x79634e);const crown=new THREE.Mesh(new THREE.ConeGeometry(.32,.85,8),new THREE.MeshStandardMaterial({color:0x739477}));crown.position.set(x,1.1,z);scene.add(crown);}
  }
  function clearResidentAvatars(){
    for(const m of residentMeshes.values()){
      if(m.avatar){window.NpcIntResidentRig.dispose(m.avatar);m.group.remove(m.avatar.root);m.avatar=null;}
      m.fallback.visible=true;
    }
  }
  function loadResidentAvatars(size,center,minY){
    if(!window.NpcIntResidentRig||!SkeletonUtils)return;
    for(const m of residentMeshes.values()){
      try{
        m.avatar=window.NpcIntResidentRig.create(THREE,SkeletonUtils.clone,model,clips,{scale:1.8/size.y,offset:{x:-center.x,y:-minY,z:-center.z},color:m.color,idle:policy.choose(clips,"idle"),walk:locomotionClip("walk"),run:locomotionClip("run"),sit:policy.chooseExact(clips,"floorSit"),talk:policy.chooseExact(clips,"talking")});
        m.group.add(m.avatar.root);m.fallback.visible=false;
      }catch(e){console.warn("Resident FBX",e);m.fallback.visible=true;}
    }
  }
  function updateEmbodiment(dt){
    for(const person of world.residents){
      const m=residentMeshes.get(person.id);if(!m)continue;
      const dx=person.position.x-m.group.position.x,dz=person.position.z-m.group.position.z,distance=Math.hypot(dx,dz),speed=dt>0?distance/dt:0;
      if(distance>.0001&&distance<.3){const heading=Math.atan2(dx,dz);m.group.rotation.y+=W.angleDelta(heading,m.group.rotation.y)*(1-Math.exp(-dt*10));}
      m.group.position.set(person.position.x,0,person.position.z);
      const moving=distance>.0001&&distance<.3&&person.path.length>0;
      if(m.avatar){m.avatar.root.rotation.y=modelFacing;window.NpcIntResidentRig.update(m.avatar,dt,moving?speed:0,world.gait,!moving&&world.community.conversation?.actors[world.community.conversation.index%2]===person.id?"talk":!moving&&person.activity==="seat"?"sit":null);}
      else{const swing=moving?Math.sin(world.age*8)*.45:0;m.legs[0].rotation.x=swing;m.legs[1].rotation.x=-swing;}
    }
    for(const project of world.community.projects){const m=communityMeshes.get(project.id);if(m)m.visible=project.done;}
    const conversation=world.community.conversation,live=$(".npc-social-bubble");if(conversation){const speaker=conversation.actors[conversation.index%2],name=speaker==="nia"?"NIA":world.residents.find(p=>p.id===speaker)?.name;live.textContent=name+": "+conversation.lines[conversation.index];live.hidden=false;}else live.hidden=true;
    for(const plot of world.farm.plots){for(const part of farmMeshes.get(plot.id)||[]){part.stem.visible=plot.stage!=="empty";part.stem.scale.setScalar(.12+.88*plot.growth);part.fruit.visible=plot.stage==="ready";}}
    for(const [id,mesh] of stationMeshes){const fault=world.incidents.some(i=>i.object===id&&i.status==="open");mesh.material.color.setHex(fault?0xf7a05b:0x72d6b0);mesh.material.emissive.setHex(fault?0xf7a05b:0x72d6b0);}
    for(const {sprite,p} of labels3D)sprite.visible=Math.hypot(camera.position.x-p.x,camera.position.z-p.z)>3||camera.position.y>5;
    if(!heldCup)return;heldCup.visible=false;
    if(!automatic||paused||!ikEnabled||!rigIK||!body)return;
    if(world.task?.object?.id==="water"){const target=new THREE.Vector3(0,1.12,.36);target.applyAxisAngle(new THREE.Vector3(0,1,0),body.rotation.y-modelFacing);target.add(body.position);const hand=rigIK.reach(target,.6);if(hand){heldCup.position.copy(hand);heldCup.position.y+=.04;heldCup.visible=true;}}
    if(world.speed<.03&&!["jump","dance"].includes(world.task?.kind))rigIK.ground();
  }
  function scheduleDeliberation(now,available){
    const q=window.NpcIntQwenBrowser,neural=window.NpcIntNeuralWeb?.state;
    if(!neural?.enabled||neural.mode!=="qwen"||!q?.state?.ready||q.state.generating||activeTurn||queued||planningJob||!worldOn||now-lastPlanning<35000)return;
    const candidates=world.proposeGoals({extended:true,available,drives:brain.drives}).slice(0,5);if(candidates.length<2)return;
    lastPlanning=now;
    const options=candidates.map((g,index)=>({index,goal:g.label,reason:g.reason}));
    planningJob=Promise.resolve(q.generate([{role:"system",content:"Elige una opción realizable para NIA. Devuelve únicamente un número de 0 a "+(options.length-1)+". No inventes acciones."},{role:"user",content:JSON.stringify({energy:world.energy,needs:world.needs,traits:world.traits,options})}],{maxNewTokens:32,temperature:.2,doSample:false})).then(raw=>{const result=String(raw||"").replace(/<think>[\s\S]*?<\/think>/gi,"").trim();if(/^\d$/.test(result)){const chosen=candidates[Number(result)];if(chosen)world.offerAdvice(chosen.key);}}).catch(()=>{}).finally(()=>{planningJob=null;});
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
    const snap=world.step(dt,{compact:true,extended:true,farm:true,community:true,busy,attentive,autonomous:worldOn||world.activeGoal?.reason==="Solicitud del jugador",drives,available});
    if(world.task?.kind==="jump"&&world.task.elapsed===0){const clip=policy.chooseExact(clips,"jump");if(clip)world.task.duration=Math.max(.1,clip.duration);}
    const deltaX=snap.position.x-before.x,deltaZ=snap.position.z-before.z;
    const actualSpeed=dt>0?Math.hypot(deltaX,deltaZ)/dt:0;
    body.position.x=snap.position.x;body.position.z=snap.position.z;
    const look=attentive&&!["jump","interact"].includes(world.task?.kind)&&camera?Math.atan2(camera.position.x-body.position.x,camera.position.z-body.position.z):snap.yaw;
    body.rotation.y+=W.angleDelta(look+modelFacing,body.rotation.y)*(1-Math.exp(-dt*11));
    if(follow&&(deltaX||deltaZ)){controls.target.x+=deltaX;controls.target.z+=deltaZ;camera.position.x+=deltaX;camera.position.z+=deltaZ;}
    const task=world.task,kind=task?.kind||"";
    const gait=kind==="walk"||kind==="run"?kind:null;
    // Keep a standing pose while pivoting, then blend into the gait.
    const seated=task?.kind==="interact"&&["seat","bench"].includes(task.object?.id)&&policy.chooseExact(clips,"floorSit");
    const social=world.community.conversation, socialTalking=social?.actors.includes("nia"),visual=socialTalking?(social.actors[social.index%2]==="nia"?"talking":"listening"):seated?"floorSit":attentive&&!["jump","interact"].includes(kind)?(now<speechUntil?"talking":"listening"):gait&&actualSpeed<.09?"pivot":kind;
    if(visual!==worldKind){worldKind=visual;
      if(visual){
        const c=visual==="walk"||visual==="run"?inPlace(locomotionClip(visual)):["pivot","rest","observe","interact"].includes(visual)?policy.choose(clips,"idle"):["talking","listening"].includes(visual)?policy.choose(clips,visual):policy.chooseExact(clips,visual);
        if(c){autoState="world";play(c,visual!=="jump",visual==="walk"||visual==="run"?visual:null);}
      }else state(now<speechUntil?"talking":now<waitingUntil?"listening":"idle");
    }
    if(current&&currentGait){
      const rate=Math.max(.25,Math.min(1.25,actualSpeed/world.gait[currentGait]));
      current.setEffectiveTimeScale(W.smooth(current.getEffectiveTimeScale(),rate,dt,12));
    }
    if(now-lastSave>=3000){lastSave=now;saveLife();}

    for(const e of world.drain()){if(e.type==="complete"){try{brain.remember("world",e.description,.44);}catch{} }else if(e.type==="goal-result"){try{brain.remember("world-goal",e.label+" — "+e.status+" ("+e.completedSteps+"/"+e.totalSteps+")",.55);}catch{}} }
    $("[data-goal]").textContent=snap.goal+(snap.plan?" · "+Math.min(snap.plan.cursor+1,snap.plan.steps.length)+"/"+snap.plan.steps.length:"");
    $("[data-world-status]").textContent=(task?W.labels[task.kind]:busy?"En conversación":"En reposo")+" · "+Math.floor(snap.age)+" s de vida";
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
  $("[data-life]").addEventListener("click",()=>{worldOn=!worldOn;$("[data-life]").setAttribute("aria-pressed",String(worldOn));if(!worldOn){if(world.activeGoal)world.finishGoal("interrupted","Autonomía desactivada");if(world.task?.source==="auto"){world.task=null;world.speed=0;worldKind="";state("idle");}saveLife();}});
  $("[data-map]").addEventListener("click",()=>{if(!camera||!controls)return;follow=false;$("[data-follow]").setAttribute("aria-pressed","false");controls.target.set(0,0,0);controls.maxDistance=65;camera.position.set(0,39,25);controls.update();});
  $("[data-ik]").addEventListener("click",()=>{ikEnabled=!ikEnabled;$("[data-ik]").setAttribute("aria-pressed",String(ikEnabled));if(!ikEnabled)rigIK?.restore();contact(ikEnabled?"IK experimental activado":"IK experimental desactivado");});
  $("[data-farm]").addEventListener("click",()=>{if(!camera||!controls)return;follow=false;$("[data-follow]").setAttribute("aria-pressed","false");controls.target.set(-5,0,9);controls.maxDistance=60;camera.position.set(-5,15,22);controls.update();});
  $("[data-community]").addEventListener("click",()=>{if(!camera||!controls)return;follow=false;$("[data-follow]").setAttribute("aria-pressed","false");controls.target.set(10.5,.4,3.5);controls.maxDistance=65;camera.position.set(6.5,8,11);controls.update();});
  $("[data-room]").addEventListener("click",()=>{if(!camera||!controls)return;follow=false;$("[data-follow]").setAttribute("aria-pressed","false");controls.target.set(7.25,.55,0);controls.maxDistance=45;camera.position.set(2.6,5.8,5.5);controls.update();});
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
      const intent=world.interpret(text), affinity=brain.relationshipModel?.trust??brain.relation?.trust??0;
      // Attention is negotiable, but direct messages are never silently discarded.
      world.acknowledge(text,{drives:brain.drives,affinity,query:!!intent?.query,override:!!intent?.query});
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
  for(const e of world.episodes.slice(-12)){if(e.status==="answered"||e.status==="deferred"||(e.status==="failed"&&e.reply)){previousPrint("user",brain.relation.name+">",e.text);if(e.reply)previousPrint("npc",brain.identity.name+">",e.reply);}}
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
