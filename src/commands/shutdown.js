import { requireOwner } from "../lib/owner.js";
import { shutdownBot } from "../lib/runtime.js";

export default {
    name: "shutdown",
    aliases: [],
    description: "Stop the bot process.",
    usage: "!shutdown",
    category: "Owner",
    async execute(context) {
        if (!await requireOwner(context)) return;

        await context.socket.sendMessage(context.jid, {
            text: "Shutting down EN. XMD."
        });
        await shutdownBot();
        setTimeout(() => process.exit(0), 250);
    }
};
