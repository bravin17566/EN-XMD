import { downloadMediaMessage, normalizeMessageContent } from "@whiskeysockets/baileys";
import pino from "pino";
import sharp from "sharp";

export const MAX_MEDIA_INPUT_BYTES = 10 * 1024 * 1024;
export const MAX_STICKER_BYTES = 1024 * 1024;

const mediaLogger = pino({ level: "silent" });

export function getMediaSource(message, allowedTypes) {
    const content = normalizeMessageContent(message?.message) || {};
    const directType = allowedTypes.find((type) => content[type]);
    if (directType) {
        return { message, content: content[directType], type: directType };
    }

    const contextInfo = content.extendedTextMessage?.contextInfo;
    const quotedMessage = contextInfo?.quotedMessage;
    if (!quotedMessage) return null;

    const quotedContent = normalizeMessageContent(quotedMessage) || {};
    const quotedType = allowedTypes.find((type) => quotedContent[type]);
    if (!quotedType) return null;

    return {
        message: {
            key: {
                ...message.key,
                id: contextInfo.stanzaId || message.key.id,
                participant: contextInfo.participant || message.key.participant,
                participantAlt: contextInfo.participantAlt || message.key.participantAlt,
                fromMe: contextInfo.fromMe === true
            },
            message: quotedMessage
        },
        content: quotedContent[quotedType],
        type: quotedType
    };
}

export function getMediaFileSize(content) {
    const value = content?.fileLength;
    if (value && typeof value.toNumber === "function") return value.toNumber();
    return Number(value);
}

export async function downloadMedia(socket, source) {
    return downloadMediaMessage(source.message, "buffer", {}, {
        logger: mediaLogger,
        reuploadRequest: socket.updateMediaMessage
    });
}

export async function convertImageToSticker(input) {
    return sharp(input, { limitInputPixels: 16_000_000 })
        .rotate()
        .resize(512, 512, {
            fit: "contain",
            background: { r: 0, g: 0, b: 0, alpha: 0 }
        })
        .webp({ quality: 80, effort: 5 })
        .toBuffer();
}

export async function convertStickerToPng(input) {
    return sharp(input, { limitInputPixels: 16_000_000 }).png().toBuffer();
}
