"use strict";

(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.BenchmarkManualAdapter = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function createManualAdapter(requestOutput) {
    if (typeof requestOutput !== "function") throw new TypeError("requestOutput must be a function.");
    return {
      id: "manual",
      async run(context) {
        const output = await requestOutput(context);
        return { output, metadata: { interaction: "human-entered", task_id: context.task.id } };
      }
    };
  }
  return { createManualAdapter };
});
