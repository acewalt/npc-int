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
  let pages=[],pageIndex=0,pageAt=0,bx=null,by=null,worldOn=true,worldKind="",follow=true;
  const DEFAULT_FBX="NPC.fbx";
  const FBX_CANDIDATES=[DEFAULT_FBX,"npc.fbx"];
  host.innerHTML='<header class="npc-avatar-head"><strong>NIA-01 / CUERPO 3D</strong><label class="npc-avatar-upload">Cambiar modelo<input type="file" accept=".fbx" aria-label="Importar personaje FBX"></label><button data-reset type="button">Restaurar NIA</button><button data-life type="button" aria-pressed="true">Vida autónoma</button><button data-follow type="button" aria-pressed="true">Seguir cámara</button><span class="npc-avatar-status" role="status">Cargando cuerpo 3D de NIA-01…</span></header><div class="npc-avatar-stage"><div class="npc-avatar-placeholder">NIA-01<br>Personaje 3D · FBX</div><div class="npc-world-hud"><strong data-goal>Reconocer el entorno</strong><span data-world-status>Inicio de vida</span><span data-energy></span></div><div class="npc-avatar-bubble" hidden><span data-speech></span><small data-page></small></div></div><details class="npc-animation-panel"><summary>Biblioteca de animaciones</summary><div class="npc-avatar-controls"><button data-auto type="button" aria-pressed="true">Auto</button><button data-preview type="button">Previsualizar</button><button data-play type="button">Pausa</button><button data-frame type="button">Encuadrar</button><label><input type="checkbox" data-loop checked> Loop</label><input type="search" placeholder="Buscar acción…" aria-label="Buscar acción"><select size="4" aria-label="Acciones del FBX"></select><input data-time type="range" min="0" max="1" step="0.01" value="0" aria-label="Tiempo de animación"><span data-duration>0.00 s</span></div><div class="npc-avatar-info">Sin modelo</div></details>';
  const $=s=>host.querySelector(s);
  const stage=$(".npc-avatar-stage"), bubble=$(".npc-avatar-bubble"), placeholder=$(".npc-avatar-placeholder"), status=$(".npc-avatar-status"), info=$(".npc-avatar-info"), list=$("select"), file=$('input[type="file"]'), time=$("[data-time]"), duration=$("[data-duration]"), autoButton=$("[data-auto]"), playButton=$("[data-play]"), loop=$("[data-loop]");
  let THREE, FBXLoader, OrbitControls, renderer, scene, camera, controls, mixer, body, model, head, clips=[], current=null, generation=0, automatic=true, paused=false, timer=0, latest="", speechUntil=0, waitingUntil=0, autoState="idle", rigHeight=1.8, resizeObserver;
  const fading=new Map();
  let currentGait=null;
  const api={get clips(){return clips.slice()},get current(){return current?.getClip().name||null},get automatic(){return automatic},preview:name=>preview(clips.find(c=>c.name===name)),setAuto,load:file=>load(file,true)};
  window.NpcIntAvatar=api;
  window.NpcIntEmbodiedWorld={snapshot:()=>world.snapshot(),history:()=>world.history.slice(),request:kind=>requestAction({kind}),describe:()=>world.describe(),decision:()=>world.lastDecision,encounter:()=>world.lastEncounter};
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
      const [t,f,o]=await Promise.all([import("three"),import("three/addons/loaders/FBXLoader.js"),import("three/addons/controls/OrbitControls.js")]);
      THREE=t;FBXLoader=f.FBXLoader;OrbitControls=o.OrbitControls;
      renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});
      renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.75));
      renderer.setClearColor(0x101918);
      renderer.outputColorSpace=THREE.SRGBColorSpace;
      stage.prepend(renderer.domElement);
      scene=new THREE.Scene();
      camera=new THREE.PerspectiveCamera(40,1,.01,100);
      camera.position.set(2,1.5,4);
      controls=new OrbitControls(camera,renderer.domElement);
      controls.enableDamping=true;controls.target.set(0,.9,0);
      scene.add(new THREE.HemisphereLight(0xe5fff6,0x384740,2.1));
      const light=new THREE.DirectionalLight(0xfff1df,2.3);light.position.set(3,5,4);scene.add(light);
      const rim=new THREE.DirectionalLight(0xa8cbff,1);rim.position.set(-3,2,-3);scene.add(rim);
      buildWorld();
      resizeObserver=new ResizeObserver(resize);resizeObserver.observe(stage);resize();
      let last=performance.now();
      function frame(now){
        requestAnimationFrame(frame);
        const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;
        if(body&&automatic&&!paused)advanceWorld(dt,now);
        if(mixer&&!paused){
          mixer.update(dt);
          for(const [action,end] of fading)if(mixer.time>=end){if(action!==current)action.stop();fading.delete(action);}
        }
        if(automatic&&!world.task&&autoState!=="idle"&&((autoState==="listening"&&now>=waitingUntil)||(autoState!=="listening"&&now>=speechUntil)))state("idle");
        if(now>=speechUntil){bubble.hidden=true;bx=by=null;}
        else if(!bubble.hidden&&now>=pageAt&&pageIndex<pages.length-1){pageIndex++;showPage(now);}
        if(current){time.value=String(current.time);duration.textContent=current.time.toFixed(2)+" / "+current.getClip().duration.toFixed(2)+" s"}
        controls.update();scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);anchor(dt);renderer.render(scene,camera);
      }
      requestAnimationFrame(frame);
    })().catch(e=>{initPromise=null;throw e});
    return initPromise;
  }
  function resize(){
    const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  }
  function buildWorld(){
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(9,9),new THREE.MeshStandardMaterial({color:0x263b42,roughness:.95}));floor.rotation.x=-Math.PI/2;floor.position.y=-.025;scene.add(floor);
    scene.add(new THREE.GridHelper(8,16,0x51717b,0x36515a));
    const wallMat=new THREE.MeshStandardMaterial({color:0x30434b,roughness:.8});
    const back=new THREE.Mesh(new THREE.BoxGeometry(8,.6,.12),wallMat);back.position.set(0,.3,-4);scene.add(back);
    const side=new THREE.Mesh(new THREE.BoxGeometry(.12,.6,8),wallMat);side.position.set(-4,.3,0);scene.add(side);
    const colors=[0x6da9dc,0x72b995,0xe6bf78,0xa79bde,0x85c7ce];
    W.places.forEach((p,i)=>{
      const ring=new THREE.Mesh(new THREE.RingGeometry(.38,.48,48),new THREE.MeshBasicMaterial({color:colors[i],side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.set(p.x,.008,p.z);scene.add(ring);
      if(p.id==="centro")return;
      const canvas=document.createElement("canvas");canvas.width=384;canvas.height=96;const ctx=canvas.getContext("2d");ctx.fillStyle="#172631";ctx.roundRect(4,4,376,88,18);ctx.fill();ctx.fillStyle="#edf6fc";ctx.font="bold 30px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(p.label,192,48);
      const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
      const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,depthWrite:false}));sprite.position.set(p.x,.24,p.z);sprite.scale.set(1.55,.39,1);scene.add(sprite);
    });
    const props=[[-3.4,-2.8,0x688f67],[3.4,-2.5,0x6b9ca9],[-3.2,3.1,0xb6a585]];
    for(const [x,z,color] of props){const mesh=new THREE.Mesh(new THREE.CylinderGeometry(.32,.42,.65,12),new THREE.MeshStandardMaterial({color}));mesh.position.set(x,.325,z);scene.add(mesh);}
  }
  function locomotionClip(kind){
    const names=kind==="run"?["Running","Run","Run_Forward","Fast_Run"]:["Walking","Walking_(2)","Walking_(3)","Walking_with_style"];
    for(const n of names){const c=clips.find(c=>policy.normalize(c.name)===policy.normalize(n));if(c)return c;}
    return null;
  }
  // The supplied FBX contains authored in-place clips; do not strip hip tracks.
  function inPlace(clip){return clip;}
  function requestAction(intent){
    if(!body||!mixer||!automatic)return {ok:false,reply:"Mi cuerpo aún no está disponible o está en modo de previsualización. Activa Auto para que pueda moverme."};
    const kind=intent.kind, clip=kind==="walk"||kind==="run"?locomotionClip(kind):kind==="rest"?policy.choose(clips,"idle"):policy.chooseExact(clips,kind);
    if(!clip)return {ok:false,reply:"No tengo una animación compatible para esa acción."};
    if(!world.consider(kind,{drives:brain.drives}).accepted)return {ok:false,reply:"Ahora prefiero continuar con mi actividad."};
    if(!world.start(kind,"user",intent.target))return {ok:false,reply:"No puedo ejecutar esa acción aquí."};
    if(kind==="jump")world.task.duration=Math.max(.1,clip.duration);
    worldKind="";waitingUntil=0;return {ok:true,reply:({walk:"Voy a caminar por el entorno.",run:"Voy a correr hasta otro punto.",jump:"Voy a saltar.",dance:"Voy a bailar un momento.",rest:"Voy a detenerme y descansar."})[kind]};
  }
  function advanceWorld(dt,now){
    const before={...world.position}, busy=now<waitingUntil||now<speechUntil;
    let drives={};try{drives=brain.drives||{}}catch{}
    const available=["rest","observe",...["walk","run"].filter(k=>locomotionClip(k)),...["dance","jump"].filter(k=>policy.chooseExact(clips,k))];
    const snap=world.step(dt,{busy,autonomous:worldOn,drives,available});
    if(world.task?.kind==="jump"&&world.task.elapsed===0){const clip=policy.chooseExact(clips,"jump");if(clip)world.task.duration=Math.max(.1,clip.duration);}
    const deltaX=snap.position.x-before.x,deltaZ=snap.position.z-before.z;
    const actualSpeed=dt>0?Math.hypot(deltaX,deltaZ)/dt:0;
    body.position.x=snap.position.x;body.position.z=snap.position.z;
    body.rotation.y=snap.yaw+modelFacing;
    if(follow&&(deltaX||deltaZ)){controls.target.x+=deltaX;controls.target.z+=deltaZ;camera.position.x+=deltaX;camera.position.z+=deltaZ;}
    const task=world.task,kind=task?.kind||"";
    const gait=kind==="walk"||kind==="run"?kind:null;
    // Keep a standing pose while pivoting, then blend into the gait.
    const visual=gait&&actualSpeed<.09?"pivot":kind;
    if(visual!==worldKind){worldKind=visual;
      if(visual){
        const c=visual==="walk"||visual==="run"?inPlace(locomotionClip(visual)):["pivot","rest","observe"].includes(visual)?policy.choose(clips,"idle"):policy.chooseExact(clips,visual);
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
    const encounter=snap.encounter;if(encounter&&!encounter.accepted&&snap.age-encounter.age<5)$("[data-world-status]").textContent+=" · Prefiere seguir con su actividad";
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
    if(mixer&&model){mixer.stopAllAction();mixer.uncacheRoot(model)}
    if(body){scene.remove(body);dispose(body)}
    fading.clear();currentGait=null;mixer=body=model=head=current=null;clips=[];time.value="0";duration.textContent="0.00 s";fillList();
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
      mixer=new THREE.AnimationMixer(model);
      mixer.addEventListener("finished",e=>{
        if(e.action!==current||!automatic||world.task)return;
        if(performance.now()<speechUntil&&autoState!=="idle")state("talking");
        else state("idle");
      });
      placeholder.hidden=true;body.position.set(world.position.x,0,world.position.z);body.rotation.y=world.yaw+modelFacing;worldKind="";fillList();frameBody();setAuto(true);
      if(latest&&performance.now()<speechUntil){showPage(performance.now());bubble.hidden=false;state("talking")}
      setStatus(clips.length+" acciones · "+(head?"Head detectado":"anclaje por altura")+" · "+(source.name||"FBX"));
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
    if(pos.z<-1||pos.z>1||Math.abs(pos.x)>1.2||Math.abs(pos.y)>1.2){bubble.style.visibility="hidden";return}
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
    waitingUntil=0;showPage(now);bubble.hidden=!body;
    let mood="";try{mood=typeof brain!=="undefined"?brain.moodLabel():""}catch{}
    if(!world.task)state(policy.classify(latest,mood));
    clearTimeout(timer);
    timer=setTimeout(()=>{bubble.hidden=true;if(automatic&&!world.task)state("idle")},speechUntil-performance.now());
  }
  function handleLine(line){
    if(!(line instanceof HTMLElement)||!line.classList.contains("line"))return;
    if(line.classList.contains("user")){
      waitingUntil=performance.now()+30000;speechUntil=0;clearTimeout(timer);bubble.hidden=true;if(!world.task)state("listening");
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
      if(/^\/life(?:\s|$)/i.test(cmd)){
        const s=world.snapshot(), p=s.plan;
        const steps=p?p.steps.map((x,j)=>(j<p.cursor?"✓":j===p.cursor?"→":"·")+" "+W.labels[x.kind]+(x.target?" → "+x.target:"")).join(" | "):"Sin plan activo";
        const recent=s.goalHistory.slice(-4).map(g=>g.label+" ["+g.status+"]").join(" | ")||"Sin resultados";
        print("system","LIFE>","Meta: "+s.goal+" · Motivo: "+(p?.reason||"Sin meta activa")+" · Plan: "+steps+" · Experiencias recientes: "+recent+" · Memoria: "+lifeStorage);
        return;
      }
      const result=originalCommand(raw);if(/^\/reset(?:\s|$)/i.test(String(raw))){world.reset();saveLife();worldKind="";speechUntil=0;waitingUntil=0;bubble.hidden=true;if(body){body.position.set(0,0,0);body.rotation.y=modelFacing;frameBody();state("idle");}}return result;};
    const originalSend=send;
    send=function(text){
      if(String(text).trim().startsWith("/")||!String(text).trim())return originalSend(text);
      const intent=W.intent(text);
      if(!intent||intent.query){
        const affinity=brain.relationshipModel?.trust??brain.relation?.trust??0;
        const decision=world.consider("talk",{drives:brain.drives,affinity,query:!!intent?.query});
        if(!decision.accepted){markHumanActivity();print("user",brain.relation.name+">",text);try{brain.remember("world-interaction",String(text)+" (no respondí; "+decision.reason+")",.35);}catch{}return null;}
      }
      if(!intent)return originalSend(text);
      try{markHumanActivity();print("user",brain.relation.name+">",text);
        const reply=intent.query?world.describe():requestAction(intent).reply;
        brain.remember("world-interaction",String(text)+" → "+reply,.48);
        print("npc",brain.identity.name+">",reply);
      }catch(e){print("error","WORLD>",String(e.message||e));}
    };
  }
  const previousPrint=print;
  print=function(kind,prefix,text){
    if(kind==="initiative"&&world.task&&world.commitment()>.48&&!/peligro|amenaza|auxilio/i.test(String(text)))return;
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
