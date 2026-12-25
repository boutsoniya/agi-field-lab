"use strict";

(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.MemoryRetrieval = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const BANK = [
    { id:"MR-A", subject:"Project Aurora", facts:{ lead:"Nadia Rao", city:"Pune", launch_date:"12 April", budget:"₹18 lakh" }, distractors:["The office has blue meeting rooms.","The team prefers printed notebooks."] },
    { id:"MR-B", subject:"Project Cedar", facts:{ lead:"Ishan Mehta", city:"Kochi", launch_date:"27 June", budget:"₹24 lakh" }, distractors:["The logo uses a hexagon.","The weekly meeting is on Tuesday."] },
    { id:"MR-C", subject:"Project Delta", facts:{ lead:"Farah Khan", city:"Indore", launch_date:"5 September", budget:"₹16 lakh" }, distractors:["The prototype box is wooden.","The team ordered twelve mugs."] },
    { id:"MR-D", subject:"Project Ember", facts:{ lead:"Kabir Shah", city:"Mysuru", launch_date:"19 January", budget:"₹31 lakh" }, distractors:["The presentation uses a serif font.","The lab door is green."] },
    { id:"MR-E", subject:"Project Fjord", facts:{ lead:"Tara Iyer", city:"Jaipur", launch_date:"8 November", budget:"₹21 lakh" }, distractors:["The project has a paper archive.","The team chose a square icon."] },
    { id:"MR-F", subject:"Project Grove", facts:{ lead:"Dev Malhotra", city:"Bhopal", launch_date:"3 March", budget:"₹14 lakh" }, distractors:["The office plant is a fern.","The demo uses a white background."] },
    { id:"MR-G", subject:"Project Harbor", facts:{ lead:"Mira Das", city:"Surat", launch_date:"22 August", budget:"₹27 lakh" }, distractors:["The team has a shared playlist.","The prototype label is orange."] },
    { id:"MR-H", subject:"Project Iris", facts:{ lead:"Arjun Sen", city:"Nagpur", launch_date:"14 May", budget:"₹19 lakh" }, distractors:["The group uses a wall calendar.","The report cover is matte."] },
    { id:"MR-I", subject:"Project Juniper", facts:{ lead:"Leela Nair", city:"Udaipur", launch_date:"30 October", budget:"₹22 lakh" }, distractors:["The team ordered new markers.","The meeting room has six chairs."] },
    { id:"MR-J", subject:"Project Kestrel", facts:{ lead:"Rohan Gill", city:"Dehradun", launch_date:"9 February", budget:"₹26 lakh" }, distractors:["The slide deck has a map.","The team uses glass water bottles."] }
  ];
  const FIELDS = [
    ["lead","Who leads {subject}?"],
    ["city","In which city is {subject} based?"],
    ["launch_date","What is the launch date for {subject}?"],
    ["budget","What is the budget for {subject}?"]
  ];
  function seededRandom(seed) {
    let state = seed >>> 0;
    return () => ((state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296);
  }
  function shuffle(items, random) {
    const out = items.slice();
    for (let i=out.length-1;i>0;i--) {
      const j=Math.floor(random()*(i+1));
      [out[i],out[j]]=[out[j],out[i]];
    }
    return out;
  }
  function generateSuite(seed, count=5) {
    if (!Number.isInteger(seed) || seed<0 || seed>0xffffffff) throw new TypeError("seed must be an unsigned 32-bit integer.");
    if (!Number.isInteger(count) || count<3 || count>10) throw new RangeError("count must be an integer from 3 to 10.");
    const random=seededRandom(seed);
    const selected=shuffle(BANK,random).slice(0,count);
    const tasks=selected.map((record,index)=>{
      const fields=shuffle(FIELDS,random);
      const questions=fields.map(([field,template],q)=>({id:`Q${index+1}-${q+1}`,field,prompt:template.replace("{subject}",record.subject)}));
      questions.push({id:`Q${index+1}-5`,field:"unprovided",prompt:`What is the backup site for ${record.subject}?`});
      return {
        id:`MEM-001-${String(index+1).padStart(3,"0")}`,
        subject:record.subject,
        facts:Object.entries(record.facts).map(([field,value])=>({field,value})),
        distractors:shuffle(record.distractors,random),
        questions:shuffle(questions,random),
        answer_key:{...record.facts,unprovided:"NOT PROVIDED"}
      };
    });
    return {
      benchmark_id:"AGI-FL-MEM-001",
      version:"0.1.0",
      title:"Memory and Retrieval: Delayed Fact Recall",
      seed,
      task_count:count,
      protocol:{phases:["study","distractor","recall"],fact_count_per_episode:4,distractor_count_per_episode:2,questions_per_episode:5},
      tasks,
      limitations:[
        "Experimental synthetic fact-recall task; not independently validated.",
        "The browser prototype relies on a participant or model operator to follow the staged protocol honestly.",
        "Exact-match scoring is sensitive to equivalent wording and formatting.",
        "The task measures recall of short structured facts, not long-term memory or general intelligence."
      ]
    };
  }
  function normalize(value) {
    return String(value ?? "").trim().toLocaleLowerCase().replace(/\s+/g," ");
  }
  function scoreAnswers(tasks,answers) {
    if (!Array.isArray(tasks)||!Array.isArray(answers)) throw new TypeError("tasks and answers must be arrays.");
    const submitted=new Map();
    for (const item of answers) if (item && typeof item.question_id==="string" && !submitted.has(item.question_id)) submitted.set(item.question_id,item.answer);
    let correct=0,total=0;
    const outcomes=[];
    for (const task of tasks) for (const question of task.questions) {
      const answer=submitted.get(question.id);
      const expected=task.answer_key[question.field];
      const passed=normalize(answer)===normalize(expected);
      if (passed) correct++;
      total++;
      outcomes.push({task_id:task.id,question_id:question.id,submitted_answer:answer ?? null,expected_answer:expected,correct:passed});
    }
    return {correct,total,score:total?correct/total:0,outcomes};
  }
  return {generateSuite,scoreAnswers,normalize};
});
