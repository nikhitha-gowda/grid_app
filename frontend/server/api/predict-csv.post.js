import { defineHandler } from "nitro";
import { proxyToBackend } from "../backend-proxy.js";

export default defineHandler((event) => proxyToBackend(event, "predict-csv"));
