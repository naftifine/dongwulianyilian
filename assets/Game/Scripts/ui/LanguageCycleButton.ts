import LocalizationManager, { SupportedLanguage } from "../LocalizationManager";

const { ccclass, property, menu } = cc._decorator;

@ccclass
@menu("i18n/LanguageCycleButton")
export default class LanguageCycleButton extends cc.Component {
    @property({ type: [cc.String], tooltip: "Order of languages to cycle through" })
    languages: SupportedLanguage[] = ["en", "vn", "zh"];

    @property({ type: cc.Label, tooltip: "Optional label to show the current language code" })
    displayLabel: cc.Label = null;

    @property({ type: cc.Sprite, tooltip: "Optional sprite showing a flag icon for the current language" })
    flagSprite: cc.Sprite = null;

    @property({ tooltip: "Convert language code to upper case in display label" })
    uppercaseDisplay: boolean = true;

    private currentIndex: number = 0;
    private flagCache: Partial<Record<SupportedLanguage, cc.SpriteFrame>> = {};
    private flagLoadRequests: Partial<Record<SupportedLanguage, boolean>> = {};
    private button: cc.Button | null = null;

    onLoad() {
        this.normalizeLanguages();

        this.button = this.getComponent(cc.Button);

        if (!this.flagSprite) {
            const spriteOnSelf = this.getComponent(cc.Sprite);
            const spriteOnTarget = this.button?.target?.getComponent(cc.Sprite) || null;
            this.flagSprite = spriteOnSelf || spriteOnTarget;
        }

        LocalizationManager.onChange(this.handleLanguageChanged, this);

        LocalizationManager.init(this.languages[0])
            .then((lang) => {
                this.syncIndexWithLanguage(lang);
                this.updateDisplayLabel(lang);
                this.updateFlagSprite(lang);
            })
            .catch((error) => {
                cc.warn("[LanguageCycleButton] Failed to initialize localization:", error);
            });
    }

    onDestroy() {
        LocalizationManager.offChange(this.handleLanguageChanged, this);
    }

    onClick() {
        if (!this.languages || this.languages.length === 0) {
            return;
        }

        const nextIndex = (this.currentIndex + 1) % this.languages.length;
        const nextLanguage = this.languages[nextIndex];

        cc.log(`[LanguageCycleButton] Switching language: ${this.languages[this.currentIndex]} -> ${nextLanguage}`);

        LocalizationManager.setLanguage(nextLanguage)
            .then(() => {
                this.currentIndex = nextIndex;
                this.updateDisplayLabel(nextLanguage);
                this.updateFlagSprite(nextLanguage);
                cc.log(`[LanguageCycleButton] Language applied: ${nextLanguage}`);
            })
            .catch((error) => {
                cc.warn("[LanguageCycleButton] Failed to switch language:", error);
            });
    }

    private handleLanguageChanged(language: SupportedLanguage) {
        this.syncIndexWithLanguage(language);
        this.updateDisplayLabel(language);
        this.updateFlagSprite(language);
    }

    private syncIndexWithLanguage(language: SupportedLanguage) {
        const index = this.languages.indexOf(language);
        this.currentIndex = index >= 0 ? index : 0;
    }

    private updateDisplayLabel(language: SupportedLanguage) {
        if (!this.displayLabel) {
            return;
        }

        const code = this.uppercaseDisplay ? language.toUpperCase() : language;
        this.displayLabel.string = code;
    }

    private normalizeLanguages() {
        const sanitized: SupportedLanguage[] = [];

        if (this.languages) {
            this.languages.forEach((code) => {
                if (LocalizationManager.isSupportedLanguage(code)) {
                    if (sanitized.indexOf(code) === -1) {
                        sanitized.push(code);
                    }
                } else {
                    cc.warn(`[LanguageCycleButton] Unsupported language code "${code}" ignored.`);
                }
            });
        }

        this.languages = sanitized.length > 0 ? sanitized : ["en", "vn", "zh"];
    }

    private updateFlagSprite(language: SupportedLanguage) {
        if (!this.flagSprite) {
            return;
        }

        const cached = this.flagCache[language];
        if (cached) {
            this.applyFlagSprite(cached);
            return;
        }

        if (this.flagLoadRequests[language]) {
            return;
        }

        this.flagLoadRequests[language] = true;
        const path = `lang/${language}`;

        cc.loader.loadRes(path, cc.SpriteFrame, (error: Error, spriteFrame: cc.SpriteFrame) => {
            delete this.flagLoadRequests[language];

            if (error) {
                cc.warn(`[LanguageCycleButton] Failed to load flag sprite for ${language}:`, error);
                return;
            }

            this.flagCache[language] = spriteFrame;

            if (!this.flagSprite) {
                return;
            }

            const currentLanguage = LocalizationManager.getCurrentLanguage();
            if (currentLanguage === language) {
                this.applyFlagSprite(spriteFrame);
            }
        });
    }

    private applyFlagSprite(spriteFrame: cc.SpriteFrame) {
        if (this.flagSprite) {
            this.flagSprite.spriteFrame = spriteFrame;
        }

        if (this.button && this.button.normalSprite !== spriteFrame) {
            this.button.normalSprite = spriteFrame;
            // Force-refresh the button's display when using sprite transition
            if (this.button.transition === cc.Button.Transition.SPRITE) {
                const targetSprite = this.button.target?.getComponent(cc.Sprite);
                if (targetSprite && targetSprite.spriteFrame !== spriteFrame) {
                    targetSprite.spriteFrame = spriteFrame;
                }
            }
        }

        cc.log(`[LanguageCycleButton] Flag sprite updated to ${spriteFrame.name}`);
    }
}
