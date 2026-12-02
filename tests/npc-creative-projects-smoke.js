"use strict";
const assert=require("node:assert/strict"),W=require("../npc-world.js");
function setup(){
 const w=new W.World(()=>.5);w.society.enabled=w.communityEnabled=w.farmEnabled=true;
 for(const p of w.community.projects){p.stage=W.communityProjects.find(x=>x.id===p.id).steps.length;p.done=true;}
 w.age=200;w.visits.jardin=1;w.visits.centro=1;
 return w;
}
const at=(w,id,site)=>{const p=W.places.find(x=>x.id===site);w.socialActor(id).position={x:p.x,z:p.z};};
const w=setup(),ideas=w.creativeIdeas("nia");
assert.ok(ideas.length>=2);assert.equal(new Set(ideas.map(x=>x.signature)).size,ideas.length);
assert.equal(w.proposeCreative("nia",{signature:"fake"}),null);
const project=w.proposeCreative("nia",ideas[0]);assert.ok(project);assert.equal(new Set([project.author,project.reviewer,project.publisher]).size,3);
assert.equal(w.proposeCreative("nia",ideas[1]),null);
assert.equal(w.creativeStep(project.reviewer,project.id,0),false);
at(w,project.author,project.first);assert.ok(w.creativeStep(project.author,project.id,0));
assert.equal(project.samples.length,1);assert.equal(w.creativeStep(project.author,project.id,0),false);
const restored=new W.World();assert.ok(restored.restore(JSON.parse(JSON.stringify(w.save()))));
const p=restored.society.creative[0];assert.equal(p.stage,1);assert.equal(p.samples[0].value,project.samples[0].value);
at(restored,p.reviewer,p.second);assert.ok(restored.creativeStep(p.reviewer,p.id,1));
at(restored,p.publisher,"biblioteca");assert.ok(restored.creativeStep(p.publisher,p.id,2));
assert.equal(p.status,"done");assert.equal(p.stage,3);assert.ok(p.result.includes(String(p.samples[0].value)));assert.ok(p.result.includes(String(p.samples[1].value)));
for(const id of [p.author,p.reviewer,p.publisher])assert.ok(restored.lifeMind(id).knowledge.some(k=>k.includes(p.id)));
assert.equal(restored.creativeStep(p.publisher,p.id,2),false);
assert.ok(!restored.creativeIdeas("nia").some(x=>x.signature===p.signature));
const auto=setup();auto.tickCreative();assert.equal(auto.society.creative.length,1);
const pending=auto.society.creative[0];auto.age+=901;auto.tickCreative();assert.equal(pending.status,"expired");
const corrupted=setup(),save=JSON.parse(JSON.stringify(corrupted.save()));save.society.creative=[{id:"creative-1",status:"done",stage:3}];assert.ok(corrupted.restore(save));assert.equal(corrupted.society.creative.length,0);
console.log("Creative composition, review, physical steps, measured results, persistence, expiry and duplicate rejection OK");
