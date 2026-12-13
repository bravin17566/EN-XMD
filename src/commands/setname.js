import { requireGroupAdmin } from "../lib/groupCommands.js";

export default {
    name: "setname",
    aliases: [],
    description: "Change the group name.",
    usage: "!setname <new group name>",
    category: "Group",
    async execute(context) {
        const metadata = await requireGroupAdmin(context);
        if (!metadata) return;

        const subject = context.args.join(" ").trim();
        if (!subject || Array.from(subject).length > 100) {
            await context.socket.sendMessage(context.jid, {
                text: "Provide a group name between 1 and 100 characters."
            });
            return;
        }

        await context.socket.groupUpdateSubject(context.jid, subject);
        await context.socket.sendMessage(context.jid, {
            text: "Group name updated."
        });
    }
};
