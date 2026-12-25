"use strict";

(function(root,factory){
 const api=factory(root&&root.BenchmarkScoring);
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
 if(root)root.BenchmarkV03=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(scoring){
 if(!scoring||typeof scoring.simulateTask!=="function")throw new Error("Load compositional-v0.1/scoring.js before generator.js.");
 const DIRECTIONS=["N","E","S","W"];
 const MOVES=["move forward once","move forward twice","move forward three times"];
 const TURNS=["turn left","turn right"];
 function seededRandom(seed){let state=seed>>>0;return()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);}
 function shuffle(items,random){const out=items.slice();for(let i=out.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;}
 function hasAdjacentInverseTurns(operations){
  for(let i=0;i<operations.length-1;i++){
   if((operations[i]==="turn left"&&operations[i+1]==="turn right")||(operations[i]==="turn right"&&operations[i+1]==="turn left"))return true;
  }
  return false;
 }
 function generateSuite(seed,count=20){
  if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw new TypeError("seed must be an unsigned 32-bit integer.");
  if(!Number.isInteger(count)||count<10||count>100)throw new RangeError("count must be an integer from 10 to 100 so both sequence groups are represented.");
  const random=seededRandom(seed),tasks=[],signatures=new Set();
  const groupCounts={short_sequence:Math.ceil(count/2),long_sequence:Math.floor(count/2)};
  for(const [group,groupCount] of Object.entries(groupCounts)){
   let attempts=0;
   while(tasks.filter(task=>task.task_group===group).length<groupCount&&attempts<count*500){
    attempts++;
    const length=group==="short_sequence"?4+Math.floor(random()*2):6+Math.floor(random()*3);
    const operations=[];
    for(let i=0;i<length;i++){
     const preferMove=operations.filter(op=>op.startsWith("move")).length<2;
     const preferTurn=operations.filter(op=>op.startsWith("turn")).length<2;
     let op;
     if(preferMove&&preferTurn)op=random()<0.5?MOVES[Math.floor(random()*MOVES.length)]:TURNS[Math.floor(random()*TURNS.length)];
     else if(preferMove)op=MOVES[Math.floor(random()*MOVES.length)];
     else if(preferTurn)op=TURNS[Math.floor(random()*TURNS.length)];
     else op=random()<0.58?MOVES[Math.floor(random()*MOVES.length)]:TURNS[Math.floor(random()*TURNS.length)];
     operations.push(op);
    }
    if(hasAdjacentInverseTurns(operations))continue;
    const start={x:Math.floor(random()*7)-3,y:Math.floor(random()*7)-3,d:DIRECTIONS[Math.floor(random()*DIRECTIONS.length)]};
    const signature=JSON.stringify([start,operations]);
    if(signatures.has(signature))continue;
    signatures.add(signature);
    const task={
     id:"CG-003-"+(group==="short_sequence"?"S":"L")+"-"+String(tasks.filter(item=>item.task_group===group).length+1).padStart(3,"0"),
     task_group:group,
     operation_count:operations.length,
     split:"held_out_composition",
     start,
     operations:operations.join("; ")
    };
    task.expected=scoring.simulateTask(task);
    tasks.push(task);
   }
   if(tasks.filter(task=>task.task_group===group).length!==groupCount)throw new Error("Could not generate enough unique "+group+" tasks.");
  }
  const ordered=shuffle(tasks,random);
  return {
   benchmark_id:"AGI-FL-CG-003",
   version:"0.3.0",
   title:"Compositional Generalisation: Filtered Short and Long Sequences",
   seed,
   task_count:count,
   generation:{
    algorithm:"32-bit linear congruential generator (LCG)",
    sequence_groups:{short_sequence:"4–5 primitive operations",long_sequence:"6–8 primitive operations"},
    grammar:{movement:MOVES,rotation:TURNS},
    constraints:["at least two movement operations","at least two rotation operations","no adjacent inverse left/right turn pair","unique starting-state and operation signatures"],
    answer_generation:"deterministic reference simulator",
    evaluation_split:"held-out operation combinations; primitive meanings are specified, but no example training set is supplied"
   },
   tasks:ordered,
   limitations:[
    "Synthetic movement-and-rotation grammar; not a validated general compositionality benchmark.",
    "The held-out label refers to generated operation combinations, not a separately published training corpus.",
    "Short and long sequence groups differ in operation count; difficulty may also depend on start state and operation content.",
    "No adjacent inverse turns are generated, but longer sequences can still contain redundant or strategically simple substructures.",
    "Performance does not establish general intelligence."
   ]
  };
 }
 return {seededRandom,shuffle,hasAdjacentInverseTurns,generateSuite};
});
