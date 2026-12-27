# 图鉴图片审核记录

## 本次检查

对原有 1,811 张原图及对应缩略图进行了批量解码、尺寸、白边、缩略图一致性、文件重复和署名映射检查，并使用 Windows OCR 辅助检查。按地区抽看了 304 张图，另核对了来源与面额出现疑点的项目。

- 补入日本 2,000 日元 D 系列，来源为 Wikimedia Commons，发行面额依据日本银行资料。
- 将非流通工艺品移出标准图鉴。个人条目可通过私人条目文件合并到已连接的同步空间。
- 阿曼 0.1 里亚尔对应 100 拜萨。苏里南 2.5 元对应 2½ 元纸币。来源页面的数字路径可能省略单位换算或分数，署名记录中补充了核对链接。
- 阿鲁巴竖版纸币和部分其他竖版系列在界面中按阅读方向显示。源图保持完整。
- 越南 100 盾纪念钞单独标注为纪念钞。其发行情况见核对链接。

## 复查

在项目根目录执行 `npm run check`。检查包括图片格式与尺寸、缩略图、面额与署名映射、重复路径，以及下列发行机构资料中的面额下限。

- [日本银行](https://www.boj.or.jp/en/note_tfjgs/note/valid/issue.htm)
- [美国联邦储备委员会](https://www.federalreserve.gov/faqs/currency_12600.htm)
- [欧洲央行](https://www.ecb.europa.eu/euro/banknotes/current/html/index.en.html)
- [阿鲁巴中央银行](https://www.cbaruba.org/notes-and-coins-2019-banknotes/)
- [巴巴多斯中央银行](https://www.centralbank.org.bb/banknotes/2022-series-1)
- [日本 2,000 日元图像及许可说明](https://commons.wikimedia.org/wiki/File:2000_yen_banknote_(Series_D),_obverse.png)

## 审核范围与待办

OCR 对非拉丁文字、弱对比文字和防伪图案的识别有限。批量检查和抽看无法证明所有图片的版别、真伪与所有面额均已核实。其余地区仍需逐一对照发行机构目录，尤其是新版发行和停用状态。

公开网页图片的来源记录不等于取得再发布许可。现有资料中大部分图片的授权范围尚未确认，发布前应逐项核对发行机构的复制规则及图片权利，优先换用许可明确的图片。参考 [英格兰银行的图片使用条件](https://www.bankofengland.co.uk/banknotes/using-images-of-banknotes)。项目代码的 MIT 许可不自动覆盖第三方图片。
