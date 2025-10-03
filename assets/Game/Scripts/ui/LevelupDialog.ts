import { UserInfo, ChoiceType } from "../Info";
import View from "../../../framework/plugin_boosts/ui/View";
import Platform from "../../../framework/Platform";
import LocalizationManager from "../LocalizationManager";

const {ccclass, property} = cc._decorator;

@ccclass
export default class LevelupDialog extends cc.Component {

    @property(cc.Label)
    diamondLabel:cc.Label = null;


    @property(cc.Label)
    btnLabel:cc.Label = null;

    @property(cc.Label)
    tipLabel:cc.Label = null;

    @property(cc.Label)
    levelLabel:cc.Label = null;

    mult:number = 1;

    baseDiamond:number = 0;

    onLoad () {}
    start () {}
    onShown(level,p)
    {
        //给钻石
        p = Math.min(p,1);
        let diamond = Math.floor(Math.max(30 * p,10))
        this.baseDiamond = diamond;
        this.diamondLabel.string = diamond.toString();
        this.levelLabel.string = LocalizationManager.translateFormatted("level_label_format", level.toString());

        if(Math.random() > 0.7)
        {
            this.mult = g.randomInt(3,6)
            this.btnLabel.string = LocalizationManager.translateFormatted("levelup_button_multiplier", this.mult.toString());
        }else{
            this.btnLabel.string = LocalizationManager.translate("levelup_button_double");
            this.mult = 2
        }
        this.tipLabel.string = LocalizationManager.translateFormatted("levelup_tip_message", this.btnLabel.string);
    }

    click_get()
    {
        UserInfo.addDiamond(this.baseDiamond);
        UserInfo.save();
        this.getComponent(View).hide()
    }

    share_suc()
    {
        UserInfo.addDiamond(this.baseDiamond*this.mult);
        UserInfo.save();
        this.getComponent(View).hide()
    }

    click_getex()
    {
        let choise = UserInfo.getChoice(ChoiceType.Levelup);
        if(choise == 1)
        {
            Platform.share(this.share_suc,this);
        }else if(choise == 0)
        {
            this.share_suc();
        }else{
            //video
            Platform.watch_video(this.share_suc,this)
        }
        
    }
}