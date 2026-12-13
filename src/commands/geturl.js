import { getCommandInput } from "../lib/messageText.js";

const urlPattern = /\bhttps?:\/\/[^\s<>"']+/gi;

export default {
    name: "geturl",
    aliases: [],
    description: "Extract web links from text or a replied-to message.",
    usage: "!geturl <text>",
    category: "Utility",
    async execute({ socket, jid, args, message }) {
        const input = getCommandInput(args, message);
        if (!input) {
            await socket.sendMessage(jid, {
                text: "Usage: !geturl <text> (or reply to a message containing links)."
            });
            return;
        }

        const matches = input.match(urlPattern) || [];
        const urls = [...new Set(matches.map((match) => match.replace(/[),.!?;:]+$/g, "")))];
        await socket.sendMessage(jid, {
            text: urls.length ? urls.join("\n") : "No http or https links found."
        });
    }
};
