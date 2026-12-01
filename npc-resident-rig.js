"use strict";
(function(root){
 function create(T,clone,source,clips,options){
  // SkeletonUtils clones and rebinds each SkinnedMesh to its own bone hierarchy.
  // Geometry, textures and animation clips are immutable shared resources.
  const model=clone(source),root=new T.Group(),offset=new T.Group(),materials=new Map(),skeletons=new Set();
  try{
   model.traverse(n=>{
    if(n.isSkinnedMesh&&n.skeleton)skeletons.add(n.skeleton);
    if(!n.isMesh||!n.material)return;
    const tint=mat=>{if(!mat)return mat;if(!materials.has(mat)){const own=mat.clone();materials.set(mat,own);if(own.color?.setHex)own.color.setHex(options.color);if(typeof own.roughness==="number")own.roughness=.68;if(typeof own.metalness==="number")own.metalness=.08;}return materials.get(mat);};
    n.material=Array.isArray(n.material)?n.material.map(tint):tint(n.material);
   });
   root.scale.setScalar(options.scale);offset.position.set(options.offset.x,options.offset.y,options.offset.z);offset.add(model);root.add(offset);
   const mixer=new T.AnimationMixer(model),state={root,model,mixer,materials,skeletons,clips:{idle:options.idle,walk:options.walk,run:options.run,sit:options.sit,talk:options.talk},current:null,kind:null,fading:new Map()};
   update(state,0,0,{walk:.82,run:1.65});return state;
  }catch(e){for(const m of materials.values())m.dispose();for(const sk of skeletons)sk.dispose();throw e;}
 }
 function update(s,dt,speed,gait,pose=null,clip=null){
  if(clip&&pose)s.clips[pose]=clip;
  const desired=pose&&s.clips[pose]&&speed<.08?pose:speed>.08?(speed>1.2&&s.clips.run?"run":"walk"):"idle";
  const kind=s.clips[desired]?desired:s.clips.idle?"idle":s.clips.walk?"walk":s.clips.run?"run":null;
  if(kind&&(kind!==s.kind||s.currentClip!==s.clips[kind])){
   const next=s.mixer.clipAction(s.clips[kind]),old=s.current;
   s.fading.delete(next);next.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).play();
   if(old&&old!==next){old.crossFadeTo(next,.26,false);s.fading.set(old,s.mixer.time+.29);}
   s.current=next;s.kind=kind;s.currentClip=s.clips[kind];
  }
  if(s.current){const rate=!["walk","run"].includes(s.kind)?1:Math.max(.25,Math.min(1.35,speed/(gait[s.kind]||.82)));const old=s.current.getEffectiveTimeScale();s.current.setEffectiveTimeScale(old+(rate-old)*(1-Math.exp(-Math.max(0,dt)*12)));}
  s.mixer.update(dt);
  for(const [action,end] of s.fading)if(s.mixer.time>=end){if(action!==s.current)action.stop();s.fading.delete(action);}
 }
 function dispose(s){
  s.mixer.stopAllAction();s.mixer.uncacheRoot(s.model);
  // Do not dispose shared FBX geometry or textures: NIA still owns them.
  for(const m of s.materials.values())m.dispose();for(const sk of s.skeletons)sk.dispose();
  s.fading.clear();
 }
 const api={create,update,dispose};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.NpcIntResidentRig=api;
})(typeof globalThis!=="undefined"?globalThis:this);
