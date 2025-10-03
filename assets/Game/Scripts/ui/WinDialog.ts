import { UserInfo, ChoiceType } from "../Info";
import Platform from "../../../framework/Platform";
import ViewManager from "../../../framework/plugin_boosts/ui/ViewManager";
import Consts from "../hex-lines-game/Consts";
import LocalizationManager from "../LocalizationManager";
import LineGame from "../hex-lines-game/Game";

const {ccclass, property} = cc._decorator;

@ccclass
export default class WinDialog extends cc.Component {


    @property(cc.ParticleSystem)
    ps:cc.ParticleSystem = null;

    @property(cc.Label)
    levelLabel:cc.Label = null;

    @property(cc.Label)
    stepLabel:cc.Label = null;

    @property(cc.Label)
    timeLabel:cc.Label = null;

    @property(cc.Label)
    percentLabel:cc.Label = null;

    @property(cc.Label)
    diamondLabel:cc.Label = null;

    @property(cc.Node)
    diamondNode:cc.Node = null;

    private localizedLabelsInitialized:boolean = false;
    private titleStaticLabel:cc.Label|null = null;
    private subtitleStaticLabel:cc.Label|null = null;
    private summaryStaticLabel:cc.Label|null = null;
    private stepUnitStaticLabel:cc.Label|null = null;
    private rewardsStaticLabel:cc.Label|null = null;
    private viewRankStaticLabel:cc.Label|null = null;
    private challengeButtonStaticLabel:cc.Label|null = null;
    private lastTimeSeconds:number|null = null;
    private lastPercentValue:number|null = null;

    private localizationChangeHandler = () => {
        if (this.isLoseDialog()) {
            this.refreshLoseLabels();
            return;
        }

        this.refreshStaticLabels();

        const currentLevel = UserInfo.currentLevel.toString();
        if (this.levelLabel) {
            this.levelLabel.string = LocalizationManager.translateFormatted("level_label_format", currentLevel);
        }

        const timeSeconds = this.lastTimeSeconds !== null ? this.lastTimeSeconds : UserInfo.timePassed;
        this.lastTimeSeconds = timeSeconds;
        if (this.timeLabel) {
            const timeDisplay = LocalizationManager.translateFormatted("win_dialog_time_value", timeSeconds.toString());
            this.timeLabel.string = timeDisplay;
        }

        const percentValue = this.lastPercentValue !== null ? this.lastPercentValue : this.computePerformancePercent() * 100;
        this.lastPercentValue = percentValue;
        this.updatePercentLabel(percentValue);

        this.updateSummaryLabel();
    }

    onLoad () {
        LocalizationManager.onChange(this.localizationChangeHandler, this);
        LocalizationManager.init()
            .then(() => {
                if (this.isLoseDialog()) {
                    this.refreshLoseLabels();
                } else {
                    this.refreshStaticLabels();
                }
            })
            .catch((error) => {
                cc.warn("[WinDialog] Localization init failed:", error);
                if (this.isLoseDialog()) {
                    this.refreshLoseLabels();
                } else {
                    this.refreshStaticLabels();
                }
            });
    }

    start () {}

    onDestroy() {
        LocalizationManager.offChange(this.localizationChangeHandler, this);
    }

    onShown()
    {
        if (this.isLoseDialog()) {
            this.handleLoseDialogShown();
            return;
        }

        this.handleWinDialogShown();
    }

