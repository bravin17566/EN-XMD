import { executeAdminModerationCommand } from "../lib/moderation.js";

const maxWordsPerGroup = 50;
const maxWordLength = 40;

export default {
    name: "antibadword",
    aliases: [],
    description: "Configure the group's blocked-word filter.",
    usage: "!antibadword <on|off|add|remove|list> [word]",
    category: "Moderation",
    async execute(context) {
        if (!await executeAdminModerationCommand(context)) return;

        const [action, ...wordParts] = context.args;
        const current = await context.moderationStore.getGroup(context.jid);
        const words = Array.isArray(current.antibadword) ? current.antibadword : [];

        if (action === "on" || action === "off") {
            await context.moderationStore.updateGroup(context.jid, {
                antibadwordEnabled: action === "on"
            });
            await context.socket.sendMessage(context.jid, {
                text: `Blocked-word filter ${action === "on" ? "enabled" : "disabled"}.`
            });
            return;
        }

        if (action === "list") {
            await context.socket.sendMessage(context.jid, {
                text: words.length
                    ? `Blocked words: ${words.join(", ")}`
                    : "No blocked words are configured."
            });
            return;
        }

        const word = wordParts.join(" ").trim().toLocaleLowerCase();
        if (!["add", "remove"].includes(action) || !word || word.length > maxWordLength) {
            await context.socket.sendMessage(context.jid, {
                text: `Usage: !antibadword <on|off|add|remove|list> [word]. Words must be 1-${maxWordLength} characters.`
            });
            return;
        }

        if (action === "add") {
            if (words.includes(word)) {
                await context.socket.sendMessage(context.jid, { text: "That word is already blocked." });
                return;
            }
            if (words.length >= maxWordsPerGroup) {
                await context.socket.sendMessage(context.jid, {
                    text: `The blocked-word list is limited to ${maxWordsPerGroup} entries.`
                });
                return;
            }

            await context.moderationStore.updateGroup(context.jid, {
                antibadword: [...words, word]
            });
            await context.socket.sendMessage(context.jid, { text: "Blocked word added." });
            return;
        }

        if (!words.includes(word)) {
            await context.socket.sendMessage(context.jid, { text: "That word is not in the blocked list." });
            return;
        }

        await context.moderationStore.updateGroup(context.jid, {
            antibadword: words.filter((item) => item !== word)
        });
        await context.socket.sendMessage(context.jid, { text: "Blocked word removed." });
    }
};
