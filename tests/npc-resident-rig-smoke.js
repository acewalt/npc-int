"use strict";
const assert=require("node:assert/strict"),R=require("../npc-resident-rig.js");
class Group{constructor(){this.children=[];this.scale={setScalar:v=>this.scalar=v};this.position={set:(...v)=>this.pos=v};}add(v){this.children.push(v);}}
class Action{constructor(){this.rate=1;this.stopped=false;}reset(){this.stopped=false;return this;}setEffectiveWeight(){return this;}setEffectiveTimeScale(v){this.rate=v;return this;}getEffectiveTimeScale(){return this.rate;}play(){return this;}crossFadeTo(next,d){this.next=next;this.duration=d;return this;}stop(){this.stopped=true;}}
class Mixer{constructor(model){this.model=model;this.time=0;this.actions=new Map();}clipAction(c){if(!this.actions.has(c))this.actions.set(c,new Action());return this.actions.get(c);}update(dt){this.time+=dt;}stopAllAction(){this.stopped=true;}uncacheRoot(m){this.uncached=m;}}
const T={Group,AnimationMixer:Mixer};
const material={color:{value:0x876655},clone(){return {color:{setHex(v){this.value=v;}},roughness:.5,metalness:0,dispose(){this.disposed=true;}};}};
const geometry={dispose(){throw Error("Shared geometry disposed");}},texture={dispose(){throw Error("Shared texture disposed");}};
const source={material,geometry,texture};
const clone=src=>{const sk={dispose(){this.disposed=true;}},mesh={isMesh:true,isSkinnedMesh:true,skeleton:sk,geometry:src.geometry,material:[src.material,src.material]};return {mesh,traverse(fn){fn(mesh);}};};
const clips={idle:{name:"Idle"},walk:{name:"Walking"},run:{name:"Run"}};
const opts={scale:.012,offset:{x:1,y:2,z:3},...clips};
const l=R.create(T,clone,source,Object.values(clips),{...opts,color:0xb68bdc}),t=R.create(T,clone,source,Object.values(clips),{...opts,color:0x59a9ae});
assert.notEqual(l.model.mesh.skeleton,t.model.mesh.skeleton);
assert.notEqual(l.mixer,t.mixer);
assert.notEqual(l.model.mesh.material[0],t.model.mesh.material[0]);
assert.equal(l.model.mesh.material[0],l.model.mesh.material[1]);
assert.equal(l.model.mesh.material[0].color.value,0xb68bdc);
assert.equal(t.model.mesh.material[0].color.value,0x59a9ae);
assert.equal(source.material.color.value,0x876655);
assert.equal(l.model.mesh.geometry,t.model.mesh.geometry);
assert.equal(l.kind,"idle");
R.update(l,.1,.66,{walk:.82,run:1.65});assert.equal(l.kind,"walk");assert.equal(t.kind,"idle");
assert.ok(l.current.rate<1);
const walk=l.current;R.update(l,.1,0,{walk:.82,run:1.65});assert.equal(l.kind,"idle");assert.equal(walk.duration,.26);
R.update(l,.4,0,{walk:.82,run:1.65});assert.ok(walk.stopped);
R.update(t,.1,1.6,{walk:.82,run:1.65});assert.equal(t.kind,"run");
R.dispose(l);assert.ok(l.model.mesh.skeleton.disposed);assert.ok(l.model.mesh.material[0].disposed);assert.ok(!t.model.mesh.skeleton.disposed);assert.ok(!t.model.mesh.material[0].disposed);assert.ok(t.mixer!==l.mixer);
console.log("Resident FBX: independent rigs/materials, gait blend, shared-resource ownership OK");
