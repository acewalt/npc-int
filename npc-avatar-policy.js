"use strict";
(function(root){
  const normalize=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  const groups={
    idle:["Idle_(1)","Happy_Idle","Happy_Idle_(1)","Sitting","Sitting_floor_Idle"],
    listening:["Idle_(1)","Happy_Idle"],
    talking:["Talking_(1)","Talking_(2)"],
    greeting:["Standing_Greeting","Waving","Waving_twohand"],
    agree:["Agreeing"], disagree:["Shaking_Head_No"],
    happy:["Sitting_Clap","Happy_Idle","Happy_Idle_(1)"],
    sad:["Sad_Idle"], angry:["Angry_Gesture","Yelling"],
    sit:["Sitting","Sitting_floor_Idle","Sitting_Angry","Angry_Gesture_sit","Sitting_Clap"],
    floorSit:["Sitting_floor_Idle"],
    stand:["Sit_To_Stand"], dance:["Dancing","Salsa_Dancing","Breakdance_Footwork_1"],
    walk:["Walking","Walking_(2)","Walking_(3)","Walking_with_style","Catwalk_Walking","Holding_Walk","Orc_Walk","Zombie_Walk","Wheelbarrow_Walk"],
    run:["Fast_Run","Run","Run_Forward","Running","Running_Backward","Injured_Run"],
    sneak:["Crouched_Sneaking_Left","Crouched_Walking","Sneak_Walk"],
    injury:["Injured_Idle"], jump:["Standing_Jump"],
    death:["Dying-fall","Standing_Death_Right_01","Zombie_Death"], defeat:["Defeat"]
  };
  // Automatic conversation never selects floor/sitting, death, movement or dance:
  // these may require a chair, navigation or a gameplay event.
  function choose(clips,state,random=Math.random){
    const preferred=(groups[state]||groups.talking).filter(n=>!/^Sitting/i.test(n));
    for(const key of [preferred,groups.talking,["Idle_(1)","Happy_Idle"]]){
      const matches=clips.filter(c=>key.some(n=>normalize(n)===normalize(c.name)));
      if(matches.length)return matches[Math.min(matches.length-1,Math.floor(random()*matches.length))];
    }
    return null;
  }
  function chooseExact(clips,state){const names=groups[state]||[];return names.map(n=>clips.find(c=>normalize(c.name)===normalize(n))).find(Boolean)||null;}
  function classify(text,mood=""){
    const s=normalize(text), m=normalize(mood);
    if(/^(hola|buenos dias|buenas tardes|buenas noches|hasta luego|adios)\b/.test(s))return "greeting";
    if(/^(no estoy de acuerdo|no creo|discrepo|no es asi)\b/.test(s))return "disagree";
    if(/^(si|de acuerdo|exactamente|correcto|tienes razon)\b/.test(s))return "agree";
    if(/\b(enfadado|enojado|ira|furioso)\b/.test(m))return "angry";
    if(/\b(triste|decaido|tristeza)\b/.test(m))return "sad";
    if(/\b(alegre|feliz|contento)\b/.test(m))return "happy";
    return "talking";
  }
  function category(name){
    const n=normalize(name);
    return Object.keys(groups).filter(k=>groups[k].some(v=>normalize(v)===n)).filter(k=>k!=="listening").join(" / ")||"other";
  }
  const api={normalize,groups,choose,chooseExact,classify,category};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.NpcAvatarPolicy=api;
})(typeof globalThis!=="undefined"?globalThis:this);
