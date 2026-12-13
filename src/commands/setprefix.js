import { isValidPrefix } from "../lib/config.js";
import { requireOwner } from "../lib/owner.js";

export default {
    name: "setprefix",
    aliases: [],
    description: "Change the bot command prefix.",
    usage: "!setprefix <prefix>",
    category: "Owner",
    async execute(context) {
        if (!await requireOwner(context)) return;

        const prefix = context.args[0];
        if (context.args.length !== 1 || !isValidPrefix(prefix)) {
            await context.socket.sendMessage(context.jid, {
                text: "Use one to three supported punctuation characters as the prefix."
            });
            return;
        }

        await context.moderationStore.setBotSetting("prefix", prefix);
        await context.socket.sendMessage(context.jid, {
            text: `Command prefix changed to ${prefix}`
        });
    }
};
