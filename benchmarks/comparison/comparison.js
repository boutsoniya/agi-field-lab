"use strict";
(function(root,factory){
 const schema=typeof module!=="undefined"&&module.exports?require("../core/report-schema.js"):root.BenchmarkReportSchema;
 const api=factory(schema);
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
 if(root)root.BenchmarkComparison=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(schema){
 function validateReport(report){return schema.normalizeReport(report).errors;}
 function stableValue(value){if(Array.isArray(value))return value.map(stableValue);if(value&&typeof value==="object")return Object.keys(value).sort().reduce((out,key)=>(out[key]=stableValue(value[key]),out),{});return value;}
 function protocolKey(p){return JSON.stringify(stableValue(p||{}));}
 function summarizeReports(reports){
  if(!Array.isArray(reports))throw new TypeError("reports must be an array.");
  const invalid=[],valid=[];
  reports.forEach((raw,index)=>{const n=schema.normalizeReport(raw);if(n.errors.length)invalid.push({index,errors:n.errors});else valid.push(n);});
  const groups=new Map();
  for(const normalized of valid){
   const reportMetrics=normalized.metrics&&normalized.metrics.length?normalized.metrics:[normalized.metric];
   for(const metric of reportMetrics){
    const r={...normalized,metric};
    const m=r.model||{};
    const key=JSON.stringify([r.benchmark_id,r.benchmark_version,m.provider??"Unspecified provider",m.model_version??m.name??"Unspecified model",metric.id,metric.direction,metric.unit]);
    if(!groups.has(key))groups.set(key,{benchmark_id:r.benchmark_id,benchmark_version:r.benchmark_version,provider:m.provider??"Unspecified provider",model_version:m.model_version??m.name??"Unspecified model",metric,runs:[],protocols:new Set()});
    const g=groups.get(key);g.runs.push(r);g.protocols.add(protocolKey(r.protocol||{}));
   }
  }
  const summaries=[...groups.values()].map(g=>{
   const values=g.runs.map(r=>r.metric.value),mean=values.reduce((a,b)=>a+b,0)/values.length;
   const variance=values.reduce((a,v)=>a+(v-mean)**2,0)/values.length;
   const hasTaskAccuracy=g.runs.every(r=>r.outcomes.every(o=>typeof o.correct==="boolean"));
   const ids=hasTaskAccuracy?[...new Set(g.runs.flatMap(r=>r.outcomes.map(o=>o.task_id)))].sort():[];
   const task_accuracy=ids.map(id=>{const obs=g.runs.flatMap(r=>r.outcomes.filter(o=>o.task_id===id));const correct=obs.filter(o=>o.correct).length;return{task_id:id,correct,total:obs.length,accuracy:correct/obs.length*100};});
   const s={benchmark_id:g.benchmark_id,benchmark_version:g.benchmark_version,provider:g.provider,model_version:g.model_version,metric_id:g.metric.id,metric_label:g.metric.label,metric_direction:g.metric.direction,metric_unit:g.metric.unit,run_count:values.length,mean_value:Number(mean.toFixed(4)),standard_deviation_value:Number(Math.sqrt(variance).toFixed(4)),min_value:Math.min(...values),max_value:Math.max(...values),protocol_variant_count:g.protocols.size,protocol_comparable:g.protocols.size===1,task_accuracy,has_task_accuracy:hasTaskAccuracy,runs:g.runs.map(r=>({evaluated_at:r.evaluated_at,value:r.metric.value,protocol:r.protocol}))};
   if(g.metric.id==="accuracy"&&g.metric.unit==="%"){s.mean_percentage=s.mean_value;s.standard_deviation=s.standard_deviation_value;s.min_percentage=s.min_value;s.max_percentage=s.max_value;}
   return s;
  }).sort((a,b)=>a.benchmark_id.localeCompare(b.benchmark_id)||a.metric_id.localeCompare(b.metric_id)||a.provider.localeCompare(b.provider)||a.model_version.localeCompare(b.model_version));
  return{accepted_reports:valid.length,rejected_reports:invalid.length,invalid,summaries};
 }
 function toCSV(summary){
  const rows=[["benchmark_id","benchmark_version","provider","model_version","metric_id","metric_label","direction","unit","run_count","mean_value","standard_deviation","min_value","max_value","protocol_comparable"]];
  for(const s of summary.summaries)rows.push([s.benchmark_id,s.benchmark_version,s.provider,s.model_version,s.metric_id,s.metric_label,s.metric_direction,s.metric_unit,s.run_count,s.mean_value,s.standard_deviation_value,s.min_value,s.max_value,s.protocol_comparable]);
  return rows.map(row=>row.map(v=>{const t=String(v??"");return/[",\n]/.test(t)?'"'+t.replace(/"/g,'""')+'"':t;}).join(",")).join("\n");
 }
 return{validateReport,summarizeReports,toCSV};
});
