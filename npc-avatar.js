"use strict";
(function(){
  const host=document.getElementById("npc-avatar"), transcript=document.getElementById("terminal");
  if(!host||!transcript||!window.NpcAvatarPolicy||typeof host.querySelector!=="function"||typeof MutationObserver!=="function")return;
  const policy=window.NpcAvatarPolicy;
  const DEFAULT_FBX="unity_Sitting Clap_all_actions.fbx";
  host.innerHTML='<header class="npc-avatar-head"><strong>NIA-01 / CUERPO 3D</strong><label class="npc-avatar-upload">Cambiar modelo<input type="file" accept=".fbx" aria-label="Importar personaje FBX"></label><button data-reset type="button">Restaurar NIA</button><span class="npc-avatar-status" role="status">Cargando cuerpo 3D de NIA-01…</span></header><div class="npc-avatar-stage"><div class="npc-avatar-placeholder">NIA-01<br>Personaje 3D · FBX</div><div class="npc-avatar-bubble" hidden></div></div><div class="npc-avatar-controls"><button data-auto type="button" aria-pressed="true">Auto</button><button data-preview type="button">Previsualizar</button><button data-play type="button">Pausa</button><button data-frame type="button">Encuadrar</button><label><input type="checkbox" data-loop checked> Loop</label><input type="search" placeholder="Buscar acción…" aria-label="Buscar acción"><select size="4" aria-label="Acciones del FBX"></select><input data-time type="range" min="0" max="1" step="0.01" value="0" aria-label="Tiempo de animación"><span data-duration>0.00 s</span></div><div class="npc-avatar-info">Sin modelo</div>';
  const $=s=>host.querySelector(s);
  const stage=$(".npc-avatar-stage"), bubble=$(".npc-avatar-bubble"), placeholder=$(".npc-avatar-placeholder"), status=$(".npc-avatar-status"), info=$(".npc-avatar-info"), list=$("select"), file=$('input[type="file"]'), time=$("[data-time]"), duration=$("[data-duration]"), autoButton=$("[data-auto]"), playButton=$("[data-play]"), loop=$("[data-loop]");
  let THREE, FBXLoader, OrbitControls, renderer, scene, camera, controls, mixer, body, model, head, clips=[], current=null, generation=0, automatic=true, paused=false, timer=0, latest="", speechUntil=0, waitingUntil=0, autoState="idle", rigHeight=1.8, resizeObserver;
  const api={get clips(){return clips.slice()},get current(){return current?.getClip().name||null},get automatic(){return automatic},preview:name=>preview(clips.find(c=>c.name===name)),setAuto,load:file=>load(file,true)};
  window.NpcIntAvatar=api;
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
      scene.add(new THREE.GridHelper(10,20,0x365846,0x263a31));
      resizeObserver=new ResizeObserver(resize);resizeObserver.observe(stage);resize();
      let last=performance.now();
      function frame(now){
        requestAnimationFrame(frame);
        const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;
        if(mixer&&!paused)mixer.update(dt);
        if(automatic&&autoState!=="idle"&&((autoState==="listening"&&now>=waitingUntil)||(autoState!=="listening"&&now>=speechUntil)))state("idle");
        if(now>=speechUntil)bubble.hidden=true;
        if(current){time.value=String(current.time);duration.textContent=current.time.toFixed(2)+" / "+current.getClip().duration.toFixed(2)+" s"}
        controls.update();scene.updateMatrixWorld(true);anchor();renderer.render(scene,camera);
      }
      requestAnimationFrame(frame);
    })().catch(e=>{initPromise=null;throw e});
    return initPromise;
  }
  function resize(){
    const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  }
  function frameBody(){
    if(!body)return;
    controls.target.set(0,rigHeight*.52,0);
    const fov=camera.fov*Math.PI/180, fit=rigHeight/(2*Math.tan(fov/2))*1.45/Math.min(1,camera.aspect);
    camera.position.set(fit*.28,rigHeight*.65,fit);camera.lookAt(controls.target);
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
    mixer=body=model=head=current=null;clips=[];time.value="0";duration.textContent="0.00 s";fillList();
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
        if(e.action!==current||!automatic)return;
        if(performance.now()<speechUntil&&autoState!=="idle")state("talking");
        else state("idle");
      });
      placeholder.hidden=true;fillList();frameBody();setAuto(true);
      if(latest&&performance.now()<speechUntil){bubble.textContent=latest;bubble.hidden=false;state("talking")}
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
  function play(clip,repeat){
    if(!clip||!mixer)return;
    const next=mixer.clipAction(clip);
    if(current&&current!==next)current.fadeOut(.25);
    next.reset();next.enabled=true;next.setEffectiveWeight(1);next.setEffectiveTimeScale(1);
    next.setLoop(repeat?THREE.LoopRepeat:THREE.LoopOnce,repeat?Infinity:1);
    next.clampWhenFinished=!repeat;next.fadeIn(.22).play();
    current=next;time.max=String(clip.duration);paused=false;playButton.textContent="Pausa";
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
    if(automatic)state(performance.now()<speechUntil?"talking":performance.now()<waitingUntil?"listening":"idle");
  }
  function preview(c){if(!c||!mixer)return;setAuto(false);play(c,loop.checked)}
  function anchor(){
    if(bubble.hidden||!body)return;
    const pos=new THREE.Vector3();
    if(head){head.getWorldPosition(pos);pos.y+=rigHeight*.16}
    else pos.set(0,rigHeight*1.10,0);
    pos.project(camera);
    if(pos.z<-1||pos.z>1||Math.abs(pos.x)>1.2||Math.abs(pos.y)>1.2){bubble.style.visibility="hidden";return}
    bubble.style.visibility="visible";
    const w=stage.clientWidth,h=stage.clientHeight,half=Math.min(bubble.offsetWidth/2,w/2);
    bubble.style.left=Math.max(half+4,Math.min(w-half-4,(pos.x+1)*w/2))+"px";
    bubble.style.top=Math.max(bubble.offsetHeight+4,Math.min(h-8,(1-pos.y)*h/2))+"px";
  }
  function say(text){
    latest=String(text||"").trim();if(!latest)return;
    speechUntil=performance.now()+Math.max(3500,Math.min(35000,latest.length*65));
    waitingUntil=0;bubble.textContent=latest;bubble.hidden=!body;
    let mood="";try{mood=typeof brain!=="undefined"?brain.moodLabel():""}catch{}
    state(policy.classify(latest,mood));
    clearTimeout(timer);
    timer=setTimeout(()=>{bubble.hidden=true;if(automatic)state("idle")},speechUntil-performance.now());
  }
  function handleLine(line){
    if(!(line instanceof HTMLElement)||!line.classList.contains("line"))return;
    if(line.classList.contains("user")){
      waitingUntil=performance.now()+30000;speechUntil=0;clearTimeout(timer);bubble.hidden=true;state("listening");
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
  fillList();
  // The canonical NIA body is served by GitHub Pages, not selected by each user.
  async function loadDefault(){
    const token=++generation;
    setStatus("Cargando cuerpo 3D de NIA-01…");
    try{
      const response=await fetch(new URL(encodeURIComponent(DEFAULT_FBX),document.baseURI),{cache:"default"});
      if(!response.ok)throw Error("HTTP "+response.status);
      const blob=await response.blob();
      if(token!==generation)return;
      if(blob.size<27||blob.type.includes("text/html"))throw Error("El recurso no es un FBX");
      await load(new File([blob],DEFAULT_FBX,{type:"application/octet-stream"}),false);
    }catch(e){
      if(token!==generation)return;
      // Preserve compatibility with the previous local-import version.
      try{const saved=await storage("get");if(token!==generation)return;if(saved){await load(saved,false);return}}catch{}
      if(token===generation)setStatus("Cuerpo predeterminado no disponible ("+String(e.message||e)+"). Falta publicar "+DEFAULT_FBX+" en la raíz del repositorio.");
    }
  }
  loadDefault();
})();