    private handleWinDialogShown()
    {
        if (this.ps) {
            this.ps.resetSystem();
        }
        Platform.showSmallRank();

        const currentLevel = UserInfo.currentLevel.toString();
        if (this.levelLabel) {
            this.levelLabel.string = LocalizationManager.translateFormatted("level_label_format", currentLevel);
        }
        if (this.stepLabel) {
            this.stepLabel.string = UserInfo.stepUsed.toString();
        }

        const timeSeconds = UserInfo.timePassed;
        this.lastTimeSeconds = timeSeconds;
        if (this.timeLabel) {
            const timeDisplay = LocalizationManager.translateFormatted("win_dialog_time_value", timeSeconds.toString());
            this.timeLabel.string = timeDisplay;
        }

        let p = this.computePerformancePercent();
        const percentValue = p * 100;
        this.lastPercentValue = percentValue;
        this.updatePercentLabel(percentValue);

        this.updateSummaryLabel();

        this.refreshStaticLabels();

        if (this.diamondNode) {
            this.diamondNode.active = false;
        }
        
        if(UserInfo.level == UserInfo.currentLevel)
        {
            let lv = UserInfo.level
            let choise = UserInfo.getChoice(ChoiceType.Levelup);
            if(choise > 0 && Math.random() > 0.5 && lv >= 3)
            {
                this.scheduleOnce(_=>{
                    ViewManager.instance.show("Game/LevelupDialog",lv,p)
                },1)
                if (this.diamondNode) {
                    this.diamondNode.active = false;
                }
            }else{
                if (this.diamondNode && this.diamondLabel) {
                    this.diamondNode.active = true;
                    p = Math.min(p,1);
                    let diamond = Math.floor(Math.max(30 * p,10))
                    this.diamondLabel.string = diamond.toString();
                    UserInfo.addDiamond(diamond);
                }
            }
            UserInfo.level = lv + 1
            Platform.uploadScore(UserInfo.level);
            UserInfo.save();
        }
        let choise = UserInfo.getChoice(ChoiceType.HB);
        if(choise == 1)
        {
            if(UserInfo.level >= 3)
            {
                if(!UserInfo.isUnlock(Consts.FreeSkinId))
                {
                    ViewManager.instance.show("Game/HbDialog")
                }
            }
        }
    }

    private handleLoseDialogShown()
    {
        this.lastTimeSeconds = UserInfo.timePassed;
        this.lastPercentValue = null;
        this.refreshLoseLabels();
    }

    private refreshLoseLabels()
    {
        this.updateLoseLevelLabel();
    }

    private updateLoseLevelLabel()
    {
        if (!this.levelLabel) {
            return;
        }

        const levelNumber = Math.max(1, Math.floor(UserInfo.currentLevel) || 1);
        const levelString = levelNumber.toString();
        const fallback = `- Level ${levelString} -`;
        const localized = this.translateOrFallback("Level", fallback, levelString);
        this.levelLabel.string = localized;
    }
    
    private translateOrFallback(key:string, fallback:string, ...args:any[]):string
    {
        if (!key) {
            return fallback;
        }

        const translated = LocalizationManager.translateFormatted(key, ...args);
        if (!translated || translated === key) {
            return fallback;
        }

        return translated;
    }

    private isLoseDialog(): boolean
    {
        return !this.diamondNode && !this.diamondLabel;
    }

    private refreshStaticLabels()
    {
        this.ensureStaticLabelsInitialized();
        this.applyTranslation(this.titleStaticLabel, "win_dialog_title");
        this.applyTranslation(this.subtitleStaticLabel, "win_dialog_subtitle");
        this.applyTranslation(this.stepUnitStaticLabel, "win_dialog_step_unit");
        this.applyTranslation(this.rewardsStaticLabel, "win_dialog_rewards_label");
        this.applyTranslation(this.viewRankStaticLabel, "win_dialog_view_full_rank");
        this.applyTranslation(this.challengeButtonStaticLabel, "win_dialog_challenge_button");
        this.updateSummaryLabel();
    }

