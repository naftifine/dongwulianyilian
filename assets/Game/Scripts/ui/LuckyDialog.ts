import { Toast } from "../../../framework/plugin_boosts/ui/ToastManager";
import ViewManager from "../../../framework/plugin_boosts/ui/ViewManager";
import View from "../../../framework/plugin_boosts/ui/View";
import { UserInfo } from "../Info";
import Platform from "../../../framework/Platform";
import Device from "../../../framework/plugin_boosts/gamesys/Device";
import { R } from "../hex-lines-game/Res";
import UIFunctions from "../../../framework/plugin_boosts/ui/UIFunctions";
import Main from "../Main";
import LocalizationManager from "../LocalizationManager";

const {ccclass, property} = cc._decorator;

@ccclass
export default class LuckyDialog extends cc.Component {

    
    start () {}

    @property(cc.Sprite)
    wheelSp:cc.Sprite

    _canRotate = true;

    @property([cc.Sprite])
    sprites:cc.Sprite[] = []

    @property([cc.Label])
    labels:cc.Label[] = []

    @property(cc.Button)
    btn_freedraw:cc.Button = null;

    @property(cc.Button)
    btn_videodraw:cc.Button = null;

    @property(cc.Node)
    freedrawTip:cc.Node = null;


    @property(cc.Label)
    drawLabel:cc.Label = null;

    static MaxVideoCount = 5;

    // click_draw()
    // {

    // }

    pool = []
    

    share_succ()
    {
        this.startDraw();
        UserInfo.freedrawTime = new Date().getTime()
        UserInfo.save()
        Main.instance.refreshRedpoints()
        this.onShown();
    }

    click_freeedraw()
    {
        if (g.isNextDay(UserInfo.freedrawTime))
        {
            this.share_succ()
        }
    }

    onLoad () {
        this.applyStaticLocalization();
        for (var i = 0 ;i < R.luckyConfig.json.length; i ++)
        {
            var cfg = R.luckyConfig.json[i];
            let chance = parseFloat(cfg.chance)
            for (var j = 0 ; j < chance * 2 ; j++)
            {
                this.pool.push(i);
            }
        }
        this.pool.shuffle()
        console.log(this.pool);
        this.refreshFreeDrawState();
    }

    startDraw()
    {
        let id = g.getRandomInArray(this.pool)
        this.startWheel(id)
        Device.playEffect(R.audio_draw);
    }

    // 5次
    click_videodraw()
    {
        if (UserInfo.luckyVideoWatchCount >= LuckyDialog.MaxVideoCount)
        {
            if(g.isNextDay(UserInfo.luckyVideoWatchTime))
            {
                UserInfo.luckyVideoWatchCount = 0;
                UserInfo.luckyVideoWatchTime = new Date().getTime();
            }else{
                // Platform.share(_=>{
                //     this.startDraw()
                // })
                return;
            }
        }else{
            Platform.watch_video(_=>{
                UserInfo.luckyVideoWatchCount ++ 
                this.startDraw()
            })
        }
        //video 流量主开通后
        // Platform.watch_video(_=>{
        //     this.startDraw()
        //     UserInfo.luckyVideoWatchCount += 1;
        //     UserInfo.save();
        //     this.onShown()
        //     // Toast.make("还剩" +  (5- UserInfo.luckyVideoWatchCount) +"次机会")
        // });
    }


    calculateAngle(index:number){//奖品的index从0开始
        let angle = -(index-1) * 60 - 30  -  4 * 360 -  this.wheelSp.node.rotation %360 
        return angle
    }

    onShown()
    {
        this.applyStaticLocalization();
        if (UserInfo.luckyVideoWatchCount >=  LuckyDialog.MaxVideoCount)
        {
            this.drawLabel.string = LocalizationManager.translate("lucky_draw_used_up");
            UIFunctions.setButtonEnabled(this.btn_videodraw,false)
        }else{
            this.drawLabel.string = LocalizationManager.translate("lucky_draw_watch_video");
            UIFunctions.setButtonEnabled(this.btn_videodraw,true)
        }
        for (var i = 0 ; i< R.luckyConfig.json.length; i ++)
        {
            let cfg = R.luckyConfig.json[i]
            this.labels[i].string = this.getRewardDisplayText(cfg.gold_reward);
        }
        this.refreshFreeDrawState();
    }

    startWheel(id)
    {
        console.log("target wheel:" ,id);
        let angle = this.calculateAngle(id)
        if (!this._canRotate){
            Toast.make(LocalizationManager.translate("lucky_draw_picking"));
            return
        }
        this._canRotate = false

        let stage3 = cc.rotateBy(Math.abs(angle/400),angle)
        let callFunc = cc.callFunc(function(){
            this._canRotate = true
            this.showRes(id)
        }.bind(this))
        let sequence = cc.sequence(stage3,callFunc)
        this.wheelSp.node.runAction(sequence.easing(cc.easeQuadraticActionInOut()))
    }

