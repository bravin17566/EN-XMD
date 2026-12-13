import { executeAdminModerationCommand } from "../lib/moderation.js";

export default {
    name: "antilink",
    aliases: [],
    description: "Enable or disable removal of links posted by non-admin group members.",
    usage: "!antilink <on|off>",
    category: "Moderation",
    async execute(context) {
        if (!await executeAdminModerationCommand(context)) return;

        const action = context.args[0]?.toLowerCase();
        if (action !== "on" && action !== "off") {
            await context.socket.sendMessage(context.jid, {
                text: "Usage: !antilink <on|off>"
            });
            return;
        }

        await context.moderationStore.updateGroup(context.jid, {
            antilink: action === "on"
        });
        await context.socket.sendMessage(context.jid, {
            text: `Link filter ${action === "on" ? "enabled" : "disabled"}.`
        });
    }
};
