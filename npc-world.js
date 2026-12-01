"use strict";
(function(root){
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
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
  reset(){this.age=0;this.position={x:0,z:0};this.energy=.88;this.curiosity=.68;this.visits={};this.history=[];this.task=null;this.next=1.7;this.goal="Reconocer el entorno";this.last="Inicio de la vida en el entorno";this.events=[];}
  snapshot(){return {age:this.age,position:{...this.position},energy:this.energy,curiosity:this.curiosity,visits:{...this.visits},goal:this.goal,activity:this.task?.kind||"idle",target:this.task?.target?.label||null,last:this.last};}
  emit(type,data){this.events.push({type,age:this.age,...data});}
  drain(){return this.events.splice(0);}
  pickTarget(id){if(id)return places.find(p=>p.id===id);
    return places.filter(p=>Math.hypot(p.x-this.position.x,p.z-this.position.z)>.7).sort((a,b)=>(this.visits[a.id]||0)-(this.visits[b.id]||0)||a.id.localeCompare(b.id))[0]||places[0];}
  start(kind,source="auto",targetId){
    if(!["walk","run","jump","dance","rest","observe"].includes(kind))return false;
    if(this.task)this.emit("interrupted",{kind:this.task.kind,source:this.task.source});
    const target=kind==="walk"||kind==="run"?this.pickTarget(targetId):null;
    if((kind==="walk"||kind==="run")&&!target)return false;
    this.task={kind,source,target,elapsed:0,duration:{jump:2,dance:6,rest:7,observe:4}[kind]||0};
    this.goal=target?"Llegar a "+target.label:({jump:"Probar un salto",dance:"Moverme al ritmo",rest:"Recuperar energía",observe:"Examinar el entorno"})[kind];
    this.emit("start",{kind,source,target:target?.label||null});return true;
  }
  complete(){const t=this.task;if(!t)return;if(t.target)this.visits[t.target.id]=(this.visits[t.target.id]||0)+1;
    this.last=t.target?"Llegué a "+t.target.label:({jump:"Terminé un salto",dance:"Terminé de bailar",rest:"Terminé de descansar",observe:"Observé el entorno"})[t.kind];
    this.history.push({age:this.age,kind:t.kind,source:t.source,target:t.target?.id||null});if(this.history.length>80)this.history.shift();
    this.emit("complete",{kind:t.kind,source:t.source,target:t.target?.label||null,description:this.last});
    this.task=null;this.next=this.age+1.2+this.random()*2.3;}
  step(dt,context={}){
    dt=clamp(Number(dt)||0,0,.25);if(!dt)return this.snapshot();
    this.age+=dt;this.curiosity=clamp(this.curiosity+dt*.007,0,1);
    if(this.task){const t=this.task;
      if(context.busy&&t.source==="auto"){this.emit("interrupted",{kind:t.kind,source:t.source});this.task=null;this.next=this.age+1;return this.snapshot();}
      t.elapsed+=dt;
      if(t.target){
        const dx=t.target.x-this.position.x,dz=t.target.z-this.position.z,d=Math.hypot(dx,dz),speed=t.kind==="run"?1.65:.82,move=Math.min(d,speed*dt);
        if(d>1e-6){this.position.x+=dx/d*move;this.position.z+=dz/d*move;}
        this.energy=clamp(this.energy-dt*(t.kind==="run"?.025:.009),0,1);
        if(d<=move+.001){this.curiosity=clamp(this.curiosity-.18,0,1);this.complete();}
      }else{
        this.energy=clamp(this.energy+dt*(t.kind==="rest"?.045:t.kind==="observe"?.009:-.015),0,1);
        if(t.elapsed>=t.duration)this.complete();
      }
    }else{
      this.energy=clamp(this.energy+dt*.008,0,1);
      if(!context.busy&&context.autonomous!==false&&this.age>=this.next){
        const d=context.drives||{},risk=Number(d.amenaza)||0;
        const explore=.28+this.curiosity*.42+(Number(d.curiosidad)||0)*.18+(Number(d.autonomia)||0)*.1;
        const rest=(1-this.energy)*1.35+(Number(d.fatiga)||0)*.3+risk*.45;
        const observe=.25+(Number(d.proposito)||0)*.30;
        this.start(rest>Math.max(explore,observe)?"rest":explore>observe?"walk":"observe","auto");
      }
    }
    return this.snapshot();
  }
  describe(){const s=this.snapshot();return this.task?labels[this.task.kind]+(s.target?" hacia "+s.target:"")+". Mi objetivo es "+s.goal.toLowerCase()+".": "Estoy en reposo. Mi último resultado: "+s.last.toLowerCase()+". Mi próximo objetivo es "+s.goal.toLowerCase()+".";}
 }
 function pageText(text,limit=150){const words=String(text||"").trim().split(/\s+/).filter(Boolean),out=[];let page="";for(let word of words){while(word.length>limit){if(page){out.push(page);page="";}out.push(word.slice(0,limit));word=word.slice(limit);}if(!word)continue;if(page&&page.length+word.length+1>limit){out.push(page);page="";}page+=(page?" ":"")+word;}if(page)out.push(page);return out;}
 function smooth(current,target,dt,k=9){return current+(target-current)*(1-Math.exp(-k*Math.max(0,dt)));}
 const api={World,intent,places,labels,pageText,smooth};
 if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.NpcIntWorld=api;
})(typeof globalThis!=="undefined"?globalThis:this);