    showRes(id)
    {
        let cfg = R.luckyConfig.json[id]
        let gold = !isNaN((Number(cfg.gold_reward)))
        if(gold)
        {
            this.getComponent(View).hide()
            ViewManager.instance.show("Game/GetDialog",cfg.gold_reward)
        }
        else{
            //神秘
            const rewardText = this.getRewardDisplayText(cfg.gold_reward);
            Toast.make(LocalizationManager.translateFormatted("lucky_draw_reward", rewardText));
            UserInfo.unlock(g.randomInt(0,6));
            // Device.playEffect(R.audio_unlock);
        }
    }

    update(dt) {

    }

    click_close()
    {
        if (!this._canRotate){
            Toast.make(LocalizationManager.translate("lucky_draw_picking"));
            return 
        }
        this.getComponent(View).hide()
    }

    onDisable() {
        this.stopFreeDrawCountdown();
    }

    private getRewardDisplayText(raw: any): string {
        if (raw === null || raw === undefined) {
            return "";
        }

        const rawString = raw.toString();
        if (isNaN(Number(rawString))) {
            return LocalizationManager.translateWithFallback(rawString, rawString);
        }

        return rawString;
    }

    private applyStaticLocalization(): void {
        if (this.btn_freedraw) {
            const freeButtonLabel = this.btn_freedraw.getComponentInChildren(cc.Label);
            if (freeButtonLabel) {
                freeButtonLabel.string = LocalizationManager.translateWithFallback("lucky_draw_free_attempt_button", "免费一次");
            }
        }
    }

    private refreshFreeDrawState(): void {
        const lastFreeTime = UserInfo.freedrawTime;
        const canFreeDraw = !lastFreeTime || g.isGreaterDate(new Date(), new Date(lastFreeTime));

        if (this.btn_freedraw) {
            this.btn_freedraw.interactable = !!canFreeDraw;
            this.btn_freedraw.node.opacity = canFreeDraw ? 255 : 100;
        }

        if (this.freedrawTip) {
            this.freedrawTip.active = !canFreeDraw;
        }

        if (canFreeDraw) {
            this.stopFreeDrawCountdown();
        } else {
            this.startFreeDrawCountdown();
        }
    }

    private startFreeDrawCountdown(): void {
        if (!this.freedrawTip || !this.freedrawTip.active) {
            return;
        }

        this.unschedule(this.updateFreeDrawCountdown);
        this.updateFreeDrawCountdown();
        this.schedule(this.updateFreeDrawCountdown, 1);
    }

    private stopFreeDrawCountdown(): void {
        this.unschedule(this.updateFreeDrawCountdown);
        this.setFreeDrawCountdownLabel("00:00");
    }

    private updateFreeDrawCountdown(): void {
        if (!this.freedrawTip || !this.freedrawTip.active) {
            return;
        }

        const lastFreeTime = UserInfo.freedrawTime;
        if (!lastFreeTime) {
            this.setFreeDrawCountdownLabel("00:00");
            return;
        }

        const nextReset = this.getNextDailyReset(lastFreeTime);
        const now = new Date();
        const remainingMs = nextReset.getTime() - now.getTime();

        if (remainingMs <= 0) {
            this.stopFreeDrawCountdown();
            if (this.freedrawTip) {
                this.freedrawTip.active = false;
            }
            if (this.btn_freedraw) {
                this.btn_freedraw.interactable = true;
                this.btn_freedraw.node.opacity = 255;
            }
            if (Main.instance) {
                Main.instance.refreshRedpoints();
            }
            return;
        }

        const totalSeconds = Math.ceil(remainingMs / 1000);
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const formatted = `${this.padZero(hours)}:${this.padZero(minutes)}`;
        this.setFreeDrawCountdownLabel(formatted);
    }

    private getNextDailyReset(lastFreeTimestamp: number): Date {
        const reference = new Date(lastFreeTimestamp);
        if (isNaN(reference.getTime())) {
            return new Date();
        }

        const nextReset = new Date(reference);
        nextReset.setHours(0, 0, 0, 0);
        nextReset.setDate(nextReset.getDate() + 1);
        return nextReset;
    }

    private setFreeDrawCountdownLabel(timeString: string): void {
        if (!this.freedrawTip) {
            return;
        }

        const label = this.freedrawTip.getComponent(cc.Label);
        if (!label) {
            return;
        }

        const template = LocalizationManager.translateWithFallback("lucky_draw_next_free_label", "Next free in %s");
        label.string = cc.js.formatStr(template, timeString);
    }

    private padZero(value: number): string {
        return value < 10 ? `0${value}` : value.toString();
    }


}