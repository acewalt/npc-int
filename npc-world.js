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
  reset(){this.age=0;this.position={x:0,z:0};this.energy=.88;this.curiosity=.68;this.visits={};this.history=[];this.task=null;this.next=1.7;this.goal="Reconocer el entorno";this.last="Inicio de la vida en el entorno";this.events=[];this.preferences={walk:.55,rest:.45,observe:.55,dance:.42,jump:.34,run:.35};this.social=.48;this.lastSocial=-30;this.lastDecision=null;this.lastEncounter=null;this.recent=[];}
  snapshot(){return {age:this.age,position:{...this.position},energy:this.energy,curiosity:this.curiosity,visits:{...this.visits},goal:this.goal,activity:this.task?.kind||"idle",target:this.task?.target?.label||null,last:this.last,social:this.social,preferences:{...this.preferences},decision:this.lastDecision?{...this.lastDecision}:null,encounter:this.lastEncounter?{...this.lastEncounter}:null};}
  emit(type,data){this.events.push({type,age:this.age,...data});}
  drain(){return this.events.splice(0);}
  pickTarget(id){if(id)return places.find(p=>p.id===id);
    return places.filter(p=>Math.hypot(p.x-this.position.x,p.z-this.position.z)>.7).sort((a,b)=>(this.visits[a.id]||0)-(this.visits[b.id]||0)||a.id.localeCompare(b.id))[0]||places[0];}
  start(kind,source="auto",targetId){
    if(!["walk","run","jump","dance","rest","observe"].includes(kind))return false;
    if(this.task)this.emit("interrupted",{kind:this.task.kind,source:this.task.source});
    const target=kind==="walk"||kind==="run"?this.pickTarget(targetId):null;
    if((kind==="walk"||kind==="run")&&!target)return false;
    this.task={kind,source,target,elapsed:0,initialEnergy:this.energy,duration:{jump:2,dance:6,rest:7,observe:4}[kind]||0};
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
    this.task=null;this.goal="Elegir mi próxima actividad";this.next=this.age+.5+this.random()*1.3;}
  step(dt,context={}){
    dt=clamp(Number(dt)||0,0,.25);if(!dt)return this.snapshot();
    this.age+=dt;this.curiosity=clamp(this.curiosity+dt*.007,0,1);this.social=clamp(this.social+dt*.003,0,1);
    if(this.task){const t=this.task;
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
      if(context.autonomous!==false&&this.age>=this.next){
        const candidates=this.rank(context);
        if(candidates.length){const best=candidates[0];this.lastDecision={kind:best.kind,score:best.score,reason:best.reason,age:this.age};this.start(best.kind,"auto");}
      }
    }
    return this.snapshot();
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
    const remaining=t.target?Math.hypot(t.target.x-this.position.x,t.target.z-this.position.z)/(t.kind==="run"?1.65:.82):Math.max(0,t.duration-t.elapsed);
    return clamp(.35+.22*this.preferences[t.kind]+(remaining<1.5?.23:0)+(t.kind==="rest"&&this.energy<.35?.28:0),0,1);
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
 const api={World,intent,places,labels,pageText,smooth};
 if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.NpcIntWorld=api;
})(typeof globalThis!=="undefined"?globalThis:this);
