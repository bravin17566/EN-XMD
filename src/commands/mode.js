import { requireOwner } from "../lib/owner.js";

export default {
    name: "mode",
    aliases: [],
    description: "Set command access to public or owner-only.",
    usage: "!mode <public|private>",
    category: "Owner",
    async execute(context) {
        if (!await requireOwner(context)) return;

        const mode = context.args[0]?.toLowerCase();
        if (mode !== "public" && mode !== "private") {
            await context.socket.sendMessage(context.jid, {
                text: "Usage: !mode <public|private>"
            });
            return;
        }

        await context.moderationStore.setBotSetting("mode", mode);
        await context.socket.sendMessage(context.jid, {
            text: `Bot command access set to ${mode}.`
        });
    }
};
