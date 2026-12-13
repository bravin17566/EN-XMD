import { requireOwner } from "../lib/owner.js";

const maxRecipients = 20;

export default {
    name: "broadcast",
    aliases: [],
    description: "Send an explicitly confirmed message to participating groups.",
    usage: "!broadcast CONFIRM <message>",
    category: "Owner",
    async execute(context) {
        if (!await requireOwner(context)) return;

        if (context.args[0] !== "CONFIRM") {
            await context.socket.sendMessage(context.jid, {
                text: `This sends a message to up to ${maxRecipients} participating groups. Confirm by using: ${context.prefix}broadcast CONFIRM <message>`
            });
            return;
        }

        const text = context.args.slice(1).join(" ").trim();
        if (!text || text.length > 2000) {
            await context.socket.sendMessage(context.jid, {
                text: "Provide a broadcast message between 1 and 2000 characters."
            });
            return;
        }

        const groups = await context.socket.groupFetchAllParticipating();
        const recipients = Object.keys(groups).slice(0, maxRecipients);
        if (!recipients.length) {
            await context.socket.sendMessage(context.jid, {
                text: "There are no participating groups to receive the broadcast."
            });
            return;
        }

        let failed = 0;
        for (const recipient of recipients) {
            try {
                await context.socket.sendMessage(recipient, {
                    text: `〔 EN. XMD BROADCAST 〕\n${text}`
                });
            } catch (error) {
                failed += 1;
                console.error("Broadcast delivery failed:", error.name);
            }
        }

        await context.socket.sendMessage(context.jid, {
            text: `Broadcast attempted for ${recipients.length} groups; ${failed} delivery${failed === 1 ? "" : "ies"} failed.`
        });
    }
};
