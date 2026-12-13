import { getCommandInput } from "../lib/messageText.js";

export default {
    name: "reverse",
    aliases: [],
    description: "Reverse text or the message you replied to.",
    usage: "!reverse <text>",
    category: "Utility",
    async execute({ socket, jid, args, message }) {
        const input = getCommandInput(args, message);
        if (!input) {
            await socket.sendMessage(jid, {
                text: "Usage: !reverse <text> (or reply to a text message)."
            });
            return;
        }

        const segments = typeof Intl.Segmenter === "function"
            ? [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(input)]
                .map((segment) => segment.segment)
            : Array.from(input);
        await socket.sendMessage(jid, { text: segments.reverse().join("") });
    }
};
