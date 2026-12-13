import "dotenv/config";
import { connectToWhatsApp } from "./connection.js";
import { shutdownBot } from "./lib/runtime.js";

console.log("================================");
console.log("          EN. XMD BOT");
console.log("================================");
console.log("Developer: Enock");
console.log("Status: Starting WhatsApp connection...");

let shutdownInProgress = false;
async function handleShutdown(signal) {
    if (shutdownInProgress) return;
    shutdownInProgress = true;
    console.log(`Received ${signal}; shutting down WhatsApp connection...`);

    try {
        await shutdownBot();
    } catch (error) {
        console.error("Graceful shutdown failed:", error);
        process.exitCode = 1;
    }
}

process.once("SIGINT", () => void handleShutdown("SIGINT"));
process.once("SIGTERM", () => void handleShutdown("SIGTERM"));

connectToWhatsApp().catch((error) => {
    console.error("Failed to initialize WhatsApp connection:", error);
    process.exitCode = 1;
});