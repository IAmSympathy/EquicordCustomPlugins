/** Everything specific to The Not So Serious Lands. The plugins themselves know nothing about the server. */

export const TNSSL_GUILD_ID = "827364829567647774";

/** Public folder with the images. Every link to a TNSSL image starts here. */
const IMAGES_URL = "https://raw.githubusercontent.com/IAmSympathy/EquicordCustomPlugins/main/botRoleColor/assets";

export const TNSSL_BANNER = `${IMAGES_URL}/banner.png`;
export const TNSSL_EMBED_BACKGROUND = `${IMAGES_URL}/BGs/Channels/Netricsa.png`;

export interface RoleGradient {
    name: string;
    primary: string;
    secondary: string;
}

export const TNSSL_ROLE_GRADIENTS: Record<string, RoleGradient> = {
    "1480033588576649457": { name: "Witchbride", primary: "#571078", secondary: "#6c248d" },
    "829521404214640671": { name: "Ugh-Zan", primary: "#de5313", secondary: "#aa3701" },
    "883205136300802060": { name: "Simp", primary: "#ff5dd6", secondary: "#ff9cbf" },
    "1122751212299767929": { name: "Tah-Um", primary: "#c51d22", secondary: "#9c151a" },
    "1351232387111194725": { name: "Happy Birthday", primary: "#ff0095", secondary: "#b40069" },
    "1462959644195684528": { name: "Netricsa", primary: "#2494db", secondary: "#247d90" },
    "1469592407149514814": { name: "Golden", primary: "#bf9b30", secondary: "#f7d774" },
    "1469593432233087008": { name: "Silver", primary: "#c0c0c0", secondary: "#f2f2f2" },
    "1469593737741992049": { name: "Bronze", primary: "#a05822", secondary: "#d08a4a" },
    "1469594382834602097": { name: "Celestial", primary: "#a855f7", secondary: "#7c3aed" },
    "1473430517864075478": { name: "Klodovik", primary: "#56fd0d", secondary: "#f1ee27" },
    "1475717569200783382": { name: "Nexa", primary: "#dbd1a0", secondary: "#a8975f" },
    "1482107544980815922": { name: "Milton", primary: "#a524db", secondary: "#592490" },
    "1158221380622487552": { name: "Game Notifications", primary: "#2494db", secondary: "#247d90" },
    "1475892428304290006": { name: "Products Notifications", primary: "#2494db", secondary: "#247d90" },
    "829528687358509116": { name: "NPC", primary: "#00e7fe", secondary: "#87f5ff" },
};

export interface BotStyle {
    name: string;
    color: string;
    embedBackground: boolean;
}

export const TNSSL_BOTS: Record<string, BotStyle> = {
    "1462959115528835092": { name: "Netricsa", color: "#1f9ccd", embedBackground: true },
    "1473424972046270608": { name: "Klodovik", color: "#56fd0d", embedBackground: true },
};

const CHANNELS_BY_IMAGE: Record<string, string[]> = {
    "Saratoga.png": [
        "1470500922726809600", "1464154088492236831", "1158184382679498832", "827364829567647777",
        "829520141112836158", "1159552062846156810", "1159632067072630794", "1159553247158214737",
    ],
    "Hatshepsut.jpg": ["1174901601757040700"],
    "Riverdance.jpg": ["1278197210470944828"],
    "Karnak.jpg": ["1025941810499039272"],
    "Pompei.jpg": ["829527572374224916"],
    "Netricsa.png": [
        "1468019853108711474", "1464063041950974125", "1469605945687408732", "1470245567392383019", "829523675594096650",
    ],
    "Nexa.png": ["1472390304962445352"],
    "Sirius.jpg": ["1442594973643178004", "1466219791025963245"],
    "Kronor.jpg": ["1468008008570241130", "1466318031025209477", "1466318046632087637"],
    "SSSCenterprice.jpg": ["1129450972146573431"],
    "MentalInstitution.jpg": ["1159549877563445330"],
    "TNSS-SMP2.png": ["1481901329696817272", "1481902621005713530"],
    "TNSS-SMP2-bridge.png": ["1481900902024482998"],
};

const imageByChannel = new Map(Object.entries(CHANNELS_BY_IMAGE).flatMap(([image, ids]) => ids.map(id => [id, image] as const)));

export type TnsslSeason = "Spring" | "Summer" | "Winter";

export function tnsslChannelImage(channelId: string): string | undefined {
    const image = imageByChannel.get(channelId);
    return image && `${IMAGES_URL}/BGs/Channels/${image}`;
}

export const tnsslSidebarImage = (guildId: string, season: TnsslSeason) =>
    guildId === TNSSL_GUILD_ID ? `${IMAGES_URL}/BGs/Servers/TNSSL-${season}.jpg` : undefined;
