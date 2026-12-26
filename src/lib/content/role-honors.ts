import { zhTW } from '$lib/i18n/messages/zh-TW';

interface Honor {
	title: string;
	comment: string;
	seal: string;
}

// 伺服器產生的頁面標題與結構化資料固定使用繁中；畫面上的榮譽文字由元件從字典讀取。
export const roleHonors: Record<string, Honor> = zhTW.honors.roles;