    private ensureStaticLabelsInitialized()
    {
        if(this.localizedLabelsInitialized)
        {
            return;
        }

    const labels = this.node.getComponentsInChildren(cc.Label);
    const find = (originals:string|string[]) => this.findLabelByOriginalText(labels, originals);

    this.titleStaticLabel = find(["恭喜过关", "Level cleared!"]);
    this.subtitleStaticLabel = find(["太厉害了", "Amazing!"]);
    this.summaryStaticLabel = find(["用时        超过了         玩家", "Time        beat         players", "Time %s beat %s%% players"]);
    this.stepUnitStaticLabel = find(["步", "steps"]);
    this.rewardsStaticLabel = find(["本关奖励：", "Reward this level:"]);
    this.viewRankStaticLabel = find(["查看完整排行", "View full ranking"]);
    this.challengeButtonStaticLabel = find(["发起挑战", "Start challenge"]);

        this.localizedLabelsInitialized = true;

        if(!this.titleStaticLabel) cc.warn("[WinDialog] Failed to locate title label for localization.");
        if(!this.subtitleStaticLabel) cc.warn("[WinDialog] Failed to locate subtitle label for localization.");
        if(!this.summaryStaticLabel) cc.warn("[WinDialog] Failed to locate summary label for localization.");
        if(!this.stepUnitStaticLabel) cc.warn("[WinDialog] Failed to locate step unit label for localization.");
        if(!this.rewardsStaticLabel) cc.warn("[WinDialog] Failed to locate rewards label for localization.");
        if(!this.viewRankStaticLabel) cc.warn("[WinDialog] Failed to locate view rank label for localization.");
        if(!this.challengeButtonStaticLabel) cc.warn("[WinDialog] Failed to locate challenge button label for localization.");
    }

    private findLabelByOriginalText(labels:cc.Label[], originals:string|string[]):cc.Label|null
    {
        const candidates = Array.isArray(originals) ? originals : [originals];
        for(let i = 0; i < labels.length; i++)
        {
            const label = labels[i];
            if(label)
            {
                for(let j = 0; j < candidates.length; j++)
                {
                    if(label.string === candidates[j])
                    {
                        return label;
                    }
                }
            }
        }

        return null;
    }

    private applyTranslation(target:cc.Label|null, key:string)
    {
        if(!target)
        {
            return;
        }

        target.string = LocalizationManager.translate(key);
    }

    private computePerformancePercent():number
    {
        let value = g.decreaseFomula(0.99,0.3,UserInfo.timePassed + UserInfo.stepUsed,UserInfo.currentLevel + 50 );
        value = Math.max(0, Math.min(1, value));
        return value;
    }

    private formatPercentValue(percentValue:number):string
    {
        const clamped = Math.max(0, Math.min(100, percentValue));
        return clamped.toFixed(0);
    }

    private updatePercentLabel(percentValue:number)
    {
        if(!this.percentLabel)
        {
            return;
        }

        const formatted = this.formatPercentValue(percentValue);
        this.percentLabel.string = formatted + "%";
    }

    private updateSummaryLabel()
    {
        if(!this.summaryStaticLabel)
        {
            return;
        }

        const timeSeconds = this.lastTimeSeconds !== null ? this.lastTimeSeconds : UserInfo.timePassed;
        this.lastTimeSeconds = timeSeconds;

        const percentValue = this.lastPercentValue !== null ? this.lastPercentValue : this.computePerformancePercent() * 100;
        this.lastPercentValue = percentValue;

        const timeDisplay = LocalizationManager.translateFormatted("win_dialog_time_value", timeSeconds.toString());
        const percentDisplay = this.formatPercentValue(percentValue);

        this.summaryStaticLabel.string = LocalizationManager.translateFormatted("win_dialog_summary_text", timeDisplay, percentDisplay);
    }

    restartLevel()
    {
        const game = LineGame.instance;
        if (game) {
            game.restartLevel();
            return;
        }

        cc.director.loadScene("Game");
    }

    click_rank()
    {
        ViewManager.instance.show("wechat/WxRankDialog")
    }

    click_shop()
    {
        ViewManager.instance.show("Game/ShopDialog");
    }

    click_next()
    {
        UserInfo.currentLevel = UserInfo.currentLevel +1;
        cc.director.loadScene("Game")
    }

    click_home()
    {
        cc.director.loadScene("Main")
    }

    click_share()
    {
        Platform.share();
    }
}