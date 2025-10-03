const STORAGE_KEY = "game_language";
const EVENT_LANGUAGE_CHANGED = "language-changed";

type LanguageMap = { [key: string]: string };

export type SupportedLanguage = "en" | "vn" | "zh";

const SUPPORTED_LANGUAGES: SupportedLanguage[] = ["en", "vn", "zh"];

export default class LocalizationManager {
    private static eventTarget = new cc.EventTarget();
    private static dictionaries: { [lang in SupportedLanguage]?: LanguageMap } = {};
    private static currentLanguage: SupportedLanguage = "en";
    private static isInitialized = false;
    private static initPromise: Promise<SupportedLanguage> | null = null;

    static init(defaultLanguage: SupportedLanguage = "en"): Promise<SupportedLanguage> {
        const savedLanguage = cc.sys.localStorage.getItem(STORAGE_KEY) as SupportedLanguage | null;
        const languageToUse = this.validateLanguage(savedLanguage) || this.detectLanguage(defaultLanguage);

        if (this.initPromise) {
            if (languageToUse !== this.currentLanguage) {
                return this.initPromise.then(() => this.setLanguage(languageToUse));
            }

            return this.initPromise;
        }

        this.initPromise = this.setLanguage(languageToUse)
            .then((lang) => {
                this.isInitialized = true;
                return lang;
            })
            .catch((error) => {
                this.initPromise = null;
                throw error;
            });

        return this.initPromise;
    }

    static getCurrentLanguage(): SupportedLanguage {
        return this.currentLanguage;
    }

    static setLanguage(language: SupportedLanguage): Promise<SupportedLanguage> {
        const lang = this.validateLanguage(language) || this.currentLanguage;

        if (this.dictionaries[lang]) {
            this.applyLanguage(lang);
            return Promise.resolve(lang);
        }

        return this.loadLanguage(lang)
            .then(() => {
                this.applyLanguage(lang);
                return lang;
            })
            .catch((error) => {
                cc.error(`[Localization] Failed to load language ${lang}:`, error);
                throw error;
            });
    }

    static translate(key: string): string {
        if (!key) {
            return "";
        }

        const dict = this.dictionaries[this.currentLanguage];
        if (dict && dict[key] !== undefined) {
            return dict[key];
        }

        // Fallback to English if available
        const fallback = this.dictionaries["en"];
        if (fallback && fallback[key] !== undefined) {
            return fallback[key];
        }

        return key;
    }

    static translateWithFallback(key: string | undefined | null, fallback: string = ""): string {
        if (!key) {
            return fallback;
        }

        const translated = this.translate(key);
        if (translated === key && fallback) {
            return fallback;
        }

        return translated;
    }

    static translateFormatted(key: string, ...args: any[]): string {
        const template = this.translate(key);
        if (!args.length) {
            return template;
        }

        return cc.js.formatStr(template, ...args);
    }

    static onChange(callback: (lang: SupportedLanguage) => void, target?: any) {
        this.eventTarget.on(EVENT_LANGUAGE_CHANGED, callback, target);
    }

    static offChange(callback: (lang: SupportedLanguage) => void, target?: any) {
        this.eventTarget.off(EVENT_LANGUAGE_CHANGED, callback, target);
    }

    private static applyLanguage(lang: SupportedLanguage) {
        this.currentLanguage = lang;
        cc.sys.localStorage.setItem(STORAGE_KEY, lang);
        this.eventTarget.emit(EVENT_LANGUAGE_CHANGED, lang);
    }

    private static loadLanguage(language: SupportedLanguage): Promise<void> {
        return new Promise((resolve, reject) => {
            const path = `i18n/${language}`;

            const onComplete = (error: Error | null, asset?: cc.JsonAsset) => {
                if (error) {
                    reject(error);
                    return;
                }

                if (!asset) {
                    reject(new Error(`[Localization] Missing JSON asset for language ${language}`));
                    return;
                }

                const data = asset.json as LanguageMap;
                this.dictionaries[language] = data || {};
                resolve();
            };

            cc.loader.loadRes(path, cc.JsonAsset, onComplete);
        });
    }

    private static detectLanguage(defaultLanguage: SupportedLanguage): SupportedLanguage {
        const sysLang: string = (cc.sys.language || "en").toString().toLowerCase();

        if (sysLang.indexOf("zh") !== -1) {
            return "zh";
        }

        if (sysLang.indexOf("vi") !== -1) {
            return "vn";
        }

        if (sysLang.indexOf("en") !== -1) {
            return "en";
        }

        return defaultLanguage;
    }

    static isSupportedLanguage(language: string): language is SupportedLanguage {
        return SUPPORTED_LANGUAGES.includes(language as SupportedLanguage);
    }

    private static validateLanguage(language?: string | null): SupportedLanguage | null {
        if (!language) {
            return null;
        }

        return this.isSupportedLanguage(language)
            ? (language as SupportedLanguage)
            : null;
    }
}
