import {
    convertStickerToPng,
    downloadMedia,
    getMediaFileSize,
    getMediaSource,
    MAX_MEDIA_INPUT_BYTES
} from "../lib/media.js";

export default {
    name: "toimage",
    aliases: [],
    description: "Convert a WhatsApp sticker to a PNG image.",
    usage: "!toimage (reply to a sticker)",
    category: "Utility",
    async execute({ socket, jid, message }) {
        const source = getMediaSource(message, ["stickerMessage"]);
        if (!source) {
            await socket.sendMessage(jid, {
                text: "Reply to a sticker with !toimage to convert it to PNG."
            });
            return;
        }

        const inputSize = getMediaFileSize(source.content);
        if (!Number.isFinite(inputSize) || inputSize <= 0 || inputSize > MAX_MEDIA_INPUT_BYTES) {
            await socket.sendMessage(jid, {
                text: "The sticker must have a known size no larger than 10 MB."
            });
            return;
        }

        let input;
        try {
            input = await downloadMedia(socket, source);
        } catch (error) {
            console.error("Sticker download failed for image conversion:", error.name);
            await socket.sendMessage(jid, {
                text: "The sticker could not be downloaded. Try again with a supported sticker."
            });
            return;
        }

        if (input.length > MAX_MEDIA_INPUT_BYTES) {
            await socket.sendMessage(jid, {
                text: "The downloaded sticker exceeds the 10 MB limit."
            });
            return;
        }

        let image;
        try {
            image = await convertStickerToPng(input);
        } catch (error) {
            console.error("Sticker-to-image conversion failed:", error.name);
            await socket.sendMessage(jid, {
                text: "The sticker could not be converted to an image."
            });
            return;
        }
        if (image.length > MAX_MEDIA_INPUT_BYTES) {
            await socket.sendMessage(jid, {
                text: "The converted image exceeds the 10 MB limit."
            });
            return;
        }

        await socket.sendMessage(jid, {
            image,
            caption: "Converted from sticker."
        });
    }
};
