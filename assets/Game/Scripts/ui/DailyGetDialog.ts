import { UserInfo, ChoiceType } from "../Info";
import View from "../../../framework/plugin_boosts/ui/View";
import Platform from "../../../framework/Platform";
import LocalizationManager from "../LocalizationManager";

const {ccclass, property} = cc._decorator;

@ccclass
export default class DailyGetDialog extends cc.Component {

    private handleLanguageChanged = () => {
        this.refreshRewardLabel();
    };

    onLoad () {
        LocalizationManager.onChange(this.handleLanguageChanged, this);

        LocalizationManager.init()
            .then(() => {
                this.refreshRewardLabel();
            })
            .catch((error) => {
                cc.warn("[DailyGetDialog] Failed to initialize localization:", error);
            });
    }
    start () {}
    diamond:number = 0;

    @property(cc.Label)
    rewardLabel:cc.Label = null;

    onShown()
    {
        this.diamond = g.randomInt(20,50);
        this.refreshRewardLabel();
    }

    onDestroy()
    {
        LocalizationManager.offChange(this.handleLanguageChanged, this);
    }

    private refreshRewardLabel()
    {
        if (!this.rewardLabel || this.diamond <= 0) {
            return;
        }

        const amountText = this.diamond.toString();
        this.rewardLabel.string = LocalizationManager.translateFormatted("daily_reward_diamond", amountText);
    }

    click_get()
    {
        // share or video 
        UserInfo.addDiamond(this.diamond)
        UserInfo.dailyGetTime = new Date().getTime()
        UserInfo.save()
        this.getComponent(View).hide()
    }

    share_succ()
    {
        UserInfo.addDiamond(this.diamond * 2);
        UserInfo.dailyGetTime = new Date().getTime()
        UserInfo.save()
        this.getComponent(View).hide()
    }

    click_get_double()
    {
        //share orvideo
        let choice = UserInfo.getChoice(ChoiceType.DailyGet);
        if (choice == 0)
        {
            this.share_succ();
        }else if(choice == 1){
            Platform.share(this.share_succ,this)
        }else{
            //watch video
            Platform.watch_video(this.share_succ,this)
        }
    }
}