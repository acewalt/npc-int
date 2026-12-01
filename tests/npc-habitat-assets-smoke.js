"use strict";
const assert=require("node:assert/strict"),A=require("../npc-habitat-assets.js"),W=require("../npc-world.js");
const catalog=JSON.parse(require("node:fs").readFileSync(require("node:path").join(__dirname,"../NIA_Biblioteca_Web_optimizada/catalogo.json"),"utf8")).assets;
class V{constructor(x=0,y=0,z=0){this.set(x,y,z);}set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}}
class Group{constructor(){this.children=[];this.position=new V();this.rotation={y:0};this.scale={setScalar:v=>this.factor=v};this.userData={};this.visible=true;}add(n){this.children.push(n);}updateMatrixWorld(){}}
class Bounds{constructor(){this.min=new V(-1,-.5,-1);}setFromObject(){return this;}getSize(v){return v.set(2,1,2);}getCenter(v){return v.set(0,0,0);}}
const T={Group,Box3:Bounds,Vector3:V};
async function run(){
 assert.equal(catalog.length,595);
 assert.equal(A.orientation({asset:"chairs/chair_08",yaw:0}).meshYaw,Math.PI);
 assert.equal(A.orientation({asset:"chairs/chair_04",yaw:Math.PI/2}).facing,Math.PI/2);
 assert.equal(A.orientation({asset:"interiors/table",yaw:0}).meshYaw,0);
 assert.equal(A.orientation({asset:"chairs/chair_04",yaw:0,yawOffset:0}).meshYaw,0);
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
 // Execute the actual scene-building function with minimal rendering stand-ins.
 const avatar=require("node:fs").readFileSync(require("node:path").join(__dirname,"../npc-avatar.js"),"utf8");
 const build=avatar.slice(avatar.indexOf("  function buildWorld(){"),avatar.indexOf("  function clearResidentAvatars"));
 class SceneObject{constructor(...args){this.children=[];this.position={set(){}};this.rotation={};this.scale={set(){}};this.material=args[1];}add(n){this.children.push(n);}}
 const three=new Proxy({},{get:()=>SceneObject}),ctx={fillRect(){},fillText(){}},doc={createElement:()=>({getContext:()=>ctx})};
 let actualTiles=[];
 const actualA={...A,partitionSlabs(s){actualTiles=A.partitionSlabs(s);return actualTiles;}};
 const slots=new Function("THREE","W","document","window",`let scene=new THREE.Group(),world=new W.World(),assetSlots=[],roomLights=[],labels3D=[],farmMeshes=new Map(),farmSoils=new Map(),stationMeshes=new Map(),residentMeshes=new Map(),communityMeshes=new Map(),roomLamp,roomAtlas,roomPlant,heldCup,foodDisplay;${build};buildWorld();return assetSlots;`)(three,W,doc,{NpcIntHabitatAssets:actualA});
 assert.ok(slots.length>=50);assert.equal(new Set(slots.map(s=>s.id)).size,slots.length);
 for(const s of slots){assert.ok(catalog.some(a=>a.id===s.asset));assert.ok(!s.support||slots.some(x=>x.id===s.support));}
 assert.ok(actualTiles.length>0);
 for(let j=0;j<actualTiles.length;j++)for(let k=j+1;k<actualTiles.length;k++){const a=actualTiles[j],b=actualTiles[k];assert.ok(Math.min(a.x+a.w/2,b.x+b.w/2)-Math.max(a.x-a.w/2,b.x-b.w/2)<1e-7||Math.min(a.z+a.d/2,b.z+b.d/2)-Math.max(a.z-a.d/2,b.z-b.d/2)<1e-7);}
 const tiles=A.partitionSlabs([{x:0,z:0,w:4,d:4,color:1},{x:0,z:0,w:2,d:2,color:2}]);
 assert.equal(tiles.reduce((s,t)=>s+t.w*t.d,0),16);assert.equal(tiles.filter(t=>t.color===2).reduce((s,t)=>s+t.w*t.d,0),4);
 console.log("Real scene slots: "+slots.length+" unique; "+actualTiles.length+" disjoint floor tiles; catalog and support references OK");
 console.log("Catalog bindings, bounds, queue, failure fallback, accessory alignment and unlock gating OK");
}
run().catch(e=>{console.error(e);process.exitCode=1;});
