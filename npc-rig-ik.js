"use strict";
(function(root){
 // Experimental CCD on detected limb chains. Restore the animated pose before each mixer step.
 function create(T,model){
  const bones=[];model.traverse(b=>{if(b.isBone)bones.push(b);});
  const name=b=>b.name.toLowerCase().replace(/[^a-z0-9]/g,"");
  const find=rx=>bones.find(b=>rx.test(name(b)));
  const chain=(end,mid,start)=>{if(!end||!mid||!start)return null;let p=end.parent,seen=false;while(p&&p!==start){if(p===mid)seen=true;p=p.parent;}return p===start&&seen?{end,joints:[mid,start]}:null;};
  const arms=Object.fromEntries([["left","l"],["right","r"]].map(([side,suffix])=>[side,chain(find(new RegExp("(?:"+side+"hand|hand"+suffix+")$")),find(new RegExp("(?:"+side+"forearm|"+side+"lowerarm|forearm"+suffix+"|lowerarm"+suffix+")$")),find(new RegExp("(?:"+side+"arm|"+side+"upperarm|upperarm"+suffix+")$")))]));
  const feet=[["left","l"],["right","r"]].map(([side,suffix])=>chain(find(new RegExp("(?:"+side+"foot|foot"+suffix+")$")),find(new RegExp("(?:"+side+"leg|"+side+"lowerleg|calf"+suffix+"|shin"+suffix+")$")),find(new RegExp("(?:"+side+"upleg|"+side+"upperleg|thigh"+suffix+")$")))).filter(Boolean);
  const bases=new Map();
  function restore(){for(const [b,q] of bases)b.quaternion.copy(q);bases.clear();model.updateMatrixWorld(true);}
  function solve(c,target,weight){
   if(!c||!target||!Number.isFinite(target.x)||!Number.isFinite(target.y)||!Number.isFinite(target.z))return null;
   weight=Math.max(0,Math.min(.8,weight||0));model.updateMatrixWorld(true);
   const shoulder=c.joints[1].getWorldPosition(new T.Vector3()),elbow=c.joints[0].getWorldPosition(new T.Vector3()),hand=c.end.getWorldPosition(new T.Vector3()),limit=(shoulder.distanceTo(elbow)+elbow.distanceTo(hand))*.95,offset=target.clone().sub(shoulder);if(offset.length()>limit)target=shoulder.clone().add(offset.setLength(limit));
   for(const b of c.joints)if(!bases.has(b))bases.set(b,b.quaternion.clone());
   for(let k=0;k<3;k++)for(const b of c.joints){
    model.updateMatrixWorld(true);const origin=b.getWorldPosition(new T.Vector3()),end=c.end.getWorldPosition(new T.Vector3()),a=end.sub(origin),v=target.clone().sub(origin);
    if(a.lengthSq()<1e-8||v.lengthSq()<1e-8)continue;
    const q=new T.Quaternion().setFromUnitVectors(a.normalize(),v.normalize()),parent=b.parent.getWorldQuaternion(new T.Quaternion()),local=parent.clone().invert().multiply(q).multiply(parent);
    const step=new T.Quaternion().slerp(local,weight*.45);b.quaternion.premultiply(step).normalize();
   }
   model.updateMatrixWorld(true);return c.end.getWorldPosition(new T.Vector3());
  }
  return {restore,reach:(target,w,side="right")=>solve(arms[side],target,w),hand(side="right"){return arms[side]?.end.getWorldPosition(new T.Vector3())||null;},ground(){for(const c of feet){const p=c.end.getWorldPosition(new T.Vector3());if(p.y<-.015&&p.y>-.2){p.y=.035;solve(c,p,.4);}}},capabilities:{hand:!!arms.right,hands:Number(!!arms.right)+Number(!!arms.left),feet:feet.length}};
 }
 const api={create};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.NpcIntRigIK=api;
})(typeof globalThis!=="undefined"?globalThis:this);
