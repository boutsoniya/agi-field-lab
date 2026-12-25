"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {createOpenAICompatibleAdapter,validateBaseUrl}=require("./openai-compatible-adapter.js");

test("hosted adapter requires HTTPS except for loopback test endpoints",()=>{
 assert.equal(validateBaseUrl("https://api.example.com/v1"),"https://api.example.com/v1");
 assert.equal(validateBaseUrl("http://localhost:9000/v1"),"http://localhost:9000/v1");
 assert.throws(()=>validateBaseUrl("http://api.example.com/v1"),/HTTPS/);
 assert.throws(()=>validateBaseUrl("https://user:pass@example.com"),/credentials/);
});
test("adapter requires an API key and model",()=>{
 assert.throws(()=>createOpenAICompatibleAdapter({model:"test"}),/API key/);
 assert.throws(()=>createOpenAICompatibleAdapter({apiKey:"secret"}),/model name/);
});
test("sends auth in the header and normalizes usage without exposing the key",async()=>{
 let request;
 const adapter=createOpenAICompatibleAdapter({
  apiKey:"test-secret",model:"fixture-model",baseUrl:"https://api.example.com/v1",
  fetchImpl:async(url,init)=>{
   request={url,init,body:JSON.parse(init.body)};
   return {ok:true,async json(){return {model:"fixture-model-v2",choices:[{message:{content:"42"},finish_reason:"stop"}],usage:{prompt_tokens:12,completion_tokens:2,total_tokens:14}};}};
  }
 });
 const result=await adapter.run({task:{prompt:"Answer"},model:{model_version:"fixture-model"},settings:{temperature:0.2}});
 assert.equal(request.url,"https://api.example.com/v1/chat/completions");
 assert.equal(request.init.headers.Authorization,"Bearer test-secret");
 assert.equal(request.body.temperature,0.2);
 assert.equal(result.output,"42");
 assert.equal(result.metadata.total_tokens,14);
 assert.equal(JSON.stringify(result).includes("test-secret"),false);
});
test("surfaces provider failures and malformed responses",async()=>{
 const failed=createOpenAICompatibleAdapter({apiKey:"x",model:"m",fetchImpl:async()=>({ok:false,status:401,async text(){return "unauthorized";}})});
 await assert.rejects(failed.run({task:{prompt:"x"},model:{}}),/unauthorized/);
 const malformed=createOpenAICompatibleAdapter({apiKey:"x",model:"m",fetchImpl:async()=>({ok:true,async json(){return {};}})});
 await assert.rejects(malformed.run({task:{prompt:"x"},model:{}}),/unexpected chat-completion/);
});
