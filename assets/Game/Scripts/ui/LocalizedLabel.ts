import LocalizationManager from "../LocalizationManager";

declare const CC_EDITOR: boolean;

const { ccclass, property, executeInEditMode, menu } = cc._decorator;

@ccclass
@executeInEditMode
@menu("i18n/LocalizedLabel")
export default class LocalizedLabel extends cc.Component {
    @property({ tooltip: "Localization key defined in resources/i18n/*.json" })
    key: string = "";

    private label: cc.Label | null = null;

    onLoad() {
        this.label = this.getComponent(cc.Label);
        if (!this.label) {
            cc.warn("[LocalizedLabel] Missing cc.Label component on node", this.node.name);
            return;
        }

        LocalizationManager.onChange(this.onLanguageChanged, this);
        this.ensureInitialized();
        this.refreshLabel();
    }

    onEnable() {
        this.ensureInitialized();
        this.refreshLabel();
    }

    onDestroy() {
        LocalizationManager.offChange(this.onLanguageChanged, this);
    }

    protected onValidate() {
        if (CC_EDITOR) {
            this.ensureInitialized();
            this.refreshLabel();
        }
    }

    private onLanguageChanged() {
        this.refreshLabel();
    }

    private refreshLabel() {
        if (!this.label) {
            return;
        }

        const translated = LocalizationManager.translate(this.key);
        this.label.string = translated;
    }

    private ensureInitialized() {
        LocalizationManager.init()
            .then(() => {
                this.refreshLabel();
            })
            .catch((error) => {
                cc.warn("[LocalizedLabel] Failed to initialize localization:", error);
            });
    }
}
