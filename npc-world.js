"use strict";
(function(root){
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const GAIT=Object.freeze({walk:.82,run:1.65});
 const approach=(v,target,maxDelta)=>v+clamp(target-v,-maxDelta,maxDelta);
 const angleDelta=(target,current)=>Math.atan2(Math.sin(target-current),Math.cos(target-current));
 const kinds=["walk","run","jump","dance","rest","observe"];
 const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
 const places=[{id:"centro",label:"centro",x:0,z:0},{id:"jardin",label:"jardín",x:-2.3,z:-1.8},{id:"observatorio",label:"observatorio",x:2.4,z:-1.4},{id:"descanso",label:"zona de descanso",x:-1.9,z:2.2},{id:"ventana",label:"mirador",x:2.2,z:2.1}];
 const labels={idle:"En reposo",walk:"Caminando",run:"Corriendo",jump:"Saltando",dance:"Bailando",rest:"Descansando",observe:"Observando",listen:"Escuchando",talk:"Conversando"};
 function intent(text){
  const s=norm(text).replace(/^[¿¡]+/,"").replace(/[.!?]+$/,"").trim();
  if(/^(?:que (?:estas haciendo|haces|quieres hacer(?: hoy)?|vas a hacer)|donde estas|cual es tu (?:meta|objetivo)|que (?:ves|hay a tu alrededor))$/.test(s))return {query:true};
  const clean=s.replace(/^(?:(?:nia(?:-01)?)[,:]?\s+|por favor[,:]?\s+|(?:puedes|podrias|quiero que|me gustaria que)\s+)/,"").replace(/(?:\s+(?:por favor|para ver|a ver|un poco))$/,"");
  if(/^(?:no |nunca )/.test(clean))return null;
  if(/^(?:salta|saltar|saltes|da un salto)$/.test(clean))return {kind:"jump"};
  if(/^(?:corre|correr|corras|trote|trota)$/.test(clean))return {kind:"run"};
  if(/^(?:camina|caminar|camines|anda|explora|explorar|explores|pasea)$/.test(clean))return {kind:"walk"};
  if(/^(?:baila|bailar|bailes)$/.test(clean))return {kind:"dance"};
  if(/^(?:para|detente|parate|descansa|descansar|descanses|quieto|quieta)$/.test(clean))return {kind:"rest"};
  const dest=clean.match(/^(?:ve|vete|camina|acercate|ir)\s+(?:a|al|hacia)\s+(?:la |el )?(.+)$/);
  if(dest){const place=places.find(p=>norm(p.label)===dest[1]||p.id===dest[1]);if(place)return {kind:"walk",target:place.id};}
  return null;
 }
 class World{
  constructor(random=Math.random){this.random=random;this.reset();}
  reset(){this.age=0;this.position={x:0,z:0};this.yaw=0;this.speed=0;this.gait={...GAIT};this.energy=.88;this.curiosity=.68;this.visits={};this.history=[];this.task=null;this.next=1.7;this.goal="Reconocer el entorno";this.last="Inicio de la vida en el entorno";this.events=[];this.preferences={walk:.55,rest:.45,observe:.55,dance:.42,jump:.34,run:.35};this.social=.48;this.lastSocial=-30;this.lastDecision=null;this.lastEncounter=null;this.recent=[];this.activeGoal=null;this.goalLog=[];this.siteMemory={};this.actionMemory={};this.goalSerial=0;}
  snapshot(){return {age:this.age,position:{...this.position},yaw:this.yaw,speed:this.speed,gait:{...this.gait},energy:this.energy,curiosity:this.curiosity,visits:{...this.visits},goal:this.activeGoal?.label||this.goal,plan:this.activeGoal?{...this.activeGoal,steps:this.activeGoal.steps.map(s=>({...s}))}:null,goalHistory:this.goalLog.map(g=>({...g,evidence:g.evidence?.map(e=>({...e}))})),siteMemory:Object.fromEntries(Object.entries(this.siteMemory).map(([k,v])=>[k,{...v}])),actionMemory:Object.fromEntries(Object.entries(this.actionMemory).map(([k,v])=>[k,{...v}])),activity:this.task?.kind||"idle",target:this.task?.target?.label||null,last:this.last,social:this.social,preferences:{...this.preferences},decision:this.lastDecision?{...this.lastDecision}:null,encounter:this.lastEncounter?{...this.lastEncounter}:null};}
  emit(type,data){this.events.push({type,age:this.age,...data});}
  drain(){return this.events.splice(0);}
  pickTarget(id){if(id)return places.find(p=>p.id===id);
    return places.filter(p=>Math.hypot(p.x-this.position.x,p.z-this.position.z)>.7).sort((a,b)=>(this.visits[a.id]||0)-(this.visits[b.id]||0)||a.id.localeCompare(b.id))[0]||places[0];}
  start(kind,source="auto",targetId,planned=false){
    if(!["walk","run","jump","dance","rest","observe"].includes(kind))return false;
    const target=kind==="walk"||kind==="run"?this.pickTarget(targetId):null;
    if((kind==="walk"||kind==="run")&&!target)return false;
    if(!planned&&this.activeGoal)this.finishGoal("interrupted","Actividad alternativa");
    if(this.task)this.emit("interrupted",{kind:this.task.kind,source:this.task.source});
    if(!target)this.speed=0;
    this.task={kind,source,target,planned,elapsed:0,initialEnergy:this.energy,duration:{jump:2,dance:6,rest:7,observe:4}[kind]||0};
    this.goal=target?"Llegar a "+target.label:({jump:"Probar un salto",dance:"Moverme al ritmo",rest:"Recuperar energía",observe:"Examinar el entorno"})[kind];
    this.emit("start",{kind,source,target:target?.label||null});return true;
  }
  complete(){const t=this.task;if(!t)return;if(t.target)this.visits[t.target.id]=(this.visits[t.target.id]||0)+1;
    this.last=t.target?"Llegué a "+t.target.label:({jump:"Terminé un salto",dance:"Terminé de bailar",rest:"Terminé de descansar",observe:"Observé el entorno"})[t.kind];
    this.history.push({age:this.age,kind:t.kind,source:t.source,target:t.target?.id||null});if(this.history.length>80)this.history.shift();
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
    dt=clamp(Number(dt)||0,0,.25);if(!dt)return this.snapshot();
    this.age+=dt;this.curiosity=clamp(this.curiosity+dt*.007,0,1);this.social=clamp(this.social+dt*.003,0,1);
    if(this.task){const t=this.task;
      t.elapsed+=dt;
      if(t.target){
        const dx=t.target.x-this.position.x,dz=t.target.z-this.position.z,d=Math.hypot(dx,dz);
        const maxSpeed=this.gait[t.kind], accel=t.kind==="run"?3.2:2.0, brake=3.5;
        const heading=d>1e-6?Math.atan2(dx,dz):this.yaw;
        this.yaw+=clamp(angleDelta(heading,this.yaw),-dt*5.5,dt*5.5);
        this.yaw=angleDelta(this.yaw,0);
        const alignment=Math.max(0,Math.cos(angleDelta(heading,this.yaw)));
        const desired=Math.min(maxSpeed,Math.sqrt(2*brake*d))*alignment;
        this.speed=approach(this.speed,desired,(desired<this.speed?brake:accel)*dt);
        // Turn in place if facing away; the authored gait is already in place.
        const move=Math.min(d,this.speed*dt*alignment);
        if(d>1e-6){this.position.x+=dx/d*move;this.position.z+=dz/d*move;}
        this.energy=clamp(this.energy-dt*(.003+(t.kind==="run"?.022:.006)*this.speed/maxSpeed),0,1);
        if(d<=move+.001){this.position={x:t.target.x,z:t.target.z};this.curiosity=clamp(this.curiosity-.18,0,1);this.complete();}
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
    return this.snapshot();
  }
  setGait(kind,speed){
    if(!Object.hasOwn(GAIT,kind)||!Number.isFinite(speed)||speed<.25||speed>4)return false;
    this.gait[kind]=speed;return true;
  }
  save(){
    return {version:1,...this.snapshot(),history:this.history.map(h=>({...h})),recent:[...this.recent],goalSerial:this.goalSerial};
  }
  restore(data){
    if(!data||data.version!==1||!Number.isFinite(data.age)||data.age<0||!Number.isFinite(data.position?.x)||!Number.isFinite(data.position?.z))return false;
    const n=(v,lo,hi,fallback=0)=>Number.isFinite(v)?clamp(v,lo,hi):fallback;
    const str=(v,f="")=>typeof v==="string"?v.slice(0,300):f;
    const count=v=>Math.floor(n(v,0,1e9));
    const place=id=>places.some(p=>p.id===id);
    const allowed=k=>kinds.includes(k);
    this.reset();
    this.age=n(data.age,0,1e12);this.next=this.age+.5;
    this.position={x:n(data.position.x,-3.8,3.8),z:n(data.position.z,-3.8,3.8)};
    this.yaw=angleDelta(n(data.yaw,-100,100),0);
    this.energy=n(data.energy,0,1,.88);this.curiosity=n(data.curiosity,0,1,.68);this.social=n(data.social,0,1,.48);
    for(const k of kinds)this.preferences[k]=n(data.preferences?.[k],.12,.95,this.preferences[k]);
    for(const k of Object.keys(GAIT))this.setGait(k,data.gait?.[k]);
    this.last=str(data.last,this.last);
    this.goal="Retomar mi vida";
    this.goalSerial=count(data.goalSerial);
    for(const p of places){
      const v=data.siteMemory?.[p.id];
      if(Number.isFinite(data.visits?.[p.id]))this.visits[p.id]=count(data.visits[p.id]);
      if(v&&typeof v==="object")this.siteMemory[p.id]={arrivals:count(v.arrivals),observations:count(v.observations),lastSeen:n(v.lastSeen,0,this.age),meanTravelCost:n(v.meanTravelCost,-1,1),meanRestGain:n(v.meanRestGain,-1,1),rests:count(v.rests)};
    }
    for(const k of kinds){const v=data.actionMemory?.[k];if(v&&typeof v==="object")this.actionMemory[k]={count:count(v.count),meanCost:n(v.meanCost,-1,1),meanDuration:n(v.meanDuration,0,1e5)};}
    this.history=(Array.isArray(data.history)?data.history:[]).slice(-80).filter(h=>h&&allowed(h.kind)).map(h=>({age:n(h.age,0,this.age),kind:h.kind,source:h.source==="user"?"user":"auto",target:place(h.target)?h.target:null}));
    this.recent=(Array.isArray(data.recent)?data.recent:[]).filter(allowed).slice(-5);
    this.goalLog=(Array.isArray(data.goalHistory)?data.goalHistory:[]).slice(-60).filter(g=>g&&typeof g.key==="string"&&["completed","interrupted","failed"].includes(g.status)).map(g=>({id:count(g.id),key:str(g.key),label:str(g.label),status:g.status,reason:str(g.reason),completedSteps:count(g.completedSteps),totalSteps:count(g.totalSteps),age:n(g.age,0,this.age),energyChange:n(g.energyChange,-1,1),...(Array.isArray(g.evidence)?{evidence:g.evidence.slice(0,2).filter(e=>e&&place(e.place)).map(e=>({place:e.place,observations:count(e.observations),arrivals:count(e.arrivals),meanTravelCost:n(e.meanTravelCost,-1,1)}))}:{})}));
    this.goalSerial=Math.max(this.goalSerial,...this.goalLog.map(g=>g.id));
    const p=data.plan;
    if(p&&typeof p.key==="string"&&Array.isArray(p.steps)&&p.steps.length>0&&p.steps.length<=8&&Number.isInteger(p.cursor)&&p.cursor>=0&&p.cursor<p.steps.length&&p.steps.every(s=>s&&allowed(s.kind)&&(!s.target||(["walk","run"].includes(s.kind)&&place(s.target))))){
      this.activeGoal={id:count(p.id),key:str(p.key),label:str(p.label),reason:str(p.reason),score:n(p.score,-10,10),steps:p.steps.map(s=>({kind:s.kind,...(s.target?{target:s.target}:{})})),cursor:p.cursor,created:n(p.created,0,this.age),initialEnergy:n(p.initialEnergy,0,1,this.energy)};
      this.goalSerial=Math.max(this.goalSerial,this.activeGoal.id);
    }
    // Resume the unfinished plan step from the saved location, not a fictitious completed action.
    this.emit("resumed",{age:this.age});return true;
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
    this.goalLog.push(result);if(this.goalLog.length>60)this.goalLog.shift();
    this.emit("goal-result",{...result});this.activeGoal=null;
  }
  proposeGoals(context={}){
    const available=k=>!context.available||context.available.includes(k);
    const move=available("walk")?"walk":available("run")?"run":null;
    const current=this.nearby(), out=[], risk=clamp(Number(context.drives?.amenaza)||0,0,1);
    const recent=this.goalLog.slice(-6);
    const add=(key,label,reason,score,steps)=>{
      if(!steps.length||steps.some(s=>!available(s.kind)))return;
      const family=key.split(":")[0];
      const repetition=recent.filter(g=>g.key===key).length;
      const familyRepetition=recent.filter(g=>g.key.split(":")[0]===family).length;
      const previous=this.goalLog.findLast(g=>g.key===key&&g.status==="completed");
      const freshness=previous?Math.max(0,1-(this.age-previous.age)/120):0;
      out.push({key,label,reason,score:score-.18*repetition-.13*familyRepetition-.20*freshness,steps});
    };
    const go=p=>current?.id===p.id?[]:move?[{kind:move,target:p.id}]:null;
    for(const p of places){
      const m=this.siteMemory[p.id], route=go(p);
      if(!route)continue;
      const distance=Math.hypot(p.x-this.position.x,p.z-this.position.z);
      const observed=m?.observations||0;
      if(available("observe"))add("inspect:"+p.id,(observed?"Volver a examinar ":"Conocer ")+p.label,
        observed?"Contrastar con una experiencia anterior":"Lugar todavía no examinado",
        .45+.45*this.curiosity+(observed?Math.min(.30,(this.age-m.lastSeen)/180):.42)-.055*distance-.15*risk,
        [...route,{kind:"observe"}]);
      if(available("rest")&&this.energy<.73)add("rest:"+p.id,"Recuperarme en "+p.label,
        "Necesidad de energía y coste de desplazamiento",
        .25+1.5*(1-this.energy)+.30*(m?.meanRestGain||0)-.15*distance+.3*risk,[...route,{kind:"rest"}]);
    }
    // An experiment is generated by combining reachable places with previous outcomes.
    const known=places.filter(p=>(this.siteMemory[p.id]?.observations||0)>0);
    if(move&&available("observe")&&this.energy>.55){
      for(const a of known)for(const b of known){
        if(a.id===b.id)continue;
        const route=go(a);
        const ma=this.siteMemory[a.id],mb=this.siteMemory[b.id];
        add("compare:"+a.id+":"+b.id,"Comparar "+a.label+" y "+b.label,
          "Contrastar lugares ya conocidos mediante nuevas observaciones",
          .64+.22*this.curiosity+.12*Math.abs(ma.meanTravelCost-mb.meanTravelCost)-.055*Math.hypot(a.x-this.position.x,a.z-this.position.z)-.25*risk,
          [...route,{kind:"observe"},{kind:move,target:b.id},{kind:"observe"}]);
      }
    }
    if(available("rest"))add("recover","Recuperar energía aquí","Energía disponible",.18+1.6*(1-this.energy)+.45*risk,[{kind:"rest"}]);
    for(const k of ["dance","jump","run"]){
      if(!available(k)||this.energy<.55)continue;
      const stat=this.actionMemory[k];
      add("practice:"+k,"Experimentar: "+labels[k].toLowerCase(),stat?"Repetir una habilidad y comprobar su coste":"Probar una capacidad todavía poco conocida",
        .42+.25*this.preferences[k]+(stat?.count?0:.20)-.5*Math.max(0,stat?.meanCost||0)-.25*risk,
        [{kind:k},{kind:"observe"}].filter(s=>available(s.kind)));
    }
    return out.sort((a,b)=>b.score-a.score||a.key.localeCompare(b.key));
  }
  deliberate(context={}){
    const available=k=>!context.available||context.available.includes(k);
    const risk=clamp(Number(context.drives?.amenaza)||0,0,1);
    if(this.activeGoal){
      const step=this.activeGoal.steps[this.activeGoal.cursor];
      if(!step||!available(step.kind))this.finishGoal("interrupted","Capacidad no disponible");
      else if((this.energy<.30||risk>.85)&&step.kind!=="rest")this.finishGoal("interrupted","Necesidad urgente");
    }
    if(!this.activeGoal){
      const choices=this.proposeGoals(context);
      const urgent=(this.energy<.30||risk>.85)&&available("rest");
      const best=urgent?{key:"recover",label:"Recuperar energía aquí",reason:"Necesidad urgente",score:2,steps:[{kind:"rest"}]}:choices[0];
      if(best){
        this.activeGoal={...best,id:++this.goalSerial,cursor:0,created:this.age,initialEnergy:this.energy};
        this.emit("goal-created",{id:this.goalSerial,label:best.label,reason:best.reason,steps:best.steps.map(s=>({...s}))});
      }
    }
    if(this.activeGoal){
      const g=this.activeGoal,step=g.steps[g.cursor];
      this.lastDecision={kind:step.kind,target:step.target||null,score:g.score,reason:g.reason,goal:g.label,step:g.cursor+1,total:g.steps.length,age:this.age};
      if(!this.start(step.kind,"auto",step.target,true))this.finishGoal("failed","No se pudo iniciar la acción");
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
    const value=kind==="talk"?.23+.36*this.social+.14*social+.12*affinity+urgency:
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
 const api={World,intent,places,labels,pageText,smooth,GAIT,angleDelta};
 if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.NpcIntWorld=api;
})(typeof globalThis!=="undefined"?globalThis:this);
