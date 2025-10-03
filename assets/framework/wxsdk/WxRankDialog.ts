import Platform from "../Platform";
import View from "../plugin_boosts/ui/View";
import Signal from "../plugin_boosts/misc/Signal";
import { UserInfo } from "../../Game/Scripts/Info";

const { ccclass } = cc._decorator;

type RankingApiItem = {
    rank?: number | string;
    name?: string;
    level?: number | string;
};

type RankingRow = {
    rank: number;
    name: string;
    level: number;
    isSelf?: boolean;
};

type DisplayRow = {
    rank: string;
    name: string;
    level: string;
    highlight: boolean;
    isHeader: boolean;
};

@ccclass
export default class WxRankDialog extends cc.Component {

    private static readonly RANKING_ENDPOINT = "https://5d820f171c8ff70014ef438d.mockapi.io/1/ranking-list";

    closeSignal = new Signal();

    private initialized = false;
    private scrollView: cc.ScrollView = null;
    private contentNode: cc.Node = null;
    private itemTemplate: cc.Node = null;
    private itemHeight = 0;
    private itemSpacing = -80;
    private headerTexts = {
        rank: "Rank",
        level: "Level",
        name: "Name",
    };
    private defaultLabelColor: cc.Color = cc.color(0, 0, 0, 255);
    private readonly selfHighlightColor: cc.Color = cc.color(198, 73, 156, 255);
    private isLoading = false;
    private headerFontSize = 36;
    private rowFontSize = 32;
    private headerOffsetY = 25;

    onLoad() {
        this.tryInitialize();
    }

    onShown(callback?, target?) {
        this.closeSignal.on(callback, target);
        this.tryInitialize();
        this.refreshRanking();
    }

    private tryInitialize() {
        if (this.initialized) {
            return;
        }

        const scrollViewNode = cc.find("frame3/ScrollView", this.node);
        if (!cc.isValid(scrollViewNode)) {
            cc.warn("[WxRankDialog] ScrollView node not found.");
            return;
        }

        this.scrollView = scrollViewNode.getComponent(cc.ScrollView);
        if (!this.scrollView) {
            cc.warn("[WxRankDialog] ScrollView component missing.");
            return;
        }

        this.contentNode = this.scrollView.content;
        if (!this.contentNode) {
            cc.warn("[WxRankDialog] ScrollView content missing.");
            return;
        }

        this.captureHeaderTexts();
        this.prepareTemplate();

        if (!this.itemTemplate) {
            return;
        }

        this.initialized = true;
    }

    private prepareTemplate() {
        const templateNode = cc.find("frame3/ScrollView/view/rank_list", this.node);
        if (!cc.isValid(templateNode)) {
            cc.warn("[WxRankDialog] rank_list template not found.");
            return;
        }

        this.itemTemplate = templateNode;
        this.itemTemplate.active = false;
        this.itemTemplate.removeFromParent(false);

        this.itemHeight = this.itemTemplate.height || this.itemTemplate.getBoundingBox().height || 80;

        const rankLabel = templateNode.getChildByName("rank")?.getComponent(cc.Label);
        if (rankLabel) {
            this.defaultLabelColor = rankLabel.node.color.clone();
        }
    }

    private captureHeaderTexts() {
        const candidates: Array<{ key: keyof typeof this.headerTexts; name: string }> = [
            { key: "rank", name: "labelRank" },
            { key: "level", name: "labelLevel" },
            { key: "name", name: "labelName" },
        ];

        candidates.forEach(item => {
            const child = this.contentNode.getChildByName(item.name);
            if (child) {
                const label = child.getComponent(cc.Label);
                if (label && label.string) {
                    this.headerTexts[item.key] = label.string;
                }
                child.removeFromParent();
                child.destroy();
            }
        });

        const layout = this.contentNode.getComponent(cc.Layout);
        if (layout) {
            layout.enabled = false;
            this.contentNode.height = Math.max(this.contentNode.height, this.scrollView.node.height);
        }
    }

    private refreshRanking() {
        if (!this.initialized || this.isLoading) {
            return;
        }

        this.isLoading = true;
        this.renderPlaceholder("Loading...");

        this.fetchRankingList()
            .then(apiRows => {
                const finalRows = this.buildRankingRows(apiRows);
                this.renderRanking(finalRows);
            })
            .catch(error => {
                cc.error("[WxRankDialog] Failed to load ranking data:", error);
                this.renderPlaceholder("Unable to load ranking");
            })
            .finally(() => {
                this.isLoading = false;
            });
    }

    private fetchRankingList(): Promise<RankingRow[]> {
        return this.requestJson<RankingApiItem[]>(WxRankDialog.RANKING_ENDPOINT).then(response => {
            if (!Array.isArray(response)) {
                throw new Error("Invalid ranking response format");
            }

            return response
                .filter(item => item)
                .map<RankingRow>(item => {
                    const level = Number(item.level);
                    const rank = Number(item.rank);
                    const name = (item.name || "").trim();
                    return {
                        level: Number.isFinite(level) ? level : 0,
                        rank: Number.isFinite(rank) ? rank : 0,
                        name: name || "Unknown",
                    };
                });
        });
    }

