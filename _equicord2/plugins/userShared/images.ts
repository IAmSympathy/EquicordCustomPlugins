import { openModal } from "@utils/modal";

export const HTTPS_HINT = "Phoenix only draws https:// images. Discord attachment links expire, so use a permanent host.";

export function normalizeImageUrl(value: string | undefined): string | undefined {
    try {
        const url = new URL((value ?? "").trim());
        return url.protocol === "https:" ? url.href : undefined;
    } catch {
        return undefined;
    }
}

export const isOptionalImageUrl = (value: string) => !value.trim() || Boolean(normalizeImageUrl(value)) || "Enter an https:// URL.";

const cssUrl = (url: string) => `url("${url.replace(/["\\\n\r]/g, encodeURIComponent)}")`;

export interface Picture {
    url: string;
    size?: "cover" | "contain";
    /** Drawn over the picture, any CSS color. */
    tint?: string;
}

export function pictureCss({ url, size = "cover", tint }: Picture): string {
    const layers = tint ? `linear-gradient(${tint}, ${tint}), ${cssUrl(url)}` : cssUrl(url);
    return `background-image: ${layers}; background-size: ${size};`;
}

interface ImageModalOptions {
    title: string;
    current?: string;
    onSave(url: string): void;
    onRemove(): void;
}

export function openImageModal({ title, current, onSave, onRemove }: ImageModalOptions) {
    let draft = current ?? "";
    const body = (): Equicord.UiNode => {
        const preview = normalizeImageUrl(draft);
        return {
            type: "stack",
            gap: 10,
            children: [
                { type: "input", id: "image-url", value: draft, placeholder: "https://example.com/image.jpg", action: "url" },
                preview
                    ? { type: "image", src: preview, height: 160, radius: 8 }
                    : { type: "notice", color: draft ? "danger" : "info", text: HTTPS_HINT },
            ],
        };
    };
    const modal = openModal({
        title,
        size: "sm",
        body: body(),
        footer: [
            ...current ? [{ label: "Remove", variant: "danger_secondary" as const, action: "remove" }] : [],
            { label: "Apply", variant: "primary", action: "save" },
        ],
        onAction(action, value) {
            if (action === "url") {
                draft = value ?? "";
                modal.update({ body: body() });
            } else if (action === "remove") {
                onRemove();
                modal.close();
            } else if (action === "save") {
                const url = normalizeImageUrl(draft);
                if (!url) return;
                onSave(url);
                modal.close();
            }
        },
    });
}
