"use strict";

(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.BenchmarkAdapterContract = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function validateAdapter(adapter) {
    const errors = [];
    if (!adapter || typeof adapter !== "object") return ["adapter must be an object."];
    if (typeof adapter.id !== "string" || !adapter.id.trim()) errors.push("adapter.id is required.");
    if (typeof adapter.run !== "function") errors.push("adapter.run must be a function.");
    return errors;
  }

  function normalizeResult(result) {
    if (!result || typeof result !== "object" || !Object.prototype.hasOwnProperty.call(result, "output")) {
      throw new TypeError("Adapter result must be an object containing output.");
    }
    const metadata = result.metadata === undefined ? {} : result.metadata;
    if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
      throw new TypeError("Adapter result metadata must be an object.");
    }
    return { output: result.output, metadata: { ...metadata } };
  }

  return { validateAdapter, normalizeResult };
});
