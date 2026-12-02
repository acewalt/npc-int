"use strict";
const assert=require("node:assert/strict"),W=require("../npc-world.js"),P=require("../npc-avatar-policy.js");
for(const neuralEnabled of [false,true]){
 const w=new W.World(()=>.2);
 const context={autonomous:true,drives:{curiosidad:.8},neuralEnabled};
 for(let i=0;i<140;i++)w.step(.1,context);
 assert.ok(w.history.some(e=>e.kind==="walk"));
 assert.ok(Object.keys(w.visits).length>0);
 assert.ok(Math.abs(w.position.x)<=W.BOUNDS&&Math.abs(w.position.z)<=W.BOUNDS);
 assert.equal(w.start("jump","user"),true);
 for(let i=0;i<25;i++)w.step(.1,{...context,busy:true});
 assert.ok(w.history.some(e=>e.kind==="jump"&&e.source==="user"));
 w.start("walk","auto");w.step(.1,{busy:true});assert.equal(w.task.kind,"walk");
 const before=w.visits.observatorio||0;w.start("run","user","observatorio");
 for(let i=0;i<220&&w.task?.kind==="run";i++)w.step(.1,{busy:true,autonomous:false});
 assert.equal(w.visits.observatorio,before+1);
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

for(const neuralEnabled of [false,true]){
 const w=new W.World(()=>.2), context={autonomous:true,busy:true,neuralEnabled,available:["walk","rest","observe","dance","jump","run"]};
 for(let i=0;i<9000;i++){w.step(.1,context);w.drain();}
 assert.ok(w.goalLog.some(g=>g.status==="completed"&&g.totalSteps>1));
 assert.ok(Object.values(w.siteMemory).some(m=>m.observations>0));
 assert.ok(w.goalLog.some(g=>g.key.startsWith("compare:")));
 assert.ok(w.actionMemory.walk.count>0);
 assert.ok(w.goalLog.length<=60);
 assert.ok(w.energy>=0&&w.energy<=1);
 w.reset();assert.equal(w.goalLog.length,0);assert.equal(Object.keys(w.siteMemory).length,0);
 w.energy=.12;for(let i=0;i<25;i++)w.step(.1,context);assert.equal(w.task.kind,"rest");
 w.reset();for(let i=0;i<50;i++)w.step(.1,context);
 assert.ok(w.activeGoal);w.start("jump","user");assert.equal(w.activeGoal,null);assert.equal(w.goalLog.at(-1).status,"interrupted");
 w.reset();for(let i=0;i<1000;i++)w.step(.1,{autonomous:true,available:["rest","observe"]});
 assert.ok(w.history.every(e=>["rest","observe"].includes(e.kind)));
}
console.log("Autotelic goal generation, multi-step execution, experience learning and interruption OK");

for(const neuralEnabled of [false,true]){
 const w=new W.World(()=>.2);
 for(let i=0;i<9000;i++){w.step(.1,{autonomous:true,busy:true,neuralEnabled,available:["walk","run","observe","rest","dance","jump"]});w.drain();}
 const goals=w.snapshot().goalHistory.filter(g=>g.status==="completed");
 const families=new Set(goals.map(g=>g.key.split(":")[0]));
 assert.ok(families.size>=3);
 const compares=goals.filter(g=>g.key.startsWith("compare:"));
 assert.ok(compares.length>0&&compares.length<goals.length*.8);
 assert.ok(compares.every(g=>g.evidence?.length===2&&g.evidence.every(e=>e.observations>0)));
}
console.log("Goal diversity and recorded comparison evidence OK");

for(const neuralEnabled of [false,true]){
 const w=new W.World(()=>.2);w.start("walk","user","jardin");
 w.step(.05,{autonomous:false});assert.ok(w.speed<W.GAIT.walk);
 for(let i=0;i<300&&w.task;i++){w.step(.05,{autonomous:false});assert.ok(w.speed<=W.GAIT.walk+.001);}
 assert.equal(w.position.x,-2.3);assert.equal(w.position.z,-1.8);assert.equal(w.speed,0);
 assert.ok(w.setGait("walk",1.1));assert.equal(w.setGait("walk",NaN),false);
 for(let i=0;i<900;i++){w.step(.1,{autonomous:true,neuralEnabled});w.drain();}
 const saved=JSON.parse(JSON.stringify(w.save())), copy=new W.World(()=>.2);
 assert.ok(copy.restore(saved));assert.equal(copy.age,w.age);assert.equal(copy.position.x,w.position.x);assert.equal(copy.goalLog.length,w.goalLog.length);assert.equal(copy.gait.walk,1.1);assert.equal(copy.speed,0);
 assert.equal(copy.activeGoal?.cursor,w.activeGoal?.cursor);
 assert.equal(copy.restore({version:1,age:NaN}),false);
 for(let i=0;i<500;i++){copy.step(.1,{autonomous:true,neuralEnabled});copy.drain();}
 assert.ok(copy.age>saved.age);
 copy.reset();assert.equal(copy.age,0);assert.equal(copy.history.length,0);
}
console.log("In-place locomotion, arrival, calibration and life restore OK");

for(const a of W.places)for(const b of W.places){const route=W.route(a,b);assert.ok(route);let last=a;for(const p of route){assert.ok(W.clear(last,p));last=p;}}
for(const neuralEnabled of [false,true]){
 const w=new W.World(()=>.2),ctx={autonomous:true,available:["walk","run","rest","observe","interact","dance","jump"],neuralEnabled};
 w.needs.thirst=1;assert.ok(w.requestObject("water"));
 for(let i=0;i<400&&w.activeGoal;i++)w.step(.1,ctx);
 assert.equal(w.objectMemory.water.uses,1);assert.ok(w.needs.thirst<.6);
 assert.equal(w.start("interact","user",null,false,"book"),false);
 const prev=w.position.x;w.acknowledge("hola",{override:true});w.step(.1,{...ctx,attentive:true});assert.equal(w.position.x,prev);
 for(let i=0;i<15000;i++){w.step(.1,ctx);w.drain();}
 assert.ok(Object.keys(w.objectMemory).length>=3);
 assert.ok(w.journal.length<=100);assert.ok(w.inventory.notes>0);
 assert.ok(W.clear(w.position,w.position));assert.ok(w.needs.thirst>=0&&w.needs.thirst<=1);
 const copy=new W.World();assert.ok(copy.restore(JSON.parse(JSON.stringify(w.save()))));assert.equal(copy.inventory.notes,w.inventory.notes);assert.equal(copy.objectMemory.water.uses,w.objectMemory.water.uses);
}
console.log("Expanded world, collision-free routes, functional objects, needs, attention and persistence OK");

assert.equal(W.intent("qué objetos hay").topic,"map");
assert.equal(W.intent("qué has aprendido").topic,"learning");
assert.equal(W.intent("usa la fuente").object,"water");
assert.equal(W.intent("no uses la fuente"),null);

for(const neuralEnabled of [false,true]){
 const w=new W.World(()=>.2),ctx={autonomous:true,available:["walk","run","rest","observe","interact","dance","jump"],neuralEnabled};
 for(let i=0;i<36000;i++){w.step(.1,ctx);w.drain();}
 assert.ok(w.achievements.length>=2);assert.ok(w.projectSummary().some(p=>p.done));
 const id=w.receive("Me gusta diseñar personajes");assert.ok(w.answer(id,"Lo recordaré"));assert.equal(w.recall("personajes")[0].text,"Me gusta diseñar personajes");assert.equal(w.answer(id,"duplicado"),false);
 const copy=new W.World();assert.ok(copy.restore(JSON.parse(JSON.stringify(w.save()))));assert.equal(copy.achievements.length,w.achievements.length);assert.equal(copy.recall("personajes")[0].id,id);
 assert.equal(copy.projectSummary().filter(p=>p.done).length,w.projectSummary().filter(p=>p.done).length);
}
assert.equal(W.intent("Nia, ve a tu cuarto").target,"cuarto");
assert.equal(W.intent("duerme").object,"bed");
console.log("Personal room, irreversible project stages and conversation recall OK");

for(const seed of [.2,.6,.9]){
 const w=new W.World(()=>seed),ctx={autonomous:true,available:["walk","run","rest","observe","interact","dance","jump"],compact:true};
 let finished=false,after=0,repeated=0;
 for(let i=0;i<36000;i++){
   w.step(.1,ctx);
   for(const e of w.drain())if(finished&&e.type==="goal-result"){after++;if(e.key.startsWith("compare:")||e.key.startsWith("practice:"))repeated++;}
   if(w.achievements.length===3)finished=true;
 }
 assert.ok(finished);assert.ok(after>0);assert.equal(repeated,0);
 assert.ok(w.quietTime>250);
 assert.ok(W.clear(w.position,w.position));
}
console.log("Post-project quiet time and reduced routine repetition OK");

for(const seed of [.2,.6,.9]){
 const w=new W.World(()=>seed),ctx={autonomous:true,available:["walk","run","rest","observe","interact","dance","jump"],compact:true};
 for(let i=0;i<36000;i++){w.step(.1,ctx);w.drain();}
 assert.ok(w.achievements.length===3);
 assert.ok(w.findings.length>=3);assert.ok(w.findings.length<=W.objects.length);
 for(const f of w.findings){const q=w.research[f.id];assert.equal(q.status,"resolved");assert.ok(Math.abs(q.first.before-q.second.before)>=.18);}
 assert.ok(w.dayState().number>=3);
 const copy=new W.World();assert.ok(copy.restore(JSON.parse(JSON.stringify(w.save()))));assert.equal(copy.findings.length,w.findings.length);assert.equal(copy.dayState().number,w.dayState().number);
}
console.log("Experience-generated investigations, factual findings and day cycle OK");

const ext=new W.World(()=>.3),ctx={autonomous:true,extended:true,available:["walk","run","rest","observe","interact","dance","jump"],compact:true};
assert.equal(ext.interpret("usa fuente de agua").object,"water");
assert.equal(ext.interpret("y la fuente de agua?").topic,"object");
assert.equal(ext.interpret("ya la usaste?").object,"water");
assert.ok(ext.requestObject("water"));assert.ok(ext.objectReply("water").includes("pendiente"));
for(let i=0;i<600&&ext.requests.water.status==="pending";i++)ext.step(.1,ctx);
assert.equal(ext.requests.water.status,"completed");assert.ok(ext.objectReply("water").includes("completé"));
for(let i=0;i<24000;i++){ext.step(.1,ctx);ext.drain();}
assert.ok(ext.missions.length>0);assert.ok(ext.missions.some(m=>m.stage===m.stages.length));
assert.ok(ext.incidents.some(i=>i.status==="resolved"));assert.ok(ext.residents.some(r=>r.meetings>0));assert.ok(Object.keys(ext.percepts).length>0);
assert.ok(ext.residents.every(r=>W.clear(r.position,r.position)));
const restoredExt=new W.World();assert.ok(restoredExt.restore(JSON.parse(JSON.stringify(ext.save()))));assert.equal(restoredExt.missions.length,ext.missions.length);assert.equal(restoredExt.requests.water.status,"completed");assert.equal(restoredExt.residents[0].meetings,ext.residents[0].meetings);
console.log("Contextual objects, persistent missions, incidents, residents and perception OK");

assert.equal(W.intent("qué ves?").topic,"perception");
const quiet=new W.World(()=>.1);quiet.age=100;quiet.tickHabitat(.1);assert.equal(quiet.incidents.length,0);
quiet.objectMemory.water={uses:3,lastUsed:99,effect:.4};quiet.nextIncident=quiet.age;quiet.tickHabitat(.1);assert.equal(quiet.incidents[0].object,"water");
assert.ok(quiet.missions.some(m=>m.incident===quiet.incidents[0].id));
const checkAdvice=new W.World();assert.ok(checkAdvice.offerAdvice("not-a-real-goal"));checkAdvice.deliberate({available:["walk","rest"],extended:true});assert.notEqual(checkAdvice.activeGoal?.key,"not-a-real-goal");
console.log("Wear-driven events and bounded planner advice OK");

const farm=new W.World(()=>.3);farm.farmEnabled=true;
assert.equal(farm.farmAction("crop1"),"Sembrar");assert.ok(farm.farmUse("crop1",farm));assert.equal(farm.farm.seeds,5);assert.equal(farm.farmAction("crop1"),null);
for(let i=0;i<3700;i++){farm.age+=.1;farm.tickFarm(.1);}
assert.equal(farm.farmAction("crop1"),"Regar");assert.ok(farm.farm.plots[0].growth<1);assert.ok(farm.farmUse("crop1",farm));
for(let i=0;i<15000&&farm.farm.plots[0].stage!=="ready";i++){farm.age+=.1;if(farm.farmAction("crop1")==="Regar")farm.farmUse("crop1",farm);farm.tickFarm(.1);}
assert.equal(farm.farmAction("crop1"),"Cosechar");assert.ok(farm.farmUse("crop1",farm));assert.equal(farm.farm.produce,8);
farm.needs.hunger=.9;assert.ok(farm.farmUse("meal",farm));assert.ok(farm.needs.hunger<.2);assert.equal(farm.farm.meals,4);
assert.ok(farm.farmUse("kitchen",farm));assert.equal(farm.farm.meals,8);
const simFarm=new W.World(()=>.4);for(let i=0;i<60000;i++){simFarm.step(.1,{extended:true,farm:true,autonomous:true,available:["walk","run","rest","observe","interact","dance","jump"],compact:true});simFarm.drain();}
assert.ok(simFarm.farm.harvests>0);assert.ok(simFarm.farm.cooked>0);assert.ok(simFarm.farm.eaten>5);assert.ok(simFarm.residents.every(p=>p.foodEaten>0));assert.ok(simFarm.farm.seeds>=0&&simFarm.farm.meals>=0&&simFarm.farm.produce>=0);
const reFarm=new W.World();assert.ok(reFarm.restore(JSON.parse(JSON.stringify(simFarm.save()))));assert.equal(reFarm.farm.harvests,simFarm.farm.harvests);assert.equal(reFarm.residents[0].foodEaten,simFarm.residents[0].foodEaten);
console.log("Farm lifecycle, food consumption, residents, persistence OK");

const socialWorld=new W.World(()=>.8);socialWorld.communityEnabled=true;socialWorld.farmEnabled=true;socialWorld.residents.forEach(p=>{p.position={x:0,z:0};p.socialNeed=.8;});
assert.ok(socialWorld.beginConversation("luma","teo"));assert.equal(socialWorld.community.dialogue.length,1);socialWorld.age=10;socialWorld.finishConversation();assert.ok(socialWorld.relation("luma","teo").trust>.5);
socialWorld.residents[0].privateFood=1;assert.ok(socialWorld.transferMeal("luma","teo"));assert.equal(socialWorld.residents[0].privateFood,0);assert.equal(socialWorld.residents[1].privateFood,1);
assert.equal(socialWorld.communityContribution("nia","table","taller"),false);
const society=new W.World(()=>.4);for(let i=0;i<36000;i++){society.step(.1,{extended:true,farm:true,community:true,autonomous:true,available:["walk","run","rest","observe","interact","dance","jump"],compact:true});society.drain();}
assert.ok(society.community.projects.some(p=>p.done));assert.ok(society.community.dialogue.length>0);assert.ok(society.residents.every(p=>p.foodEaten>0));
const socialCopy=new W.World();assert.ok(socialCopy.restore(JSON.parse(JSON.stringify(society.save()))));assert.equal(socialCopy.community.dialogue.length,society.community.dialogue.length);assert.equal(socialCopy.community.projects.filter(p=>p.done).length,society.community.projects.filter(p=>p.done).length);
console.log("Community relationships, resource exchange, projects and persistence OK");

const contrib=new W.World(()=>.2);contrib.communityEnabled=true;contrib.farmEnabled=true;
for(const def of W.communityProjects){for(const step of def.steps){const actor=contrib.socialActor(step.actor),loc=W.places.find(p=>p.id===step.site);actor.position={x:loc.x,z:loc.z};assert.ok(contrib.communityContribution(step.actor,def.id,step.site));}}
assert.ok(contrib.community.projects.every(p=>p.done));assert.equal(contrib.community.parts,0);
const debate=new W.World(()=>.1);debate.communityEnabled=true;debate.farmEnabled=true;debate.farm.meals=0;debate.farm.produce=0;debate.residents.forEach(p=>{p.position={x:0,z:0};p.socialNeed=.8;});
assert.ok(debate.beginConversation("luma","teo"));assert.ok(debate.community.conversation.conflict);debate.finishConversation();assert.ok(debate.relation("luma","teo").trust<.5);assert.equal(debate.community.conflicts,1);
console.log("Reserved project resources, distinct contributions and disagreement OK");

const comfort=new W.World(()=>.5);comfort.farmEnabled=true;comfort.needs.hygiene=.9;comfort.needs.laundry=.8;comfort.needs.boredom=.9;
assert.equal(W.intent("lávate las manos").object,"wash");assert.equal(W.intent("lava la ropa").object,"laundry");assert.equal(W.intent("mira la tele").object,"tv");
assert.ok(comfort.farmUse("wash",comfort));assert.ok(comfort.needs.hygiene<.3);
assert.ok(comfort.farmUse("laundry",comfort));assert.ok(comfort.needs.laundry<.1);
assert.ok(comfort.farmUse("tv",comfort));assert.ok(comfort.needs.boredom<.3);
const other=comfort.residents[0];other.hygiene=.9;assert.ok(comfort.farmUse("wash",other));assert.ok(other.hygiene<.3);
const comfortCopy=new W.World();assert.ok(comfortCopy.restore(JSON.parse(JSON.stringify(comfort.save()))));assert.equal(comfortCopy.needs.hygiene,comfort.needs.hygiene);assert.equal(comfortCopy.residents[0].hygiene,other.hygiene);
console.log("Hygiene, laundry, entertainment and state persistence OK");

const clock=new W.World();assert.equal(clock.dayState().clock,"06:00");clock.age=W.DAY_SECONDS/4;assert.equal(clock.dayState().clock,"12:00");assert.ok(clock.dayState().light>.99);clock.age=W.DAY_SECONDS*3/4;assert.equal(clock.dayState().clock,"00:00");assert.equal(clock.dayState().light,0);
const daylight=new W.World(),night=new W.World();daylight.age=W.DAY_SECONDS/4;night.age=W.DAY_SECONDS*3/4;for(const f of [daylight,night]){f.farmEnabled=true;f.farmUse("crop1",f);f.farmUse("crop2",f);f.tickFarm(10);}
assert.ok(daylight.farm.plots[0].growth>night.farm.plots[0].growth);assert.ok(daylight.farm.plots[0].growth>daylight.farm.plots[1].growth);
daylight.farm.plots[0].water=0;const growth=daylight.farm.plots[0].growth;daylight.tickFarm(10);assert.equal(daylight.farm.plots[0].growth,growth);
const reserve=new W.World();reserve.farmEnabled=true;reserve.residents[0].activity="meal";assert.equal(reserve.stationOwner("meal"),"luma");assert.ok(!reserve.canReserve("meal","teo"));assert.ok(!reserve.requestObject("meal"));reserve.residents[0].activity=null;assert.ok(reserve.requestObject("meal"));assert.equal(reserve.stationOwner("meal"),"nia");
const vital=new W.World();vital.farmEnabled=true;vital.needs.hunger=.96;vital.deliberate({available:["walk","interact","rest"]});assert.equal(vital.activeGoal.key,"vital:meal");
console.log("Solar clock, species growth, water dependency, reservations and urgent needs OK");

const traffic=new W.World(()=>.5);traffic.communityEnabled=true;traffic.avoidanceEnabled=true;
traffic.position={x:-1,z:0};traffic.residents[0].position={x:1,z:0};traffic.residents[1].position={x:0,z:5};
for(let i=0;i<100;i++){traffic.age+=.1;traffic.advanceAgent("nia",{x:2,z:0},.08);traffic.advanceAgent("luma",{x:-2,z:0},.08);assert.ok(Math.hypot(traffic.position.x-traffic.residents[0].position.x,traffic.position.z-traffic.residents[0].position.z)>=.639999);}
assert.ok(traffic.position.x>1);assert.ok(traffic.residents[0].position.x< -1);assert.ok(traffic.community.dialogue.length>0);
assert.equal(P.activityClip([{name:"Sitting_floor_Idle"},{name:"Sitting"}],"seat").name,"Sitting");
assert.equal(P.activityClip([{name:"Sitting_floor_Idle"}],"seat"),null);
console.log("Agent separation, passing recognition and chair animation selection OK");

const daily=new W.World(()=>.5);daily.farmEnabled=true;daily.communityEnabled=true;
daily.farm.produce=2;daily.farm.ingredients={zanahorias:1,patatas:1};daily.farm.meals=0;daily.farm.dishes={};
assert.ok(daily.farmUse("kitchen",daily.residents[0]));assert.equal(daily.farm.produce,0);assert.equal(daily.farm.meals,4);assert.ok(daily.farm.lastCooked.includes("zanahorias"));assert.equal(daily.lifeMind("luma").skills.cooking,1);assert.equal(daily.lifeMind("nia").skills.cooking,0);
assert.ok(daily.farmUse("meal",daily));assert.equal(daily.farm.meals,3);assert.equal(daily.lifeMind("nia").lastMeal,daily.farm.lastCooked);
const copyDaily=new W.World();assert.ok(copyDaily.restore(JSON.parse(JSON.stringify(daily.save()))));assert.equal(copyDaily.lifeMind("luma").credits,2);assert.equal(copyDaily.lifeMind("nia").lastMeal,daily.farm.lastCooked);assert.equal(Object.values(copyDaily.farm.dishes).reduce((a,b)=>a+b,0),3);
console.log("Individual memories, skills and recipe stock persistence OK");

const interior=new W.World(()=>.5);interior.communityEnabled=true;interior.farmEnabled=true;interior.lifeMind("luma").credits=4;
assert.equal(interior.decorChoice("luma"),"art");assert.ok(!interior.installDecor("luma","art"));
const home=W.places.find(p=>p.id==="lumaHome");interior.residents[0].position={x:home.x,z:home.z};assert.ok(interior.installDecor("luma","art"));assert.equal(interior.lifeMind("luma").credits,0);assert.ok(!interior.installDecor("luma","art"));assert.equal(interior.lifeMind("luma").decor.length,1);
const reloadInterior=new W.World();assert.ok(reloadInterior.restore(JSON.parse(JSON.stringify(interior.save()))));assert.equal(reloadInterior.lifeMind("luma").decor[0],"art");
console.log("Personal furnishing purchases require credits, proximity and persist OK");

const queued=new W.World(()=>.5);queued.avoidanceEnabled=true;
queued.position={x:0,z:-1.2};queued.residents[0].position={x:0,z:0};queued.residents[1].position={x:3,z:0};
assert.ok(queued.start("walk","test","centro"));
const waitStart={...queued.position};for(let j=0;j<80;j++){queued.step(.1,{avoidance:true,autonomous:false});assert.equal(queued.position.x,waitStart.x);assert.equal(queued.position.z,waitStart.z);}
assert.ok(queued.task.waitSince!=null);assert.equal(queued.speed,0);
queued.residents[0].position={x:3,z:-2};for(let j=0;j<80&&queued.task;j++)queued.step(.1,{avoidance:true,autonomous:false});
assert.ok(Math.hypot(queued.position.x,queued.position.z)<.02);
queued.position={x:0,z:-1.2};queued.residents[0].position={x:0,z:0};assert.ok(queued.start("walk","test","centro"));for(let j=0;j<140;j++)queued.step(.1,{avoidance:true,autonomous:false});
assert.equal(queued.task,null);assert.ok(!queued.siteAvailable("nia","centro"));assert.ok(!queued.start("walk","test","centro"));queued.age+=36;assert.ok(queued.siteAvailable("nia","centro"));
const socialRoute=queued.socialApproach("nia",queued.residents[0].position);assert.ok(socialRoute);const end=socialRoute.at(-1);assert.ok(Math.abs(Math.hypot(end.x,end.z)-1.05)<.001);
for(const [x,z] of W.trees)assert.ok(!W.clear({x,z},{x,z},0));
for(const [x,z] of [[5,13.85],[-7.4,-7.2],[13.7,-1.15],[0,-7.3],[5,14.7],[-1.9,1.35]])assert.ok(!W.clear({x,z},{x,z},0));
console.log("Occupied waypoint: stationary wait, release, timeout, cooldown, social offset and furniture/tree colliders OK");

{
const society=new W.World(()=>.5);society.farmEnabled=true;society.communityEnabled=true;society.society.enabled=true;
const luma=society.lifeMind("luma"),teo=society.lifeMind("teo");luma.credits=12;
const lumaHome=W.places.find(p=>p.id==="lumaHome");society.residents[0].position={x:lumaHome.x,z:lumaHome.z};
assert.ok(society.installDecor("luma","lamp"));assert.equal(luma.credits,7);assert.equal(society.society.treasury,5);assert.equal(society.society.market.lamp,2);
assert.ok(!society.installDecor("luma","lamp"));society.society.market.radio=0;assert.ok(!society.installDecor("luma","radio"));assert.equal(luma.credits,7);
assert.ok(society.know("luma","Receta: sopa de tomate"));assert.equal(teo.knowledge.length,0);assert.equal(society.teach("luma","teo"),"Receta: sopa de tomate");assert.equal(teo.knowledge.length,1);assert.equal(society.teach("luma","teo"),null);assert.equal(society.society.knowledge,1);
assert.equal(society.profession("teo"),"Aprendiz");teo.skills.craft=5;assert.equal(society.profession("teo"),"Fabricación");
assert.equal(society.addressUser("Teo, ¿qué haces?").id,"teo");assert.equal(society.addressUser("Luma ¿qué haces?").id,"luma");assert.equal(society.addressUser("hola").id,"nia");
assert.ok(society.residentReply("luma","cuántos créditos tienes").includes("7 créditos"));assert.equal(luma.relationships.user.turns,1);assert.equal(teo.relationships.user.turns,0);
assert.ok(society.residentReply("luma","come").includes("sugerencia"));assert.equal(society.society.suggestions.luma.status,"pending");
society.residents[1].activity="meal";assert.ok(!society.trySuggestion(society.residents[0]));assert.equal(society.stationState("meal").owner,"teo");society.residents[1].activity=null;
const dining=W.places.find(p=>p.id==="comedor");society.residents[0].position={x:dining.x,z:dining.z};assert.ok(society.trySuggestion(society.residents[0]));assert.equal(society.society.suggestions.luma.status,"active");
society.residents[0].path=[];society.residents[0].actionUntil=0;society.tickHabitat(.1);assert.equal(society.society.suggestions.luma.status,"completed");assert.ok(society.residentReply("luma","ya lo hiciste").includes("completada"));
const copySociety=new W.World();assert.ok(copySociety.restore(JSON.parse(JSON.stringify(society.save()))));assert.equal(copySociety.society.treasury,5);assert.equal(copySociety.society.knowledge,1);assert.equal(copySociety.lifeMind("luma").decor[0],"lamp");assert.equal(copySociety.society.suggestions.luma.status,"completed");assert.equal(copySociety.lifeMind("teo").knowledge.length,1);
const rain=new W.World(()=>.5);rain.society.enabled=true;rain.age=100;rain.farm.plots[0].stage="growing";rain.farm.plots[0].water=0;rain.tickFarm(10);assert.ok(rain.farm.plots[0].water>0);assert.equal(rain.weatherState().type,"Lluvia");rain.age=W.DAY_SECONDS*7;assert.equal(rain.weatherState().season,"Verano");
const tired=new W.World();tired.society.enabled=true;tired.needs.hunger=.95;tired.tickSociety(100,{busy:true});assert.ok(tired.lifeMind("nia").health<1);assert.ok(tired.lifeMind("nia").stress>.15);
console.log("Market conservation, separate knowledge, addressed dialogue, physical suggestions, climate and wellbeing OK");
}

{
const market=new W.World(()=>.5);market.society.enabled=true;market.communityEnabled=true;market.farmEnabled=true;market.society.treasury=10;market.society.market.art=1;market.lifeMind("nia").skills.craft=9;market.lifeMind("nia").credits=10;
assert.equal(market.marketPrice("art"),5);const order=market.openOrder();assert.equal(order.actor,"nia");assert.equal(order.good,"art");assert.equal(market.openOrder(),null);assert.ok(!market.fulfillOrder("nia",order.id));
const workshop=W.places.find(p=>p.id==="taller");market.position={x:workshop.x,z:workshop.z};assert.ok(market.fulfillOrder("nia",order.id));assert.equal(market.society.treasury,8);assert.equal(market.society.materials,7);assert.equal(market.society.market.art,2);assert.equal(market.lifeMind("nia").credits,12);assert.equal(market.marketPrice("art"),4);assert.ok(!market.fulfillOrder("nia",order.id));
assert.ok(market.buyStock("nia","art"));market.lifeMind("luma").credits=9;const total=market.lifeMind("nia").credits+market.lifeMind("luma").credits;assert.ok(!market.tradeGoods("nia","luma","art",3));
market.position={x:0,z:0};market.residents[0].position={x:1,z:0};assert.ok(market.tradeGoods("nia","luma","art",3));assert.equal(market.lifeMind("nia").stock.art,0);assert.equal(market.lifeMind("luma").stock.art,1);assert.equal(market.lifeMind("nia").credits+market.lifeMind("luma").credits,total);assert.equal(market.society.trades,1);assert.ok(!market.tradeGoods("nia","luma","art",3));
const home=W.places.find(p=>p.id==="lumaHome");market.residents[0].position={x:home.x,z:home.z};const cash=market.lifeMind("luma").credits;assert.ok(market.installDecor("luma","art"));assert.equal(market.lifeMind("luma").credits,cash);assert.equal(market.lifeMind("luma").stock.art,0);
const restoreMarket=new W.World();assert.ok(restoreMarket.restore(JSON.parse(JSON.stringify(market.save()))));assert.equal(restoreMarket.society.orders[0].status,"done");assert.equal(restoreMarket.society.trades,1);assert.equal(restoreMarket.society.materials,7);
const blocked=new W.World(()=>.5);blocked.avoidanceEnabled=true;blocked.siteMemory.centro={observations:1,lastSeen:0};blocked.siteMemory.jardin={observations:1,lastSeen:0};blocked.deferSite("nia","centro");assert.ok(!blocked.proposeGoals({available:["walk","observe","rest"]}).some(g=>g.key.startsWith("compare:")&&g.key.includes("centro")));
console.log("Supply orders, wages, peer trade conservation, ownership, restore and blocked comparison OK");
}

{
const supplyWorld=new W.World(()=>.5);supplyWorld.society.enabled=true;supplyWorld.age=120;const q=supplyWorld.proposeSupply();assert.ok(q);const id=q.actor,actor=supplyWorld.socialActor(id),before=supplyWorld.society.materials;assert.ok(!supplyWorld.supplyStep(id));const garden=W.places.find(p=>p.id==="huerto");actor.position={x:garden.x,z:garden.z};assert.ok(supplyWorld.supplyStep(id));assert.equal(supplyWorld.society.rawWood,5);assert.equal(supplyWorld.society.materials,before);assert.equal(q.stage,"deliver");assert.ok(!supplyWorld.supplyStep(id));const restoredSupply=new W.World();assert.ok(restoredSupply.restore(JSON.parse(JSON.stringify(supplyWorld.save()))));assert.equal(restoredSupply.society.supply.stage,"deliver");const loc=W.places.find(p=>p.id==="almacen");restoredSupply.socialActor(id).position={x:loc.x,z:loc.z};assert.ok(restoredSupply.supplyStep(id));assert.equal(restoredSupply.society.materials,before+2);assert.equal(restoredSupply.society.deliveries,1);assert.equal(restoredSupply.lifeMind(id).credits,3);assert.ok(!restoredSupply.supplyStep(id));assert.ok(restoredSupply.residentReply(id,"qué te gustaría hacer hoy?").includes("Me apetece"));const noMagic=new W.World();noMagic.society.enabled=true;noMagic.society.materials=2;noMagic.age=W.DAY_SECONDS*2;noMagic.tickSociety(.1,{busy:true});assert.equal(noMagic.society.materials,2);
console.log("Physical supply route, cargo persistence, no automatic stock creation and contextual intentions OK");
}

{
const housing=new W.World(()=>.5);housing.society.enabled=true;housing.communityEnabled=true;housing.farmEnabled=true;housing.age=500;housing.society.deliveries=8;
for(const p of housing.community.projects){p.done=true;p.stage=W.communityProjects.find(x=>x.id===p.id).steps.length;}
const job=housing.proposeBuilding();assert.ok(job);assert.equal(job.id,"storage");assert.equal(housing.proposeBuilding(),null);const actor=housing.socialActor(job.actor),f=W.facilities.find(x=>x.id===job.id),site=W.places.find(x=>x.id===f.site),work=W.places.find(x=>x.id==="taller"),materials=housing.society.materials;
assert.ok(!housing.buildStep(job.actor));actor.position={x:site.x,z:site.z};assert.ok(housing.buildStep(job.actor));assert.equal(job.stage,1);assert.ok(!housing.buildStep(job.actor));actor.position={x:work.x,z:work.z};assert.ok(housing.buildStep(job.actor));assert.equal(housing.society.materials,materials-f.cost);assert.equal(job.stage,2);
const restoredHouse=new W.World();assert.ok(restoredHouse.restore(JSON.parse(JSON.stringify(housing.save()))));assert.equal(restoredHouse.society.buildings[0].stage,2);assert.equal(restoredHouse.society.buildings[0].spent,f.cost);restoredHouse.socialActor(job.actor).position={x:site.x,z:site.z};assert.ok(restoredHouse.buildStep(job.actor));assert.ok(restoredHouse.facilityBuilt("storage"));assert.equal(restoredHouse.society.materials,materials-f.cost);assert.ok(!restoredHouse.buildStep(job.actor));
const rest=W.facilities.find(x=>x.id==="restGarden");housing.society.buildings.push({id:rest.id,actor:"nia",stage:3,created:0,reason:"descanso",spent:3});housing.position={x:rest.approach[0],z:rest.approach[1]};housing.needs.fatigue=.7;assert.ok(housing.useFacility("nia",rest.id));assert.ok(housing.needs.fatigue<.7);assert.equal(housing.society.facilityUses[rest.id],1);housing.residents[0].activity="facility";housing.residents[0].facilityTarget=rest.id;assert.ok(!housing.useFacility("nia",rest.id));
for(const f of W.facilities){assert.ok(!W.clear({x:f.x,z:f.z},{x:f.x,z:f.z}));assert.ok(W.clear({x:f.approach[0],z:f.approach[1]},{x:f.approach[0],z:f.approach[1]}));}
console.log("Demand-driven construction, proximity, resource costs, restore and facility reservation OK");
}

{
const mind=new W.World(()=>.5);mind.age=120;const old=mind.lifeMind("luma").cognition.traits.curiosity;
mind.rememberLife("luma","learning","Aprendí a cultivar tomates","gardening");mind.tickCognition("luma",7,false);assert.equal(mind.lifeMind("luma").cognition.archive.length,0);
for(let i=0;i<90;i++){mind.age+=.1;mind.tickCognition("luma",.1,true);}
const cog=mind.lifeMind("luma").cognition;assert.equal(cog.archive.length,1);assert.ok(cog.traits.curiosity>old);assert.ok(cog.aspiration);assert.equal(mind.lifeMind("teo").cognition.archive.length,0);assert.ok(!mind.reflectLife("luma"));
for(let i=0;i<81;i++)mind.rememberLife("luma","activity","Rutina "+i);assert.ok(mind.recallLife("luma","tomates").some(e=>e.text.includes("tomates")));
const clone=new W.World();assert.ok(clone.restore(JSON.parse(JSON.stringify(mind.save()))));assert.equal(clone.lifeMind("luma").cognition.archive.length,1);assert.equal(clone.lifeMind("luma").cognition.processed,1);assert.ok(clone.recallLife("luma","tomates").length);
const shelter=W.facilities.find(f=>f.id==="shelter");assert.ok(W.route(W.places.find(p=>p.id==="centro"),W.places.find(p=>p.id===shelter.site)));for(const o of W.shelterModules)assert.ok(!W.clear({x:o.x,z:o.z},{x:o.x,z:o.z}));assert.ok(!mind.useFacility("nia","shelter"));
console.log("Sleep-gated consolidation, independent traits, archive recall, migration and modular shelter navigation OK");
}

{
const reasoning=new W.World(()=>.5);reasoning.society.enabled=true;reasoning.age=120;
assert.equal(reasoning.beliefAt("nia","water"),null);
assert.ok(reasoning.observeBelief("luma","water","ocupado"));assert.equal(reasoning.beliefAt("teo","water"),null);assert.ok(reasoning.exchangeBelief("luma","teo"));assert.equal(reasoning.beliefAt("teo","water").source,"luma");assert.equal(reasoning.beliefAt("teo","water").confidence,.65);assert.ok(reasoning.beliefBias("teo","water")<0);
reasoning.age+=60;assert.ok(reasoning.beliefAt("teo","water").confidence<.65);assert.ok(reasoning.observeBelief("teo","water","disponible"));assert.equal(reasoning.beliefBias("teo","water"),0);
for(let i=0;i<4;i++)reasoning.learnOutcome("luma","hobby:music",false,"Ocupado");assert.ok(reasoning.experienceBias("luma","hobby:music")<0);assert.equal(reasoning.experienceBias("teo","hobby:music"),0);
reasoning.testPrediction("luma","meal",.7,.3);assert.equal(reasoning.predictEffect("luma","meal",.7),.3);assert.equal(reasoning.predictEffect("teo","meal",.7),.7);
reasoning.recordDecision("luma","hobby:study","Aprender",[{key:"hobby:music",score:.2},{key:"hobby:study",score:.8}]);assert.equal(reasoning.lifeMind("luma").cognition.decisions.at(-1).alternatives.length,1);
assert.ok(reasoning.residentReply("luma","cómo decides").includes("hobby:study"));
const again=new W.World();assert.ok(again.restore(JSON.parse(JSON.stringify(reasoning.save()))));assert.equal(again.beliefAt("teo","water").state,"disponible");assert.equal(again.lifeMind("luma").cognition.hypotheses[0].observed,.3);assert.equal(again.lifeMind("luma").cognition.outcomes["hobby:music"].failure,4);
console.log("Independent beliefs, provenance, uncertainty, correction, learned outcomes, predictions and save restore OK");
}
