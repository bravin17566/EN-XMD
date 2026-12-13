import { normalizeMessageContent } from "@whiskeysockets/baileys";

export function getQuotedText(message) {
    const content = normalizeMessageContent(message?.message) || {};
    const contextInfos = [
        content.extendedTextMessage?.contextInfo,
        content.imageMessage?.contextInfo,
        content.videoMessage?.contextInfo
    ].filter(Boolean);

    for (const contextInfo of contextInfos) {
        if (!contextInfo.quotedMessage) continue;

        const quoted = normalizeMessageContent(contextInfo.quotedMessage) || {};
        const text =
            quoted.conversation ||
            quoted.extendedTextMessage?.text ||
            quoted.imageMessage?.caption ||
            quoted.videoMessage?.caption;
        if (typeof text === "string" && text.trim()) return text.trim();
    }

    return "";
}

export function getCommandInput(args, message) {
    return args.join(" ").trim() || getQuotedText(message);
}
