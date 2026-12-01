"use strict";
(function(root){
 const stations={
  "book": {
    "asset": "interiors/cabinet_2",
    "size": [
      1.05,
      1.1,
      0.38
    ],
    "shift": [
      0,
      0,
      0
    ],
    "actions": [
      "estudiar"
    ]
  },
  "workbench": {
    "asset": "deds_others/table_38",
    "size": [
      1.2,
      0.85,
      0.7
    ],
    "shift": [
      0,
      0,
      0
    ],
    "actions": [
      "fabricar"
    ]
  },
  "music": {
    "asset": "entertainment/radio_03",
    "size": [
      0.66,
      0.38,
      0.45
    ],
    "shift": [
      0,
      1.06,
      0
    ],
    "actions": [
      "escuchar música"
    ],
    "keep": true
  },
  "bench": {
    "asset": "chairs/chair_08",
    "size": [
      0.62,
      1.05,
      0.65
    ],
    "shift": [
      0,
      0,
      0
    ],
    "actions": [
      "descansar"
    ]
  },
  "kitchen": {
    "asset": "electronics_kitchen/stove_04",
    "size": [
      1.4,
      1.1,
      0.72
    ],
    "shift": [
      0,
      0,
      -0.2
    ],
    "actions": [
      "cocinar"
    ]
  },
  "meal": {
    "asset": "deds_others/table_38",
    "size": [
      1.35,
      0.78,
      0.85
    ],
    "shift": [
      0,
      0,
      -0.2
    ],
    "actions": [
      "comer"
    ]
  },
  "seat": {
    "asset": "armchair/armchair_03",
    "size": [
      1.1,
      0.98,
      0.75
    ],
    "shift": [
      0,
      0,
      -0.22
    ],
    "actions": [
      "sentarse",
      "descansar"
    ]
  },
  "bunk": {
    "asset": "deds_others/bed_08",
    "size": [
      1.1,
      0.8,
      1.65
    ],
    "shift": [
      0,
      0,
      -0.25
    ],
    "actions": [
      "dormir"
    ]
  },
  "seeds": {
    "asset": "interiors/storage_box_1",
    "size": [
      0.85,
      0.7,
      0.65
    ],
    "shift": [
      0,
      0,
      0
    ],
    "actions": [
      "recoger semillas"
    ]
  }
};
 Object.assign(stations,{
   wash:{asset:"bath_hygiene/washbasin_04",size:[.85,1,.55],shift:[0,0,0],actions:["asearse"]},
   laundry:{asset:"bath_hygiene/washing_machine_03",size:[.85,1.15,.85],shift:[0,0,-.1],actions:["lavar ropa"]},
   tv:{asset:"entertainment/tv_03",size:[.95,.75,.35],shift:[1.2,.60,-.18],actions:["ver televisión"]}
 });
 const BASE="NIA_Biblioteca_Web_optimizada/";
 function fitScale(size,limits){
   if(!Array.isArray(size)||size.length!==3||!Array.isArray(limits)||limits.length!==3||!size.every(v=>Number.isFinite(v)&&v>=0)||!limits.every(v=>Number.isFinite(v)&&v>0))throw Error("Invalid dimensions");
   const ratios=size.map((v,i)=>v>1e-6?limits[i]/v:Infinity),s=Math.min(...ratios);
   if(!Number.isFinite(s)||s<=0)throw Error("Empty asset bounds");
   return s;
 }
 // slot.yaw is the intended forward (+Z). Source models can have a different local forward.
 function orientation(slot){const facing=Number.isFinite(slot.yaw)?slot.yaw:0,offset=Number.isFinite(slot.yawOffset)?slot.yawOffset:/^chairs\//.test(slot.asset)?Math.PI:slot.asset==="interiors/couch"?Math.PI:0;return {facing,meshYaw:facing+offset};}
 function mount(T,instance,slot){
   // Normalize actual geometry bounds, rather than relying on the source unit scale.
   const wrapper=new T.Group();wrapper.add(instance);wrapper.updateMatrixWorld(true);
   const bounds=new T.Box3().setFromObject(wrapper);
   const size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
   const scale=fitScale([size.x,size.y,size.z],slot.size);
   instance.position.x-=center.x;instance.position.y-=bounds.min.y;instance.position.z-=center.z;
   wrapper.scale.setScalar(scale);wrapper.position.set(...slot.position);const facing=orientation(slot);wrapper.rotation.y=facing.meshYaw;wrapper.userData.facingYaw=facing.facing;
   wrapper.userData.fittedSize=[size.x*scale,size.y*scale,size.z*scale];wrapper.userData.assetId=slot.asset;wrapper.userData.station=slot.station||null;
   return wrapper;
 }
 // Partition layered rectangular surfaces into disjoint tiles. Last surface wins.
 function partitionSlabs(slabs){
   const xs=[...new Set(slabs.flatMap(s=>[s.x-s.w/2,s.x+s.w/2]))].sort((a,b)=>a-b),zs=[...new Set(slabs.flatMap(s=>[s.z-s.d/2,s.z+s.d/2]))].sort((a,b)=>a-b),tiles=[];
   for(let j=0;j<zs.length-1;j++){let run=null;for(let k=0;k<xs.length-1;k++){
     const x=(xs[k]+xs[k+1])/2,z=(zs[j]+zs[j+1])/2;
     const s=slabs.findLast(s=>Math.abs(x-s.x)<s.w/2&&Math.abs(z-s.z)<s.d/2);
     if(!s){run=null;continue;}
     if(run&&run.color===s.color&&Math.abs(run.x+run.w/2-xs[k])<1e-7){const left=run.x-run.w/2;run.w=xs[k+1]-left;run.x=left+run.w/2;}
     else{run={x,z,w:xs[k+1]-xs[k],d:zs[j+1]-zs[j],color:s.color};tiles.push(run);}
   }}return tiles;
 }
 function create(T,library,{concurrency=2}={}){
   const slots=[],loaded=new Map(),failures=new Map();let active=0,catalogReady=false,disabled=false,error="";
   function add(slot){if(!slot?.id||slots.some(x=>x.id===slot.id))throw Error("Duplicate asset slot");slots.push({...slot,state:"waiting"});}
   function info(){return {catalog:library.assets?.size||0,loaded:loaded.size,failed:failures.size,total:slots.length,packs:library.packs?.size||0,ready:catalogReady,disabled,error,loading:active,waiting:slots.filter(s=>s.state==="waiting"&&(!s.enabled||s.enabled())).length};}
   function search(query="",limit=30){
     const terms=String(query).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").split(/\s+/).filter(Boolean);
     return [...(library.assets?.values()||[])].filter(a=>terms.every(t=>(a.id+" "+a.nombre_original+" "+a.categoria+" "+a.acciones_sugeridas.join(" ")).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").includes(t))).slice(0,limit);
   }
   async function init(){try{await library.init();catalogReady=true;}catch(e){disabled=true;error=String(e?.message||e);console.warn("NIA asset catalog",e);}return info();}
   function pump(){
     if(!catalogReady||disabled)return;
     for(const slot of slots){
       if(active>=concurrency)break;
       if(slot.state!=="waiting"||slot.enabled&&!slot.enabled())continue;
       if(slot.support){const base=slots.find(x=>x.id===slot.support);if(!base||base.state!=="ready"&&base.state!=="failed")continue;}
       slot.state="loading";active++;
       Promise.resolve().then(()=>library.instantiate(slot.asset)).then(instance=>{
         const position=[...slot.position];if(slot.support){const base=loaded.get(slot.support);if(base)position[1]=base.mesh.position.y+base.mesh.userData.fittedSize[1]+(slot.lift||0);}
         const mesh=mount(T,instance,{...slot,position});slot.parent.add(mesh);
         if(slot.fallback)slot.fallback.visible=false;
         slot.state="ready";loaded.set(slot.id,{mesh,slot});
       }).catch(e=>{slot.state="failed";failures.set(slot.id,String(e?.message||e));console.warn("NIA asset",slot.asset,e);}).finally(()=>{active--;pump();});
     }
   }
   function statusFor(station){const slot=slots.find(x=>x.station===station);return slot?{asset:slot.asset,state:slot.state,actions:stations[station]?.actions||[]}:null;}
   return {add,init,pump,info,search,statusFor,slots,loaded,failures};
 }
 const api={BASE,stations,fitScale,orientation,mount,partitionSlabs,create};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.NpcIntHabitatAssets=api;
})(typeof globalThis!=="undefined"?globalThis:this);
