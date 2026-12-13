import { requireOwner } from "../lib/owner.js";
import { shutdownBot } from "../lib/runtime.js";

export default {
    name: "restart",
    aliases: [],
    description: "Exit the bot process so the process manager can restart it.",
    usage: "!restart",
    category: "Owner",
    async execute(context) {
        if (!await requireOwner(context)) return;

        await context.socket.sendMessage(context.jid, {
            text: "Restarting EN. XMD."
        });
        await shutdownBot();
        setTimeout(() => process.exit(0), 250);
    }
};
