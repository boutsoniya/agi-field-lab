"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {scoreForecasts}=require("./scoring.js");
test("Bayes-optimal forecasts have zero distance from posterior predictive reference",()=>{
 const r=scoreForecasts([{probability:2/3,reference_probability:2/3,outcome:1},{probability:.25,reference_probability:.25,outcome:0}]);
 assert.equal(r.posterior_predictive_mae,0);assert.equal(r.posterior_predictive_rmse,0);
});
test("Brier and log loss score sampled outcomes while reference distance is separate",()=>{
 const r=scoreForecasts([{probability:2/3,reference_probability:2/3,outcome:0}]);
 assert.ok(r.brier_score>0);assert.ok(r.log_loss>0);assert.equal(r.posterior_predictive_mae,0);
});
test("deviation metrics are correct",()=>{
 const r=scoreForecasts([{probability:.9,reference_probability:.6,outcome:1},{probability:.1,reference_probability:.3,outcome:0}]);
 assert.ok(Math.abs(r.posterior_predictive_mae-.2)<1e-12);
 assert.ok(Math.abs(r.posterior_predictive_rmse-Math.sqrt(.05))<1e-12);
});
test("invalid rows and bin counts are rejected",()=>{
 assert.throws(()=>scoreForecasts([]),/non-empty/);
 assert.throws(()=>scoreForecasts([{probability:1.1,reference_probability:.5,outcome:1}]),/invalid/);
 assert.throws(()=>scoreForecasts([{probability:.5,reference_probability:.5,outcome:0}],1),/binCount/);
});
