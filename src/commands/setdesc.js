import { requireGroupAdmin } from "../lib/groupCommands.js";

export default {
    name: "setdesc",
    aliases: [],
    description: "Change the group description.",
    usage: "!setdesc <new description>",
    category: "Group",
    async execute(context) {
        const metadata = await requireGroupAdmin(context);
        if (!metadata) return;

        const description = context.args.join(" ").trim();
        if (!description || Array.from(description).length > 500) {
            await context.socket.sendMessage(context.jid, {
                text: "Provide a group description between 1 and 500 characters."
            });
            return;
        }

        await context.socket.groupUpdateDescription(context.jid, description);
        await context.socket.sendMessage(context.jid, {
            text: "Group description updated."
        });
    }
};
