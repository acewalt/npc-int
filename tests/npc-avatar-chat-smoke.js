
"use strict";
const assert=require("node:assert/strict"),W=require("../npc-world.js"),P=require("../npc-avatar-policy.js");
const source=require("node:fs").readFileSync(require("node:path").join(__dirname,"../npc-avatar.js"),"utf8");
function setup(neural,saved){
 class Element{
   constructor(){this.children=[];this.options=[];this.value="";this.textContent="";this.hidden=false;this.dataset={};this.style={setProperty(){}};this.nodes=new Map();this.attrs={};this.classList={add(){},contains(){return false;},toggle(){return true;}};}
   querySelector(s){if(!this.nodes.has(s))this.nodes.set(s,new Element());return this.nodes.get(s);}
   querySelectorAll(){return [];} append(...x){this.children.push(...x);} replaceChildren(...x){this.children=x;this.options=[];} addEventListener(){} setAttribute(k,v){this.attrs[k]=v;} getContext(){return null;} remove(){}
 }
 const host=new Element(),terminal=new Element();host.parentElement=new Element();
 const debug=new Element(),status=new Element(),storage=new Map(saved?[["npc-int.life.v1",saved]]:[]);
 const document={getElementById:id=>id==="npc-avatar"?host:id==="terminal"?terminal:id==="nia-debug"?debug:id==="nia-chat-status"?status:null,createElement:()=>new Element(),addEventListener(){},baseURI:"https://example.invalid/"};
 const window={NpcIntWorld:W,NpcAvatarPolicy:P,addEventListener(){}};
 class Observer{observe(){}takeRecords(){return [];}}
 const localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)};
 const factory=new Function("window","document","MutationObserver","HTMLElement","localStorage","fetch","performance","URL","console","neural",`
   const brain={relation:{name:"Jugador"},identity:{name:"NIA"},drives:{social:.5},remember(){},moodLabel(){return "neutral"}};
   const log=[], invocations=[];
   function markHumanActivity(){}
   let command=()=>{};
   let print=(kind,prefix,text)=>log.push({kind,text});
   let send=async text=>{print("user","Jugador",text);invocations.push(text);await Promise.resolve();if(text==="fallo")return null;const answer=(neural?"neural: ":"local: ")+text;print("npc","NIA",answer);return answer;};
   `+source+`
   ;return {send,log,invocations,world:window.NpcIntEmbodiedWorld};`);
 const result=factory(window,document,Observer,Element,localStorage,async()=>{throw Error("no WebGL in mock")},{now:()=>0},URL,{warn(){}},neural);
 return {...result,saved:()=>storage.get("npc-int.life.v1")};
}

async function testNlpWrapper(){
  const source=require("node:fs").readFileSync(require("node:path").join(__dirname,"../nlp-web.js"),"utf8");
  const start=source.indexOf("  const previousSend=send;"),end=source.indexOf("  const oldCommand=command;",start);
  const run=new Function("enabled", "let sent=[];const service={enabled};let send=async t=>{await Promise.resolve();sent.push('local:'+t);return 'local:'+t;};const brain={relation:{name:'Jugador'},identity:{name:'NIA'},hear:async t=>'nlp:'+t};const print=(kind,prefix,text)=>{if(kind==='npc')sent.push(text);};let command=()=>{};"+source.slice(start,end)+";return {send,sent};");
  for(const enabled of [false,true]){const x=run(enabled);assert.equal(await x.send("hola"),(enabled?"nlp: ":"local: ").replace(" ","")+"hola");assert.equal(x.sent.length,1);}
  console.log("NLP wrapper returns response promise and prints exactly once");
}

(async()=>{
 await testNlpWrapper();
 for(const neural of [false,true]){
   const h=setup(neural);await Promise.all([h.send("primer mensaje"),h.send("segundo mensaje"),h.send("qué proyectos tienes")]);
   let s=h.world.snapshot();assert.equal(s.episodes.length,3);
   assert.deepEqual(s.episodes.map(x=>x.status),["answered","answered","answered"]);
   assert.deepEqual(h.invocations,["primer mensaje","segundo mensaje"]);
   assert.equal(s.episodes[0].reply,(neural?"neural: ":"local: ")+"primer mensaje");
   assert.equal(s.episodes[1].reply,(neural?"neural: ":"local: ")+"segundo mensaje");
   assert.ok(s.episodes[2].reply.includes("propósito"));
   await h.send("fallo");assert.equal(h.world.snapshot().episodes.at(-1).status,"failed");
   const restored=setup(neural,h.saved());await restored.send("qué recuerdas de mi");
   assert.ok(restored.world.snapshot().episodes.at(-1).reply.includes("segundo mensaje"));
   assert.equal(restored.world.snapshot().episodes.length,5);
   const before=restored.log.filter(x=>x.kind==="npc").length;
   await restored.send("y la fuente de agua?");
   assert.equal(restored.world.snapshot().episodes.at(-1).status,"answered");
   assert.ok(restored.world.snapshot().episodes.at(-1).reply.includes("fuente de agua está en fuente"));
   assert.equal(restored.log.filter(x=>x.kind==="npc").length,before+1);
   assert.equal(restored.invocations.length,0);
   await restored.send("ya la usaste?");
   assert.ok(restored.world.snapshot().episodes.at(-1).reply.includes("Aún no lo he utilizado"));
   await restored.send("qué ves?");
   assert.ok(restored.world.snapshot().episodes.at(-1).reply.includes("campo de percepción"));
   await restored.send("Luma, cuántos créditos tienes");assert.equal(restored.world.snapshot().episodes.at(-1).recipient,"luma");assert.ok(restored.world.snapshot().episodes.at(-1).reply.includes("créditos"));assert.equal(restored.invocations.length,0);
   await restored.send("Teo, qué has aprendido");assert.equal(restored.world.snapshot().episodes.at(-1).recipient,"teo");assert.ok(restored.world.snapshot().episodes.at(-1).reply.includes("especialidad"));
   const again=setup(neural,restored.saved());assert.equal(again.world.snapshot().episodes.at(-1).recipient,"teo");

 }
 console.log("Avatar chat adapter: ordered turns, both mocked routes, failure and reload OK");
})().catch(e=>{console.error(e);process.exitCode=1;});
