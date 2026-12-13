import { getCommandInput } from "../lib/messageText.js";

const requestTimeoutMs = 10000;
const maxTextLength = 2000;

export default {
    name: "translate",
    aliases: [],
    description: "Translate text using a configured LibreTranslate-compatible service.",
    usage: "!translate <target-language> <text>",
    category: "Utility",
    async execute({ socket, jid, args, message }) {
        const targetLanguage = args[0]?.toLowerCase();
        const text = getCommandInput(args.slice(1), message);
        const apiUrl = process.env.TRANSLATE_API_URL;
        const apiKey = process.env.TRANSLATE_API_KEY;

        if (!targetLanguage || !/^[a-z]{2,3}(?:-[a-z0-9]+)?$/i.test(targetLanguage)) {
            await socket.sendMessage(jid, {
                text: "Usage: !translate <target-language> <text> (for example: !translate fr hello)."
            });
            return;
        }
        if (!text || text.length > maxTextLength) {
            await socket.sendMessage(jid, {
                text: `Provide text to translate (maximum ${maxTextLength} characters).`
            });
            return;
        }
        if (!apiUrl) {
            await socket.sendMessage(jid, {
                text: "Translation is not configured yet. Set TRANSLATE_API_URL in the bot environment."
            });
            return;
        }

        let endpoint;
        try {
            endpoint = new URL(apiUrl);
        } catch {
            await socket.sendMessage(jid, {
                text: "Translation API configuration is invalid. Check TRANSLATE_API_URL."
            });
            return;
        }
        if (endpoint.protocol !== "https:") {
            await socket.sendMessage(jid, {
                text: "TRANSLATE_API_URL must use HTTPS."
            });
            return;
        }

        const body = {
            q: text,
            source: "auto",
            target: targetLanguage,
            format: "text"
        };
        if (apiKey) body.api_key = apiKey;

        let response;
        try {
            response = await fetch(endpoint, {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify(body),
                redirect: "error",
                signal: AbortSignal.timeout(requestTimeoutMs)
            });
        } catch (error) {
            console.error("Translation provider request failed:", error.name);
            await socket.sendMessage(jid, {
                text: "The translation service is unavailable right now. Please try again later."
            });
            return;
        }

        if (!response.ok) {
            console.error(`Translation provider returned HTTP ${response.status}.`);
            await socket.sendMessage(jid, {
                text: "The translation service could not complete the request."
            });
            return;
        }

        let result;
        try {
            result = await response.json();
        } catch (error) {
            console.error("Translation provider returned invalid JSON:", error.name);
            await socket.sendMessage(jid, {
                text: "The translation service returned an invalid response."
            });
            return;
        }

        if (typeof result.translatedText !== "string" || !result.translatedText.trim()) {
            await socket.sendMessage(jid, {
                text: "The configured translation API returned an unsupported response."
            });
            return;
        }

        await socket.sendMessage(jid, { text: result.translatedText });
    }
};
