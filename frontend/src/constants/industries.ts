export const industryGroups = [
  {
    label: "水産・農林業",
    industries: [{ code: "0050", label: "水産・農林業", color: "#8DAA91" }],
  },
  {
    label: "鉱業",
    industries: [{ code: "1050", label: "鉱業", color: "#8C6D31" }],
  },
  {
    label: "建設業",
    industries: [{ code: "2050", label: "建設業", color: "#7A8B25" }],
  },
  {
    label: "製造業",
    industries: [
      { code: "3050", label: "食料品", color: "#17BECF" },
      { code: "3100", label: "繊維製品", color: "#9467BD" },
      { code: "3150", label: "パルプ・紙", color: "#66A61E" },
      { code: "3200", label: "化学", color: "#B2182B" },
      { code: "3250", label: "医薬品", color: "#FF7F0E" },
      { code: "3300", label: "石油・石炭製品", color: "#6BAED6" },
      { code: "3350", label: "ゴム製品", color: "#BC80BD" },
      { code: "3400", label: "ガラス・土石製品", color: "#A6761D" },
      { code: "3450", label: "鉄鋼", color: "#1F78B4" },
      { code: "3500", label: "非鉄金属", color: "#FB8072" },
      { code: "3550", label: "金属製品", color: "#4E79A7" },
      { code: "3600", label: "機械", color: "#6A3D9A" },
      { code: "3650", label: "電気機器", color: "#E69F00" },
      { code: "3700", label: "輸送用機器", color: "#1B9E77" },
      { code: "3750", label: "精密機器", color: "#E7298A" },
      { code: "3800", label: "その他製品", color: "#E377C2" },
    ],
  },
  {
    label: "電気・ガス業",
    industries: [{ code: "4050", label: "電気・ガス業", color: "#607D8B" }],
  },
  {
    label: "運輸・情報通信業",
    industries: [
      { code: "5050", label: "陸運業", color: "#D95F02" },
      { code: "5100", label: "海運業", color: "#A6D854" },
      { code: "5150", label: "空運業", color: "#B3A2D1" },
      { code: "5200", label: "倉庫・運輸関連業", color: "#C44E52" },
      { code: "5250", label: "情報・通信業", color: "#0072B2" },
    ],
  },
  {
    label: "商業",
    industries: [
      { code: "6050", label: "卸売業", color: "#CC79A7" },
      { code: "6100", label: "小売業", color: "#009E73" },
    ],
  },
  {
    label: "金融・保険業",
    industries: [
      { code: "7050", label: "銀行業", color: "#332288" },
      { code: "7100", label: "証券、商品先物取引業", color: "#E41A1C" },
      { code: "7150", label: "保険業", color: "#7CAE00" },
      { code: "7200", label: "その他金融業", color: "#E6AB02" },
    ],
  },
  {
    label: "不動産業",
    industries: [{ code: "8050", label: "不動産業", color: "#8C564B" }],
  },
  {
    label: "サービス業",
    industries: [{ code: "9050", label: "サービス業", color: "#D55E00" }],
  },
] as const;

export type IndustryCode =
  (typeof industryGroups)[number]["industries"][number]["code"];

export const isIndustryCode = (value: string): value is IndustryCode =>
  industryGroups.some((group) =>
    group.industries.some((industry) => industry.code === value),
  );

type Industry = (typeof industryGroups)[number]["industries"][number];

export const industriesByName = new Map<string, Industry>(
  industryGroups.flatMap((group) =>
    group.industries.map((industry) => [industry.label, industry] as const),
  ),
);