    private requestJson<T>(url: string): Promise<T> {
        return new Promise((resolve, reject) => {
            const xhr = cc.loader.getXMLHttpRequest();
            xhr.onreadystatechange = () => {
                if (xhr.readyState === 4) {
                    if (xhr.status >= 200 && xhr.status < 300) {
                        try {
                            resolve(JSON.parse(xhr.responseText));
                        } catch (parseError) {
                            reject(parseError);
                        }
                    } else {
                        reject(new Error(`HTTP ${xhr.status}`));
                    }
                }
            };
            xhr.onerror = () => reject(new Error("Network error"));
            xhr.ontimeout = () => reject(new Error("Request timeout"));
            xhr.open("GET", url, true);
            if (cc.sys.isNative) {
                xhr.setRequestHeader("Accept-Encoding", "gzip,deflate");
            }
            xhr.timeout = 5000;
            xhr.send();
        });
    }

    private buildRankingRows(apiRows: RankingRow[]): RankingRow[] {
        const sanitized = apiRows
            .filter(item => item && Number.isFinite(item.level))
            .map<RankingRow>(item => ({
                rank: item.rank || 0,
                level: item.level,
                name: item.name || "Unknown",
            }));

        const playerLevel = typeof UserInfo.level === "number" ? UserInfo.level : 0;
        const playerName = (Platform.getNick && Platform.getNick()) || "Me";

        const existingIndex = sanitized.findIndex(entry => entry.name === playerName);
        if (existingIndex >= 0) {
            sanitized[existingIndex].isSelf = true;
            sanitized[existingIndex].level = Math.max(sanitized[existingIndex].level, playerLevel);
        } else {
            sanitized.push({
                rank: 0,
                name: playerName,
                level: playerLevel,
                isSelf: true,
            });
        }

        sanitized.sort((a, b) => {
            if (b.level !== a.level) {
                return b.level - a.level;
            }
            if (a.name !== b.name) {
                return a.name.localeCompare(b.name);
            }
            return a.rank - b.rank;
        });

        sanitized.forEach((entry, index) => {
            entry.rank = index + 1;
        });

        const selfEntry = sanitized.find(entry => entry.isSelf);
        const qualifies = !!(selfEntry && selfEntry.rank <= 10);

        const result = qualifies
            ? sanitized.slice(0, Math.min(10, sanitized.length))
            : sanitized.filter(entry => !entry.isSelf).slice(0, Math.min(10, sanitized.length));

        return result;
    }

    private renderRanking(rows: RankingRow[]) {
        const displayRows: DisplayRow[] = [
            {
                rank: this.headerTexts.rank,
                level: this.headerTexts.level,
                name: this.headerTexts.name,
                highlight: false,
                isHeader: true,
            },
            ...rows.map<DisplayRow>(row => ({
                rank: "    " + row.rank.toString(),
                level: "       " + row.level.toString(),
                name: "     " + row.name,
                highlight: !!row.isSelf,
                isHeader: false,
            })),
        ];

        this.renderRows(displayRows);
    }

    private renderPlaceholder(message: string) {
        const placeholderRows: DisplayRow[] = [
            {
                rank: this.headerTexts.rank,
                level: this.headerTexts.level,
                name: this.headerTexts.name,
                highlight: false,
                isHeader: true,
            },
            {
                rank: "",
                level: "",
                name: message,
                highlight: false,
                isHeader: false,
            },
        ];

        this.renderRows(placeholderRows);
    }

    private renderRows(rows: DisplayRow[]) {
        if (!this.itemTemplate || !this.contentNode) {
            return;
        }

        this.contentNode.removeAllChildren();
        if (!rows.length) {
            this.contentNode.height = this.scrollView ? this.scrollView.node.height : this.contentNode.height;
            return;
        }

        const totalHeight = rows.length * this.itemHeight + Math.max(0, rows.length - 1) * this.itemSpacing;
        const minHeight = this.scrollView ? this.scrollView.node.height : totalHeight;
        this.contentNode.height = Math.max(totalHeight, minHeight);

        rows.forEach((row, index) => {
            const instance = cc.instantiate(this.itemTemplate);
            instance.active = true;
            instance.x = 0;
            let positionY = -(
                this.itemHeight * 0.5 +
                index * (this.itemHeight + this.itemSpacing)
            );
            if (row.isHeader) {
                positionY += this.headerOffsetY;
            }
            instance.y = positionY;

            const rankLabel = instance.getChildByName("rank")?.getComponent(cc.Label);
            const levelLabel = instance.getChildByName("level")?.getComponent(cc.Label);
            const nameLabel = instance.getChildByName("name")?.getComponent(cc.Label);

            const fontSize = row.isHeader ? this.headerFontSize : this.rowFontSize;
            const labels = [rankLabel, levelLabel, nameLabel];

            if (rankLabel) {
                rankLabel.string = row.rank;
                rankLabel.fontSize = fontSize;
                rankLabel.lineHeight = fontSize;
            }
            if (levelLabel) {
                levelLabel.string = row.level;
                levelLabel.fontSize = fontSize;
                levelLabel.lineHeight = fontSize;
            }
            if (nameLabel) {
                nameLabel.string = row.name;
                nameLabel.fontSize = fontSize;
                nameLabel.lineHeight = fontSize;
            }

            const targetColor = row.highlight ? this.selfHighlightColor : this.defaultLabelColor;
            labels.forEach(label => {
                if (label) {
                    label.node.color = targetColor;
                    label.verticalAlign = cc.Label.VerticalAlign.CENTER;
                }
            });

            this.contentNode.addChild(instance);
        });

        if (this.scrollView) {
            this.scrollView.scrollToTop(0.1, false);
        }
    }

    click_close() {
        Platform.hideRank();
        const view = this.getComponent(View);
        view && view.hide();
        this.closeSignal.fire();
    }
}
