import {
    convertImageToSticker,
    downloadMedia,
    getMediaFileSize,
    getMediaSource,
    MAX_MEDIA_INPUT_BYTES,
    MAX_STICKER_BYTES
} from "../lib/media.js";

export default {
    name: "sticker",
    aliases: ["s"],
    description: "Convert an image to a WhatsApp sticker.",
    usage: "!sticker (send with an image or reply to an image)",
    category: "Utility",
    async execute({ socket, jid, message }) {
        const source = getMediaSource(message, ["imageMessage"]);
        if (!source) {
            await socket.sendMessage(jid, {
                text: "Send an image with !sticker in its caption, or reply to an image with !sticker."
            });
            return;
        }

        const inputSize = getMediaFileSize(source.content);
        if (!Number.isFinite(inputSize) || inputSize <= 0 || inputSize > MAX_MEDIA_INPUT_BYTES) {
            await socket.sendMessage(jid, {
                text: "The image must have a known size no larger than 10 MB."
            });
            return;
        }

        let input;
        try {
            input = await downloadMedia(socket, source);
        } catch (error) {
            console.error("Image download failed for sticker conversion:", error.name);
            await socket.sendMessage(jid, {
                text: "The image could not be downloaded. Try a supported image under 10 MB."
            });
            return;
        }

        if (input.length > MAX_MEDIA_INPUT_BYTES) {
            await socket.sendMessage(jid, {
                text: "The downloaded image exceeds the 10 MB limit."
            });
            return;
        }

        let sticker;
        try {
            sticker = await convertImageToSticker(input);
        } catch (error) {
            console.error("Sticker conversion failed:", error.name);
            await socket.sendMessage(jid, {
                text: "The image could not be converted to a sticker."
            });
            return;
        }
        if (sticker.length > MAX_STICKER_BYTES) {
            await socket.sendMessage(jid, {
                text: "The converted sticker exceeds WhatsApp's 1 MB limit."
            });
            return;
        }

        await socket.sendMessage(jid, { sticker });
    }
};
