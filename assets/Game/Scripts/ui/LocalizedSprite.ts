import LocalizationManager, { SupportedLanguage } from "../LocalizationManager";

declare const CC_EDITOR: boolean;

const { ccclass, property, executeInEditMode, menu } = cc._decorator;

@ccclass("LocalizedSpriteEntry")
class LocalizedSpriteEntry {
    @property({ tooltip: "Language code (e.g. en, vn, zh)" })
    language: SupportedLanguage = "en";

    @property({ type: cc.SpriteFrame, tooltip: "Sprite to use for the specified language" })
    spriteFrame: cc.SpriteFrame = null;
}

@ccclass
@executeInEditMode
@menu("i18n/LocalizedSprite")
export default class LocalizedSprite extends cc.Component {
    @property({ type: [LocalizedSpriteEntry], tooltip: "Language-specific sprite frames" })
    variants: LocalizedSpriteEntry[] = [];

    @property({ type: cc.SpriteFrame, tooltip: "Fallback sprite when language-specific frame is missing" })
    defaultSprite: cc.SpriteFrame = null;

    private sprite: cc.Sprite | null = null;
    private initialSprite: cc.SpriteFrame | null = null;

    onLoad() {
        this.sprite = this.getComponent(cc.Sprite);
        if (!this.sprite) {
            cc.warn("[LocalizedSprite] Missing cc.Sprite component on node", this.node.name);
            return;
        }

        this.initialSprite = this.sprite.spriteFrame;
        this.sanitizeVariants();

        LocalizationManager.onChange(this.onLanguageChanged, this);
        this.ensureInitialized();
        this.refreshSprite();
    }

    onEnable() {
        this.ensureInitialized();
        this.refreshSprite();
    }

    onDestroy() {
        LocalizationManager.offChange(this.onLanguageChanged, this);
    }

    protected onValidate() {
        if (CC_EDITOR) {
            this.sanitizeVariants();
            this.refreshSprite();
        }
    }

    private onLanguageChanged(lang: SupportedLanguage) {
        this.applyLanguage(lang);
    }

    private refreshSprite() {
        if (!this.sprite) {
            return;
        }

        const currentLanguage = LocalizationManager.getCurrentLanguage();
        this.applyLanguage(currentLanguage);
    }

    private applyLanguage(language: SupportedLanguage) {
        if (!this.sprite) {
            return;
        }

        const spriteFrame = this.getSpriteForLanguage(language)
            || this.defaultSprite
            || this.initialSprite
            || null;

        if (this.sprite.spriteFrame !== spriteFrame) {
            this.sprite.spriteFrame = spriteFrame;
        }
    }

    private getSpriteForLanguage(language: SupportedLanguage): cc.SpriteFrame | null {
        for (let i = 0; i < this.variants.length; i += 1) {
            const entry = this.variants[i];
            if (!entry) {
                continue;
            }

            if (!LocalizationManager.isSupportedLanguage(entry.language)) {
                cc.warn(`[LocalizedSprite] Unsupported language "${entry.language}" ignored.`);
                continue;
            }

            if (entry.language === language && entry.spriteFrame) {
                return entry.spriteFrame;
            }
        }

        return null;
    }

    private sanitizeVariants() {
        if (!this.variants) {
            this.variants = [];
            return;
        }

        const seen = new Set<SupportedLanguage>();

        for (let i = 0; i < this.variants.length; i += 1) {
            const entry = this.variants[i];
            if (!entry) {
                this.variants.splice(i, 1);
                i -= 1;
                continue;
            }

            if (!LocalizationManager.isSupportedLanguage(entry.language)) {
                cc.warn(`[LocalizedSprite] Removing unsupported language "${entry.language}" at index ${i}.`);
                this.variants.splice(i, 1);
                i -= 1;
                continue;
            }

            if (seen.has(entry.language)) {
                cc.warn(`[LocalizedSprite] Duplicate entry for language "${entry.language}" removed at index ${i}.`);
                this.variants.splice(i, 1);
                i -= 1;
                continue;
            }

            seen.add(entry.language);
        }
    }

    private ensureInitialized() {
        LocalizationManager.init()
            .then(() => {
                this.refreshSprite();
            })
            .catch((error) => {
                cc.warn("[LocalizedSprite] Failed to initialize localization:", error);
            });
    }
}
