/*
 * NoteDex · 内置图鉴数据
 * 范围：各国家和地区「当前流通」的纸币面额（只按面额算，不区分年份/签名版别）。
 * 说明：
 *  - 纪念钞、已停止流通的旧版不计入。
 *  - 少见 / 限量发行的面额标 rare: true，仍计入图鉴，只在卡片上提示。
 *  - 所有条目都可以在应用里自行增删改；数据仅供参考，以发行机构公布为准。
 *  - color 只是卡片插画的配色（近似该面额的主色调），不是纸币照片。
 */
window.NOTEDEX_DATA = {
  version: 1,
  countries: [
    {
      id: "VN", name: "越南", en: "VIETNAM", cur: "越南盾", code: "VND", symbol: "₫", tint: "#3fbf8a",
      note: "9 面额 · 10,000 以上为聚合物钞",
      notes: [
        { id: "1000",   value: 1000,   label: "1,000",   mat: "纸",     color: "#8a7a5c" },
        { id: "2000",   value: 2000,   label: "2,000",   mat: "纸",     color: "#a3744f" },
        { id: "5000",   value: 5000,   label: "5,000",   mat: "纸",     color: "#5f7f99" },
        { id: "10000",  value: 10000,  label: "10,000",  mat: "聚合物", color: "#b08a3e" },
        { id: "20000",  value: 20000,  label: "20,000",  mat: "聚合物", color: "#4f6fb5" },
        { id: "50000",  value: 50000,  label: "50,000",  mat: "聚合物", color: "#c76f8a" },
        { id: "100000", value: 100000, label: "100,000", mat: "聚合物", color: "#4f9a6a" },
        { id: "200000", value: 200000, label: "200,000", mat: "聚合物", color: "#a8574a" },
        { id: "500000", value: 500000, label: "500,000", mat: "聚合物", color: "#2f8f8f" }
      ]
    },
    {
      id: "LA", name: "老挝", en: "LAOS", cur: "老挝基普", code: "LAK", symbol: "₭", tint: "#e0a84a",
      note: "8 面额 · 500 基普为最小面额",
      notes: [
        { id: "500",    value: 500,    label: "500",     mat: "纸", color: "#a87050", rare: true },
        { id: "1000",   value: 1000,   label: "1,000",   mat: "纸", color: "#4f7fb5" },
        { id: "2000",   value: 2000,   label: "2,000",   mat: "纸", color: "#7fa05a" },
        { id: "5000",   value: 5000,   label: "5,000",   mat: "纸", color: "#b08f4a" },
        { id: "10000",  value: 10000,  label: "10,000",  mat: "纸", color: "#5a9a7a" },
        { id: "20000",  value: 20000,  label: "20,000",  mat: "纸", color: "#b85a4a" },
        { id: "50000",  value: 50000,  label: "50,000",  mat: "纸", color: "#b06f8a" },
        { id: "100000", value: 100000, label: "100,000", mat: "纸", color: "#4a8aa8" }
      ]
    },
    {
      id: "KH", name: "柬埔寨", en: "CAMBODIA", cur: "柬埔寨瑞尔", code: "KHR", symbol: "៛", tint: "#e07a5f",
      note: "11 面额 · 50 与 200,000 瑞尔少见；15,000 / 30,000 / 100,000 为纪念钞不计",
      notes: [
        { id: "50",     value: 50,     label: "50",      mat: "纸", color: "#8a7a5c", rare: true },
        { id: "100",    value: 100,    label: "100",     mat: "纸", color: "#5a8f6a" },
        { id: "200",    value: 200,    label: "200",     mat: "纸", color: "#b06a4a" },
        { id: "500",    value: 500,    label: "500",     mat: "纸", color: "#b08a4a" },
        { id: "1000",   value: 1000,   label: "1,000",   mat: "纸", color: "#5a6fb0" },
        { id: "2000",   value: 2000,   label: "2,000",   mat: "纸", color: "#7a8a5a" },
        { id: "5000",   value: 5000,   label: "5,000",   mat: "纸", color: "#a85a6a" },
        { id: "10000",  value: 10000,  label: "10,000",  mat: "纸", color: "#4a8f8a" },
        { id: "20000",  value: 20000,  label: "20,000",  mat: "纸", color: "#8a5fa8" },
        { id: "50000",  value: 50000,  label: "50,000",  mat: "纸", color: "#b06a8a" },
        { id: "200000", value: 200000, label: "200,000", mat: "纸", color: "#4f7f9a", rare: true }
      ]
    },
    {
      id: "MM", name: "缅甸", en: "MYANMAR", cur: "缅甸元", code: "MMK", symbol: "K", tint: "#c9a24b",
      note: "8 面额 · 20,000 为限量发行",
      notes: [
        { id: "50",    value: 50,    label: "50",     mat: "纸", color: "#8a6a4a" },
        { id: "100",   value: 100,   label: "100",    mat: "纸", color: "#7a8a5a" },
        { id: "200",   value: 200,   label: "200",    mat: "纸", color: "#a07a4a" },
        { id: "500",   value: 500,   label: "500",    mat: "纸", color: "#a85a5a" },
        { id: "1000",  value: 1000,  label: "1,000",  mat: "纸", color: "#5a6fa8" },
        { id: "5000",  value: 5000,  label: "5,000",  mat: "纸", color: "#6a8a6a" },
        { id: "10000", value: 10000, label: "10,000", mat: "纸", color: "#8a6a8a" },
        { id: "20000", value: 20000, label: "20,000", mat: "纸", color: "#4f8a7a", rare: true }
      ]
    },
    {
      id: "TH", name: "泰国", en: "THAILAND", cur: "泰铢", code: "THB", symbol: "฿", tint: "#5a9ad9",
      note: "5 面额",
      notes: [
        { id: "20",   value: 20,   label: "20",   color: "#5aa05a" },
        { id: "50",   value: 50,   label: "50",   color: "#4f7ab0" },
        { id: "100",  value: 100,  label: "100",  color: "#c05a6a" },
        { id: "500",  value: 500,  label: "500",  color: "#8a5aa8" },
        { id: "1000", value: 1000, label: "1,000", color: "#8a7a5a" }
      ]
    },
    {
      id: "MY", name: "马来西亚", en: "MALAYSIA", cur: "林吉特", code: "MYR", symbol: "RM", tint: "#d9a84a",
      note: "6 面额 · 现行系列为聚合物钞",
      notes: [
        { id: "1",   value: 1,   label: "1",   mat: "聚合物", color: "#4f7ab0" },
        { id: "5",   value: 5,   label: "5",   mat: "聚合物", color: "#5aa06a" },
        { id: "10",  value: 10,  label: "10",  mat: "聚合物", color: "#b85a5a" },
        { id: "20",  value: 20,  label: "20",  mat: "聚合物", color: "#c08a3a" },
        { id: "50",  value: 50,  label: "50",  mat: "聚合物", color: "#4a9a8a" },
        { id: "100", value: 100, label: "100", mat: "聚合物", color: "#8a5aa0" }
      ]
    },
    {
      id: "ID", name: "印度尼西亚", en: "INDONESIA", cur: "印尼盾", code: "IDR", symbol: "Rp", tint: "#d9685a",
      note: "7 面额",
      notes: [
        { id: "1000",   value: 1000,   label: "1,000",   color: "#8a9a4a" },
        { id: "2000",   value: 2000,   label: "2,000",   color: "#a08a5a" },
        { id: "5000",   value: 5000,   label: "5,000",   color: "#a87a4a" },
        { id: "10000",  value: 10000,  label: "10,000",  color: "#7a5aa0" },
        { id: "20000",  value: 20000,  label: "20,000",  color: "#4a8a6a" },
        { id: "50000",  value: 50000,  label: "50,000",  color: "#4a7ab0" },
        { id: "100000", value: 100000, label: "100,000", color: "#b85a6a" }
      ]
    },
    {
      id: "PH", name: "菲律宾", en: "PHILIPPINES", cur: "菲律宾比索", code: "PHP", symbol: "₱", tint: "#4f8fe0",
      note: "5 面额 · 部分面额纸钞与聚合物钞并行，只按面额算",
      notes: [
        { id: "20",   value: 20,   label: "20",    color: "#c08a3a" },
        { id: "50",   value: 50,   label: "50",    color: "#b06a4a" },
        { id: "100",  value: 100,  label: "100",   color: "#7a5aa8" },
        { id: "500",  value: 500,  label: "500",   color: "#3a8a8a" },
        { id: "1000", value: 1000, label: "1,000", color: "#4a7ab0" }
      ]
    },
    {
      id: "SG", name: "新加坡", en: "SINGAPORE", cur: "新加坡元", code: "SGD", symbol: "S$", tint: "#e06a6a",
      note: "6 面额",
      notes: [
        { id: "2",    value: 2,    label: "2",     color: "#8a5aa0" },
        { id: "5",    value: 5,    label: "5",     color: "#5aa06a" },
        { id: "10",   value: 10,   label: "10",    color: "#b85a6a" },
        { id: "50",   value: 50,   label: "50",    color: "#4a8a9a" },
        { id: "100",  value: 100,  label: "100",   color: "#b08a4a" },
        { id: "1000", value: 1000, label: "1,000", color: "#8a6a4a" }
      ]
    },
    {
      id: "BN", name: "文莱", en: "BRUNEI", cur: "文莱元", code: "BND", symbol: "B$", tint: "#e0c04a",
      note: "7 面额 · 10,000 元已停止发行，不计",
      notes: [
        { id: "1",    value: 1,    label: "1",     color: "#4f7ab0" },
        { id: "5",    value: 5,    label: "5",     color: "#5a8a6a" },
        { id: "10",   value: 10,   label: "10",    color: "#b85a6a" },
        { id: "50",   value: 50,   label: "50",    color: "#8a5aa0" },
        { id: "100",  value: 100,  label: "100",   color: "#b08a4a" },
        { id: "500",  value: 500,  label: "500",   color: "#4a9a8a" },
        { id: "1000", value: 1000, label: "1,000", color: "#a05a5a" }
      ]
    },
    {
      id: "CN", name: "中国", en: "CHINA", cur: "人民币", code: "CNY", symbol: "¥", tint: "#d95a5a",
      note: "6 面额（元）· 5 角 / 1 角辅币不计",
      notes: [
        { id: "1",   value: 1,   label: "1",   color: "#7a9a6a" },
        { id: "5",   value: 5,   label: "5",   color: "#8a5aa0" },
        { id: "10",  value: 10,  label: "10",  color: "#4a8ab0" },
        { id: "20",  value: 20,  label: "20",  color: "#b07a4a" },
        { id: "50",  value: 50,  label: "50",  color: "#4a9a6a" },
        { id: "100", value: 100, label: "100", color: "#c05a6a" }
      ]
    },
    {
      id: "HK", name: "香港", en: "HONG KONG", cur: "港元", code: "HKD", symbol: "HK$", tint: "#b57ae0",
      note: "16 张 · 10 元（政府）+ 汇丰 / 中银 / 渣打各 5 面额",
      notes: [
        { id: "10-gov",    value: 10,   label: "10",    issuer: "政府", mat: "聚合物", color: "#8a5ab0" },
        { id: "20-hsbc",   value: 20,   label: "20",    issuer: "汇丰", color: "#b85a5a" },
        { id: "20-boc",    value: 20,   label: "20",    issuer: "中银", color: "#b85a5a" },
        { id: "20-sc",     value: 20,   label: "20",    issuer: "渣打", color: "#8a5a9a" },
        { id: "50-hsbc",   value: 50,   label: "50",    issuer: "汇丰", color: "#5aa06a" },
        { id: "50-boc",    value: 50,   label: "50",    issuer: "中银", color: "#4a9a8a" },
        { id: "50-sc",     value: 50,   label: "50",    issuer: "渣打", color: "#4a8a8a" },
        { id: "100-hsbc",  value: 100,  label: "100",   issuer: "汇丰", color: "#b85a6a" },
        { id: "100-boc",   value: 100,  label: "100",   issuer: "中银", color: "#b06a4a" },
        { id: "100-sc",    value: 100,  label: "100",   issuer: "渣打", color: "#8a5a6a" },
        { id: "500-hsbc",  value: 500,  label: "500",   issuer: "汇丰", color: "#8a6a4a" },
        { id: "500-boc",   value: 500,  label: "500",   issuer: "中银", color: "#8a6a4a" },
        { id: "500-sc",    value: 500,  label: "500",   issuer: "渣打", color: "#a87a4a" },
        { id: "1000-hsbc", value: 1000, label: "1,000", issuer: "汇丰", color: "#c08a3a" },
        { id: "1000-boc",  value: 1000, label: "1,000", issuer: "中银", color: "#c08a3a" },
        { id: "1000-sc",   value: 1000, label: "1,000", issuer: "渣打", color: "#b89a4a" }
      ]
    },
    {
      id: "MO", name: "澳门", en: "MACAO", cur: "澳门元", code: "MOP", symbol: "MOP$", tint: "#4fc0a0",
      note: "12 张 · 大西洋银行 / 中国银行各 6 面额",
      notes: [
        { id: "10-bnu",   value: 10,   label: "10",    issuer: "大西洋银行", color: "#8a6a8a" },
        { id: "10-boc",   value: 10,   label: "10",    issuer: "中国银行",   color: "#8a6a8a" },
        { id: "20-bnu",   value: 20,   label: "20",    issuer: "大西洋银行", color: "#b06a5a" },
        { id: "20-boc",   value: 20,   label: "20",    issuer: "中国银行",   color: "#b06a5a" },
        { id: "50-bnu",   value: 50,   label: "50",    issuer: "大西洋银行", color: "#5a8a6a" },
        { id: "50-boc",   value: 50,   label: "50",    issuer: "中国银行",   color: "#5a8a6a" },
        { id: "100-boc",  value: 100,  label: "100",   issuer: "中国银行",   color: "#5a8aa8" },
        { id: "100-bnu",  value: 100,  label: "100",   issuer: "大西洋银行", color: "#5a8aa8" },
        { id: "500-bnu",  value: 500,  label: "500",   issuer: "大西洋银行", color: "#8a7a4a" },
        { id: "500-boc",  value: 500,  label: "500",   issuer: "中国银行",   color: "#8a7a4a" },
        { id: "1000-bnu", value: 1000, label: "1,000", issuer: "大西洋银行", color: "#b08a4a" },
        { id: "1000-boc", value: 1000, label: "1,000", issuer: "中国银行",   color: "#b08a4a" }
      ]
    },
    {
      id: "TW", name: "台湾", en: "TAIWAN", cur: "新台币", code: "TWD", symbol: "NT$", tint: "#5a9ae0",
      note: "5 面额 · 200 / 2,000 少见",
      notes: [
        { id: "100",  value: 100,  label: "100",   color: "#b85a6a" },
        { id: "200",  value: 200,  label: "200",   color: "#7a9a5a", rare: true },
        { id: "500",  value: 500,  label: "500",   color: "#8a6a4a" },
        { id: "1000", value: 1000, label: "1,000", color: "#4a7ab0" },
        { id: "2000", value: 2000, label: "2,000", color: "#7a5aa0", rare: true }
      ]
    }
  ]
};
