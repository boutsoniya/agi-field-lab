"use strict";

(function(root,factory){
 const api=factory();
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
 if(root)root.BenchmarkOpenAICompatibleAdapter=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 function validateBaseUrl(value){
  let parsed;
  try{parsed=new URL(value||"https://api.openai.com/v1");}
  catch(_){throw new TypeError("baseUrl must be a valid URL.");}
  const local=new Set(["localhost","127.0.0.1","::1","[::1]"]);
  if(parsed.protocol!=="https:"&&!(parsed.protocol==="http:"&&local.has(parsed.hostname))){
   throw new TypeError("Remote OpenAI-compatible endpoints must use HTTPS.");
  }
  if(parsed.username||parsed.password||parsed.search||parsed.hash)throw new TypeError("baseUrl must not contain credentials, query parameters or fragments.");
  return parsed.toString().replace(/\/$/,"");
 }
 function createOpenAICompatibleAdapter(options={}){
  const baseUrl=validateBaseUrl(options.baseUrl||"https://api.openai.com/v1");
  const apiKey=typeof options.apiKey==="string"?options.apiKey.trim():"";
  const model=typeof options.model==="string"?options.model.trim():"";
  if(!apiKey)throw new TypeError("An API key is required for the optional hosted adapter; provide it through an environment variable.");
  if(!model)throw new TypeError("A model name is required.");
  const fetchImpl=options.fetchImpl||(typeof fetch==="function"?fetch.bind(globalThis):null);
  if(typeof fetchImpl!=="function")throw new TypeError("A Fetch-compatible implementation is required.");
  const buildPrompt=options.buildPrompt||((task)=>typeof task.prompt==="string"?task.prompt:JSON.stringify(task));
  return {
   id:"openai-compatible",
   async run(context){
    if(!context||!context.task)throw new TypeError("task context is required.");
    const temperature=context.settings&&context.settings.temperature;
    const body={
     model:context.model&&context.model.model_version?context.model.model_version:model,
     messages:[
      ...(options.systemPrompt?[{role:"system",content:options.systemPrompt}]:[]),
      {role:"user",content:buildPrompt(context.task)}
     ],
     ...(Number.isFinite(temperature)?{temperature}:{})
    };
    const response=await fetchImpl(baseUrl+"/chat/completions",{
     method:"POST",
     headers:{"Content-Type":"application/json","Authorization":"Bearer "+apiKey},
     body:JSON.stringify(body),
     signal:context.signal
    });
    if(!response||!response.ok){
     const detail=response&&typeof response.text==="function"?await response.text():"No response details.";
     throw new Error("OpenAI-compatible request failed"+(response?" ("+response.status+")":"")+": "+detail);
    }
    const payload=await response.json();
    const output=payload&&payload.choices&&payload.choices[0]&&payload.choices[0].message&&payload.choices[0].message.content;
    if(typeof output!=="string")throw new TypeError("Hosted provider returned an unexpected chat-completion response.");
    const usage=payload.usage||{};
    return {
     output,
     metadata:{
      provider:"openai-compatible",
      model:payload.model||body.model,
      prompt_tokens:Number.isFinite(usage.prompt_tokens)?usage.prompt_tokens:null,
      output_tokens:Number.isFinite(usage.completion_tokens)?usage.completion_tokens:null,
      total_tokens:Number.isFinite(usage.total_tokens)?usage.total_tokens:null,
      finish_reason:payload.choices[0].finish_reason||null
     }
    };
   }
  };
 }
 return {createOpenAICompatibleAdapter,validateBaseUrl};
});
