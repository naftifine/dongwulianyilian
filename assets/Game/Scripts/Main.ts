import ViewManager from "../../framework/plugin_boosts/ui/ViewManager";
import { UserInfo } from "./Info";
import Platform from "../../framework/Platform";
import Device from "../../framework/plugin_boosts/gamesys/Device";
import { R } from "./hex-lines-game/Res";
import { Toast } from "../../framework/plugin_boosts/ui/ToastManager";
import LocalizationManager, { SupportedLanguage } from "./LocalizationManager";

const { ccclass, property } = cc._decorator;

@ccclass
export default class Main extends cc.Component {

    static instance: Main = null;
    @property(cc.Node)
    drawRedPoint: cc.Node = null;

    @property(cc.Node)
    skinRedPoint: cc.Node = null;

    onLoad() {
        Main.instance = this;
        LocalizationManager.init("en");
        Platform.login();
        UserInfo.init();
        const audioEnabled = !!UserInfo.sfx_enabled;
        Device.setSoundsEnable(audioEnabled);
        if (audioEnabled) {
            Device.playMusic(R.audio_bgm);
        }
    }

    refreshRedpoints() {
        if (g.isNextDay(UserInfo.freedrawTime)) {
            this.drawRedPoint.active = true
        }
        else {
            this.drawRedPoint.active = false;
        }
        this.skinRedPoint.active = UserInfo.diamond >= 500 && !UserInfo.isAllUnlocked()
    }

    start() {

        if (g.isNextDay(UserInfo.dailyGetTime)) {
            ViewManager.instance.show("Game/DailyDialog")
        }

        this.refreshRedpoints();

        if (g.isNextDay(UserInfo.luckyVideoWatchTime)) {
            UserInfo.luckyVideoWatchTime = new Date().getTime()
            UserInfo.luckyVideoWatchCount = 0;
        }

        Platform.showBannerAd();
    }

    click_play() {
        ViewManager.instance.show("Game/LevelDialog")
    }

    toggle_sfx(t: cc.Toggle) {
        const enableAudio = !!t.isChecked;
        Device.setSoundsEnable(enableAudio);
        if (UserInfo.sfx_enabled !== enableAudio) {
            UserInfo.sfx_enabled = enableAudio;
            UserInfo.save();
        }
        if (enableAudio) {
            Device.playMusic(R.audio_bgm);
        } else {
            Device.stopMusic();
        }
    }

    click_skin() {
        ViewManager.instance.show("Game/ShopDialog")
    }

    click_rank() {
        ViewManager.instance.show("wechat/WxRankDialog")
    }

    onShare() {

    }

    click_share() {
        Platform.share(this.onShare);
    }

    click_luck() {
        ViewManager.instance.show("Game/LuckyDialog")
    }


    click_more() {
        Toast.make(LocalizationManager.translate("coming_soon"))
    }

    changeLanguage(event: cc.Event.EventCustom, lang: string) {
        if (!LocalizationManager.isSupportedLanguage(lang)) {
            cc.warn(`[Localization] Unsupported language code: ${lang}`);
            return;
        }

        LocalizationManager.setLanguage(lang as SupportedLanguage);
    }

    // update (dt) {}
}
