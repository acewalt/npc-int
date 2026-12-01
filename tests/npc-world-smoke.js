"use strict";
const assert=require("node:assert/strict"),W=require("../npc-world.js"),P=require("../npc-avatar-policy.js");
for(const neuralEnabled of [false,true]){
 const w=new W.World(()=>.2);
 const context={autonomous:true,drives:{curiosidad:.8},neuralEnabled};
 for(let i=0;i<140;i++)w.step(.1,context);
 assert.ok(w.history.some(e=>e.kind==="walk"));
 assert.ok(Object.keys(w.visits).length>0);
 assert.ok(Math.abs(w.position.x)<=3&&Math.abs(w.position.z)<=3);
 assert.equal(w.start("jump","user"),true);
 for(let i=0;i<25;i++)w.step(.1,{...context,busy:true});
 assert.ok(w.history.some(e=>e.kind==="jump"&&e.source==="user"));
 w.start("walk","auto");w.step(.1,{busy:true});assert.equal(w.task.kind,"walk");
 const before=w.position.x;w.start("run","user","observatorio");
 for(let i=0;i<60;i++)w.step(.1,{busy:true});
 assert.equal(w.visits.observatorio,1);
 assert.ok(w.energy>=0&&w.energy<=1);
}
for(const s of ["salta","puedes saltar?","salta para ver","quiero que saltes"])assert.equal(W.intent(s).kind,"jump");
assert.equal(W.intent("corre").kind,"run");assert.equal(W.intent("ve al jardin").target,"jardin");
assert.equal(W.intent("no saltes"),null);assert.equal(W.intent("mi perro corre"),null);
assert.ok(W.intent("que quieres hacer hoy?").query);
assert.equal(P.chooseExact([{name:"Talking_(1)"}],"jump"),null);
assert.equal(P.chooseExact([{name:"Standing_Jump"}],"jump").name,"Standing_Jump");
assert.ok(W.pageText("palabra ".repeat(100),125).every(x=>x.length<=125));
assert.ok(W.smooth(0,100,.016)>0&&W.smooth(0,100,.016)<100);
for(const neuralEnabled of [false,true]){
 const w=new W.World(()=>.2);
 w.start("walk","auto","jardin");w.social=0;
 assert.equal(w.consider("talk",{drives:{social:0},affinity:0}).accepted,false);
 assert.equal(w.task.kind,"walk");
 for(let i=0;i<80;i++)w.step(.1,{busy:true,autonomous:true,neuralEnabled});
 assert.ok(w.history.some(e=>e.target==="jardin"));
 assert.notEqual(w.preferences.walk,.55);
 w.reset();w.social=1;assert.equal(w.consider("talk",{drives:{social:1},affinity:1}).accepted,true);
 assert.equal(w.consider("talk",{drives:{social:1},affinity:1}).accepted,false);
 w.reset();w.energy=.1;
 assert.equal(w.rank({available:["walk","rest"]})[0].kind,"rest");
 w.start("rest","auto");assert.equal(w.consider("run").accepted,false);
 for(let i=0;i<5000;i++)w.step(.1,{autonomous:true,neuralEnabled,available:["walk","rest","observe","dance"]});
 assert.ok(w.history.some(e=>e.source==="auto"));
 assert.ok(w.history.every(e=>["walk","rest","observe","dance"].includes(e.kind)));
 assert.ok(w.energy>=0&&w.energy<=1);
 assert.ok(w.history.length<=80);
}
console.log("Embodied world: autonomy, bounded navigation, physical requests, dialogue paging; both routing flags OK (not real Qwen inference)");
