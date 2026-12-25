import * as webllm from "./vendor/web-llm-0.2.89.js";

// Runs the model off the main thread so the UI stays responsive
// while the model is generating.
new webllm.WebWorkerMLCEngineHandler();
