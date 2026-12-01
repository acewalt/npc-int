"use strict";
const assert=require("node:assert/strict"),A=require("../npc-habitat-assets.js"),W=require("../npc-world.js");
const catalog=JSON.parse(require("node:fs").readFileSync(require("node:path").join(__dirname,"../NIA_Biblioteca_Web_optimizada/catalogo.json"),"utf8")).assets;
class V{constructor(x=0,y=0,z=0){this.set(x,y,z);}set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}}
class Group{constructor(){this.children=[];this.position=new V();this.rotation={y:0};this.scale={setScalar:v=>this.factor=v};this.userData={};this.visible=true;}add(n){this.children.push(n);}updateMatrixWorld(){}}
class Bounds{constructor(){this.min=new V(-1,-.5,-1);}setFromObject(){return this;}getSize(v){return v.set(2,1,2);}getCenter(v){return v.set(0,0,0);}}
const T={Group,Box3:Bounds,Vector3:V};
async function run(){
 assert.equal(catalog.length,595);
 for(const [id,b] of Object.entries(A.stations)){assert.ok(W.objects.some(o=>o.id===id));assert.ok(catalog.some(a=>a.id===b.asset&&!a.componente_revisar));assert.ok(b.actions.length>0);}
 assert.equal(A.fitScale([2,1,4],[1,2,1]),.25);assert.equal(A.fitScale([1,0,1],[2,1,2]),2);assert.throws(()=>A.fitScale([0,0,0],[1,1,1]));
 const parent=new Group(),fallback=new Group(),badFallback=new Group(),jobs=[];
 let unlocked=false;
 const library={assets:new Map(catalog.map(a=>[a.id,a])),packs:new Map(),async init(){},instantiate(id){return new Promise((resolve,reject)=>jobs.push({id,resolve,reject}));}};
 const loader=A.create(T,library,{concurrency:2});
 loader.add({id:"base",asset:"interiors/table",position:[0,0,0],size:[1,1,1],parent,fallback});
 loader.add({id:"bad",asset:"missing",position:[0,0,0],size:[1,1,1],parent,fallback:badFallback});
 loader.add({id:"book",asset:"entertainment/book_01",position:[0,0,0],size:[.4,.3,.4],parent,support:"base",lift:.02});
 loader.add({id:"reward",asset:"interiors/lamp",position:[0,0,0],size:[1,1,1],parent,enabled:()=>unlocked});
 assert.throws(()=>loader.add({id:"base"}));
 const flush=async()=>{for(let j=0;j<12;j++)await Promise.resolve();};
 await loader.init();loader.pump();await flush();assert.equal(jobs.length,2);assert.ok(fallback.visible);
 jobs[0].resolve(new Group());jobs[1].reject(Error("simulated unavailable pack"));await flush();
 assert.equal(loader.info().loaded,1);assert.equal(loader.info().failed,1);assert.ok(!fallback.visible);assert.ok(badFallback.visible);assert.equal(jobs.length,3);assert.equal(jobs[2].id,"entertainment/book_01");
 jobs[2].resolve(new Group());await flush();assert.equal(loader.loaded.get("book").mesh.position.y,.52);assert.equal(loader.info().loaded,2);assert.ok(!loader.loaded.has("reward"));
 unlocked=true;loader.pump();await flush();assert.equal(jobs.length,4);jobs[3].resolve(new Group());await flush();assert.equal(loader.info().loaded,3);assert.ok(loader.search("asiento").length>0);assert.equal(loader.search("nonexistent asset").length,0);
 console.log("Catalog bindings, bounds, queue, failure fallback, accessory alignment and unlock gating OK");
}
run().catch(e=>{console.error(e);process.exitCode=1;});
