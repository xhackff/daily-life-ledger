# 雨中客日常台账 · 项目流程报告（0.2.2）

> 工程根：`/home/user/Doubao/chats/38456161185018370/daily-ledger-app`
> 报告日期：2026-12-28（Asia/Shanghai，UTC+8）
> 配套文档：`docs/CONTRACT.md`（冻结契约）、`docs/BUILD-REPORT.md`（构建打包事实）、`docs/USAGE-REPORT.md`（功能对照代码）、《雨中客日常台账-安卓安装与使用教程.md》。
> 说明：本报告记录需求确认、选型、骨架搭建、并行开发、0.2.0 增量、集成打包与验证的全过程；构建命令、产物大小、校验值以 `BUILD-REPORT.md` 为准，此处不重复堆砌命令。

## 1. 需求确认

### 1.1 目标

为安卓本地记录场景构建「雨中客日常台账」App，覆盖日结打卡、日常收支、小票 / 称重标签凭证、网购订单与取件码、血压 / 用药 / 喝水备忘、统计图表与 JSON 备份；数据默认只存本机，第一版不做账号与云端同步。

### 1.2 需求来源

- 需求文档：`产品思路-2026-12-28.md`。
- 地基阶段追加的 MVP 硬需求（适老化大字与高对比）：
  1. 全局默认大字版；设置提供 `标准 / 大 / 特大` 三档字号，`fontScale: 'standard' | 'large' | 'xlarge'`，默认 `'large'`；切换即时生效并持久化，重启保持。
  2. 根字号 rem + 控件尺寸 token 全局联动；按钮、输入框、卡片、底部导航、弹窗、状态提示、图表标签随档放大；触控目标尽量 ≥48px。
  3. 金额、取件码、血压 / 心率、喝水量等关键数字大号粗体 `tabular-nums`；状态不能只靠颜色，须同时有文字 / 图标。
  4. 新增设置页路由 `/settings`（不占底部标签，由今日 / 统计页头部齿轮进入），含字号三档、大字号说明、备份 / 恢复入口、关于与版本；字号切换必须真实生效。
  5. `CONTRACT.md` 写清 `fontScale` 字段与默认值、`data-font-scale` 挂载位置、字号 / 间距 / 控件尺寸 CSS 变量名与三档取值、UI 组件最小高度约定、图表字号跟随方式、各功能页适老检查清单。
- **0.2.0 增量需求**：
  1. 保存前本地疑似重复记账提醒：同图 / 同条码 / 30 分钟内同商家同金额同分类等指纹命中时弹出大字确认框，提供查看已有记录、返回修改、仍要保存三个动作；金额相同不单独判定。
  2. 输入框手写 / 语音现状审计：确认应用内未实现独立麦克风语音转文字；系统键盘手写、语音输入与粘贴可由用户在表单中使用；方言与离线语音能力受机型和网络限制。

### 1.3 明确边界（需求阶段冻结）

- 不做账号、云端同步、多设备同步；不接入云端 OCR / 视觉识别密钥；不登录购物平台、不自动抓单。
- 健康记录仅为个人备忘，不构成医疗诊断。
- 系统通知、分享跳转、文件选择、识别效果与图表渲染需安卓真机验证；Web 环境安全降级。

## 2. 技术选型与复用

### 2.1 选型与版本（实测安装）

| 类别 | 选型 | 版本 |
| --- | --- | --- |
| 框架 | React / React DOM | 19.3.1 |
| 构建 | Vite | 8.4.6 |
| 语言 | TypeScript | 5.9.3 |
| 样式 | Tailwind CSS | 4.3.5（CSS 变量 token） |
| 路由 | react-router-dom | 7.18.8（HashRouter，兼容 WebView） |
| 图表 | recharts | 2.15.4 |
| 图标 | lucide-react | 1.96.0 |
| 日期 | date-fns | 4.4.0 |
| 提示 | sonner | 2.0.8 |
| 原生容器 | Capacitor core / cli / android | 6.2.4（锁定 6，未升 7；7 需 Java 21） |
| 原生插件 | camera / filesystem / local-notifications / share | 6.1.3 / 6.0.4 / 6.1.3 / 6.0.4 |
| 条码解码 | @zxing/library | 0.21.3 |
| OCR | tesseract.js | 5.1.1 |
| 硬件返回 | @capacitor/app | 6.0.3（Capacitor 6 大版本；0.2.1 新增） |

### 2.2 复用原则

- 参考同目录既有工程 `yixun-food-record` 的 React + Vite + TS + Tailwind 4 + Capacitor 6 工程结构与打包流程；**不复用其业务代码与数据**。
- Capacitor 锁定 6.2.4；Gradle 8.9、JDK 17、Android SDK platform 34 / build-tools 34.0.0。
- 图表优先 recharts，未引入 echarts。

## 3. 工程骨架、数据层与冻结契约

### 3.1 目录骨架（`src/`）

```
src/
├── App.tsx                     # HashRouter + 路由表
├── main.tsx                    # Provider、Toaster、挂载入口
├── index.css                   # 主题色 + 三档字号 / 尺寸 token
├── types/index.ts              # 实体类型与枚举（冻结）
├── lib/
│   ├── db.ts                   # IndexedDB 读写、导出 / 导入 / 清空 / 体积估算
│   ├── format.ts               # 金额、日期、工时、掩码、分类常量
│   ├── duplicate.ts            # 0.2.0 本地疑似重复记账纯函数检测
│   ├── ids.ts                  # 本地唯一 id
│   ├── services.ts             # 拍照压缩、分享、备份、本地通知封装
│   └── utils.ts                # cn() 类名合并
├── store/AppContext.tsx        # useApp 全局状态与持久化
├── components/
│   ├── layout/AppLayout.tsx    # 头部 + Outlet + 设置齿轮入口
│   ├── layout/BottomNav.tsx    # 六个底部标签
│   └── ui/                     # 大控件组件（按钮、卡片、表单、弹窗、掩码等）
└── pages/                      # 业务页面（见第 4 节分工）
```

### 3.2 数据层

- IndexedDB 数据库 `daily-ledger-db`，仓库 `state`，文档 key `daily-ledger-state-v1`，结构版本 `SCHEMA_VERSION = 1`。
- 单文档保存七个集合：`workCheckins`、`transactions`、`orders`、`healthBP`、`medications`、`medLogs`、`waterLogs`，外加 `settings` 与 `meta`。
- 持久化 300ms 防抖；导入校验七个集合必须为数组，`settings.fontScale` 非法回退 `large`。
- 图片统一为压缩 JPEG dataURL（长边 ≤1280，质量 0.8），不把本地文件路径作为唯一引用。

### 3.3 全局状态契约

`useApp()` 返回 `state / setState / upsert / remove / getById / updateSettings / setFontScale / importState / resetAll / storageEstimate / loaded`。新增记录走 `genId()` + `nowStamps()` + `upsert`；页面不手动调用保存。

### 3.4 冻结契约

`docs/CONTRACT.md` 记录：技术栈版本、目录与路由归属、实体字段、Context 方法签名、原生服务限制、UI 组件 Props、适老化 token 取值表、图表字号跟随约定、适老检查清单与边界。并行开发阶段不得擅自修改共享类型、Context 签名、路由路径与设计 token。

### 3.5 路由表

| 路径 | 页面 | 底部标签 | 归属 |
| --- | --- | --- | --- |
| `/today` | TodayPage | 今日 | A |
| `/ledger` | LedgerPage | 账本 | A |
| `/orders` | OrdersPage | 订单 | B |
| `/capture` | CapturePage | 拍照 | A |
| `/health` | HealthPage | 健康 | C |
| `/stats` | StatsPage | 统计 | C |
| `/settings` | SettingsPage | 不占底部导航；头部齿轮进入 | 共享 |
| `*` | 重定向 `/today` | — | — |

## 4. 并行开发分工与文件清单

### 4.1 A 组：今日 / 账本 / 拍照

| 文件 | 职责 |
| --- | --- |
| `src/pages/today/TodayPage.tsx` | 概览汇总、快捷操作、日结打卡列表、最近收支、待取件提醒 |
| `src/pages/today/components/CheckinFormSheet.tsx` | 日结打卡表单（班次、上下班时间、工时、金额、结算状态、支付方式、备注） |
| `src/pages/ledger/LedgerPage.tsx` | 筛选搜索、汇总、明细列表、凭证预览、编辑删除入口 |
| `src/pages/ledger/components/TxFormSheet.tsx` | 收支表单（方向、分类、金额、时间、商家、支付方式、凭证、关联打卡）；保存前接入重复检测 |
| `src/pages/ledger/components/DuplicateConfirmDialog.tsx` | 0.2.0 重复候选弹窗：查看已有记录 / 返回修改 / 仍要保存 |
| `src/pages/capture/CapturePage.tsx` | 拍照入口、通用商品 / 物体辅助、外部分享兜底、手动录入保存 |
| `src/pages/capture/components/ReceiptSheet.tsx` | 小票入账：商品明细增删改、总计、照片、条码与 OCR 留痕 |
| `src/pages/capture/components/WeighLabelSheet.tsx` | 称重标签：重量 / 单价 / 数量 / 总价、公式展示、可改总价 |
| `src/pages/capture/lib/recognition.ts` | zxing 图片解码、图片增强、tesseract OCR 封装、称重标签解析与计价公式 |

### 4.2 B 组：订单

| 文件 | 职责 |
| --- | --- |
| `src/pages/orders/OrdersPage.tsx` | 待取件卡片、筛选搜索、按状态分组列表、页面级取件状态操作 |
| `src/pages/orders/components/OrderCard.tsx` | 待取件大卡片：商品、取件码、驿站、时间、金额、一键已取件 |
| `src/pages/orders/components/OrderListItem.tsx` | 全部订单列表项：平台、商品、金额、状态文字 + 图标、掩码单号 / 取件码 |
| `src/pages/orders/components/OrderFormSheet.tsx` | 订单表单、截图凭证、支出关联（避免重复扣账）、取件提醒调度、删除订单与关联支出选项 |
| `src/pages/orders/components/statusMeta.ts` | 平台常量、状态标签 / 图标、时间格式与通知 id 哈希 |

### 4.3 C 组：健康 / 统计

| 文件 | 职责 |
| --- | --- |
| `src/pages/health/HealthPage.tsx` | 血压、用药、喝水卡片容器 |
| `src/pages/health/components/BpCard.tsx` | 血压记录新增 / 编辑 / 删除、等级提示、血压图表接入 |
| `src/pages/health/components/MedCard.tsx` | 药品与剂量、计划时间、服药打卡结果记录、提醒调度封装调用 |
| `src/pages/health/components/WaterCard.tsx` | 快捷 / 自定义饮水量、当日总量与目标进度、连续达标天数、目标设置 |
| `src/pages/health/components/useChartFs.ts` | 健康图表字号读取 `--chart-fs` 并监听档位变化 |
| `src/pages/stats/StatsPage.tsx` | 时间维度切换、汇总卡片、图表编排、本期小结、备份入口 |
| `src/pages/stats/components/aggregate.ts` | 收支 / 打卡 / 血压筛选与汇总计算 |
| `src/pages/stats/components/TrendChart.tsx` | 收入 / 支出 / 结余趋势折线 |
| `src/pages/stats/components/PieCard.tsx` | 支出 / 收入分类占比环形图 |
| `src/pages/stats/components/ExpenseBar.tsx` | 每日支出柱状对比 |
| `src/pages/stats/components/BpTrend.tsx` | 血压趋势图 |
| `src/pages/stats/components/BackupCard.tsx` | 统计页备份入口卡片 |
| `src/pages/stats/components/useChartFs.ts` | 统计图表字号跟随 |

### 4.4 共享：设置页与地基组件

| 文件 | 职责 |
| --- | --- |
| `src/pages/settings/SettingsPage.tsx` | 字号三档切换、备份 / 恢复 / 清空、关于与版本 |
| `src/components/ui/` | AppButton、Card、表单控件、Modal / Sheet、EmptyState、StatCard、BigMoney、MaskedText、ConfirmDialog |

## 5. 0.2.0 增量实现与取舍

### 5.1 防重复提醒

- **检测位置**：纯函数 `findDuplicateCandidates` 与图片指纹 `imageFingerprint` 放在 `src/lib/duplicate.ts`，不依赖 React / Context，便于后续单测。
- **指纹设计**：图片使用 dataURL 字节 SHA-256；条码使用去空格原文；相似指纹要求同方向、同日期、归一化商家、金额到分相等、同分类，并限制创建时间窗口 ≤30 分钟。
- **取舍说明**：
  - 金额相同不单独触发，避免误伤正常多笔消费。
  - 弹窗只提醒、不硬拦截；分次支付、代购等真实场景由用户点「仍要保存」完成。
  - pHash（感知哈希）本版未实现；当前无法识别重拍、裁剪、调光后的相似图片。
  - Transaction 实体没有订单号字段，交易层不做订单号指纹；订单防重复依赖 `countedAsExpense` 与 `linkedTxId` 关联支出。
  - 检测异常隔离为直接保存，不因为检测失败阻塞记账。

### 5.2 输入框手写 / 语音审计

- 代码审计结论：`src/` 内不存在麦克风录音、语音转文字或 SpeechRecognition 调用；应用内语音输入功能未实现。
- 现有表单文本字段（商家、商品、药品、备注等）为普通大输入框 / 多行备注框，可接收系统键盘输入、手写输入、语音转写文本与粘贴内容。
- 系统键盘能力由安卓机型与系统版本决定；方言识别、离线语音、键盘手写可用性需在目标真机复核。

### 5.3 0.2.1 修复条目（问题 → 修复 → 验证方式）

> 本轮在 0.2.0 基础上叠加设置页返回、称重 / 小票抽屉可用性与 OCR 状态如实化；未改包名 `com.daily.ledger`、数据库名与 `.gitignore`，未执行 git 写操作。验证为 typecheck + 生产构建 + 源码逻辑走查，未做真机测试。

#### 5.3.1 设置页无法返回

- **问题复现**：`/settings` 由 `AppLayout` 隐藏底部导航；`SettingsPage` 无返回按钮，也未注册硬件返回监听，选完字号后被困在设置页。
- **修复**：头部 `/settings` 替换为大号「← 返回」按钮（`goHome` 优先路由跳转、兜底改 hash）；页面底部 sticky「← 返回首页」按钮；`@capacitor/app@6.0.3` 注册 `backButton` 监听——设置页回首页，其他页 `canGoBack` 历史返回、否则 `exitApp()`；卸载移除监听，插件缺失整体兜底。字号切换只改 `data-font-scale` 与 Context，不重挂载路由。
- **验证方式**：`npm run typecheck` 0 错误；走查 `AppLayout.tsx`、`SettingsPage.tsx` 返回链路；硬件返回实际表现待真机验证。

#### 5.3.2 称重抽屉

- **问题复现**：保存禁用条件不透明；自动计算总价可能覆盖手填；纯条码场景无补全提示；取消 / 关闭可能丢失已填内容。
- **修复**：保存条件 `confirmedTotal !== null && confirmedTotal > 0`，无效时禁用 + 提示；`totalEdited` 保证手改总价不被回填覆盖；`barcodeOnly` 触发条码补全警示；`hasContent` 非空时取消 / 关闭先走「放弃这次填写？」确认框。
- **验证方式**：typecheck 0 错误；走查 `WeighLabelSheet.tsx` 条件、副作用与确认分支；按钮状态与交互待真机回归。

#### 5.3.3 小票抽屉

- **问题复现**：OCR 乱码 / 解析为空 / 总计 0 阻塞手动录入保存；失败场景缺少「有原文未解析金额」与「完全没识别到」的区分；原文不便复制；拍照无构图引导。
- **修复**：`effectiveTotal` 取手填总额优先、否则明细小计汇总；`canSave = effectiveTotal > 0`，手填有效总额或任一明细有效金额即可保存；OCR 四态提示（识别中 / 有条码 / 有原文未提取金额 / 完全没识别到）；原文 `readOnly` 可长按选择 +「复制原文」按钮（剪贴板失败降级长按提示）；拍照入口加大字构图引导。
- **验证方式**：typecheck 0 错误；以「OCR 乱码、金额 0、用户手填总额」样例走查保存条件，确认按钮可点且保存走手动金额；真机待验证。

#### 5.3.4 OCR 边界与 ML Kit 取舍

- **问题复现**：识别失败早期被 catch 静默为空，易被误认为已自动填字。
- **修复 / 取舍**：条码本地离线；tesseract 文字识别依赖网络中文语言包，准确率受光线 / 版式影响、可能识别不出，结果仅辅助且必须人工核对；离线不可用时手动填写；不编造金额、商家、商品、重量、日期。ML Kit（`@capacitor-mlkit/text-recognition`）本轮**不接入**：Capacitor 6 兼容性、中文离线模型、包体体积与真机风险未验证；保留 tesseract（CDN）+ 手动补全，离线 ML Kit 列后续。除 `@capacitor/app` 外未新增原生依赖。
- **验证方式**：走查 `recognition.ts` 降级路径与两抽屉状态分支；CDN 加载、弱网离线降级与准确率待真机 / 弱网验证。

#### 5.3.5 清空数据确认文案

- **问题复现**：确认弹窗未列删除范围，风险不透明。
- **修复**：描述逐条列出日结打卡、收支与小票凭证、订单与取件码、血压 / 用药 / 喝水等健康记录，注明不可恢复；确认按钮「确认清空」。
- **验证方式**：走查 `SettingsPage.tsx` 对话框文案与重置接入；删除行为待真机复核。

### 5.4 0.2.2 极简改造、识别入口移除、动画与视觉统一（问题 → 修复 → 验证方式）

> 本轮无安卓真机；验证来自 TypeScript 类型检查、Vite 生产构建、产物 `grep` 核对、Gradle 打包与源码逻辑走查。真机点击、动画流畅度、旧版本覆盖安装与通知送达仍属第 7.2 节待验证项。

#### 5.4.1 记账改为直接输入总额的极简表单

- **复现 / 问题**：0.2.1 表单挂接小票 / 称重识别字段，老人需要理解照片、条码、OCR、重量单价等概念；保存条件受识别结果影响，主流程偏重。
- **修复**：`TxFormSheet.tsx` 重写为固定顺序表单——收支类型 → 金额（必填，解析后大于 0）→ 分类 → 日期时间 → 商家（可选）→ 备注（可选）→ 底部「保存为支出 / 保存为收入」；金额有效且分类已选即可保存，不设拍照 / 识别 / 重量单价等禁用条件；保存成功 toast「已保存：支出 / 收入 ¥xx.xx」并关闭表单。
- **验证方式**：typecheck 0 错误；走查金额解析、必填校验、保存分支与成功提示；表单字段与统计计入逻辑经代码核对，未在真机点按回归。

#### 5.4.2 移除识别入口、路由重定向与导航精简

- **复现 / 问题**：底部「拍照」Tab 与 `/capture` 页面暴露小票、称重标签、通用商品三个识别抽屉；老人可能进入当前无法稳定使用的识别页。
- **修复**：`App.tsx` 移除 CapturePage import，`/capture` 改为重定向 `/ledger`；`BottomNav.tsx` 移除拍照 Tab，保留今日 / 账本 / 订单 / 健康 / 统计五个标签；`AppLayout.tsx` 移除 capture 标题映射。`src/pages/capture/` 页面、`recognition.ts` 与 zxing / tesseract 依赖保留在源码与 `package-lock`，供后续评估；主包不再静态 import。
- **验证方式**：构建后 `grep` 产物确认主 bundle 不含 zxing / tesseract 运行时代码，也不含「称重 / 条码 / OCR / 重量 / 单价」等录入入口文案；旧记录详情中的只读展示字段保留，不出现录入按钮。

#### 5.4.3 旧数据兼容与防重复检测保留

- **复现 / 问题**：移除识别字段 UI 时，若删除 `Transaction` 字段或清库迁移，0.2.1 旧记录中的图片、条码、称重信息会丢失或无法展示。
- **修复**：不删类型字段、不清库、不做迁移；编辑旧记录时 `receiptImage`、`evidenceKind`、`barcode`、`items`、`weight`、`weightUnit`、`unitPrice`、`priceUnit`、`quantity`、`ocrText` 等原样保留；新记录这些字段留空。`duplicate.ts` 与三按钮弹窗保留；图片 / 条码指纹对新记录自然不触发，同商家 + 金额 + 日期 + 分类的 30 分钟内模糊检测仍为非阻断提醒。
- **验证方式**：走查表单编辑回填、字段保留路径与重复候选降级逻辑；旧版本升级覆盖安装的真机兼容性未验证。

#### 5.4.4 克制 CSS 轻量动画与 reduced-motion 降级

- **复现 / 问题**：页面与卡片出现缺少过渡；同时需避免动画抢注意力、影响低端 vivo 性能，并尊重系统「移除动画 / 省电模式」。
- **修复**：`index.css` 实现页面淡入 + 小幅上滑（约 200ms，位移 ≤12px）、卡片 stagger（每项延迟 ≤40ms，总时长约 250ms 内）、按钮按压 120–150ms 轻微缩放、导航选中色 150–200ms 过渡；动画只作用 transform / opacity；`@media (prefers-reduced-motion: reduce)` 下关闭页面 / 卡片动画、按钮缩放与导航过渡，降级即时切换。不引入动画库，无大幅位移、闪烁、视差、复杂手势或无限循环。
- **验证方式**：走查关键帧、选择器与媒体查询；动画在真机低端机型上的流畅度与系统开关降级表现待真机复核。

#### 5.4.5 视觉统一：暖米白 + 军绿 + 柔阴影

- **复现 / 问题**：各页卡片圆角、内边距、间距与字号层级可能不一致；配色需干净温润、对比充足，同时保持适老大字与触控尺寸。
- **修复**：主题变量集中在 `index.css`（暖米白背景、暖卡片、军绿主色、柔和卡片阴影）；复用共享 Card / Button / Field / StatCard 组件，未新造多套样式；军绿仅用于主按钮、选中态与关键强调；关键金额、取件码、血压 / 心率使用 `tabular-nums`；触控目标 ≥48px，不缩小字号、不降低对比。订单、健康、统计页复用既有共享组件，未删除业务能力（订单截图、健康记录、统计图表、备份、字号切换、返回修复、防重复检测均保留）。
- **验证方式**：通读订单 / 健康 / 统计 / 今日 / 账本页面组件引用；视觉层级与对比度未在真机屏幕实测。

#### 5.4.6 版本升级与打包口径

- **复现 / 问题**：0.2.1 为 versionCode 3；本轮功能变更需升版本号且保持包名、数据库名不变。
- **修复**：`package.json`、`android/app/build.gradle`、设置页关于版本同步为 0.2.2 / versionCode 4；包名 `com.daily.ledger`、IndexedDB 数据库名与仓库 / 文档 key 未改；未执行 git commit / push。
- **验证方式**：`aapt2 dump badging` 核对包名、versionCode 4、versionName 0.2.2；Gradle `assembleDebug` BUILD SUCCESSFUL；APK 大小、SHA-256 与时间以 `BUILD-REPORT.md` 第 7、10 节实测为准。

## 6. 集成、构建、打包与校验全过程

### 6.1 集成阶段

- 各模块完成后，统一核对路由挂载、Context 方法签名、类型字段与组件 Props 与 `CONTRACT.md` 一致。
- 识别辅助统一收敛到 `recognition.ts`；条码（zxing）本地解码，OCR（tesseract.js）动态导入并失败降级。
- 数据写入均经 `upsert` / `remove`；订单通过 `countedAsExpense` 与 `linkedTxId` 关联支出，避免重复扣账。

### 6.2 类型检查与生产构建（0.2.1）

- `npm install` 安装依赖；`npm run typecheck`：**0 错误**。
- `npm run build`（Vite，产物 `dist/static`）：**成功**，耗时约 8.61s；主 chunk 918,055 B。
- 主 chunk 超过 500 kB 为体积提示（含 zxing 与 tesseract 运行时），非构建错误；产物字节明细见 `BUILD-REPORT.md` 第 5 节。

### 6.3 安卓同步与打包（0.2.1）

- `npx cap copy android`：Web 产物同步进 `android/app/src/main/assets/public`。
- Gradle：`android/` 目录执行 `gradle :app:assembleDebug --no-daemon`，**BUILD SUCCESSFUL**，耗时 1 分 29 秒；仅有依赖版本弃用提示，无编译错误。

### 6.4 APK 校验（0.2.1）

- `aapt2 dump badging`：包名 `com.daily.ledger`、versionCode 3、versionName 0.2.1、标签「雨中客日常台账」。
- `apksigner verify --print-certs`：v1、v2 签名通过；v3 / v3.1 / v4 关闭（debug 包常规）；记录证书与公钥 SHA-256。
- `sha256sum` 计算 APK 文件 SHA-256；记录文件大小。
- 校验结果与哈希值见 `BUILD-REPORT.md` 第 7 节与 `USAGE-REPORT.md` 第 5 节。

### 6.5 隐私 / 密钥扫描

- 未发现 `.env`、`.env.*`、`*.keystore`、`*.jks`、`key.properties`、`keystore.properties`。
- `src/` 与 Gradle 配置中无硬编码 API Key、Secret、Token、密码或私钥；工程内无预置个人真实业务数据，初始为空状态。
- `.gitignore` 覆盖 `node_modules/`、`dist/`、`android/.gradle/`、`android/app/build/`、`android/local.properties`、签名材料、`release/`、`*.apk`。
- 本轮未执行 git 写操作；仓库目录为初始空状态（无提交、无远程）。

### 6.6 0.2.2 类型检查、构建与打包

- `npm run typecheck`：**0 错误**，退出码 0。
- `npm run build`：**成功**，耗时约 5.71s；主 chunk 880,292 B；产物 `grep` 确认不含 zxing / tesseract 运行时代码与识别录入入口文案。
- `npx cap copy android`：Web 产物同步进 `android/app/src/main/assets/public`。
- Gradle `:app:assembleDebug --no-daemon`：**BUILD SUCCESSFUL**，耗时 1 分 25 秒；仅有依赖版本弃用提示，无编译错误。
- `aapt2 dump badging`：包名 `com.daily.ledger`、versionCode 4、versionName 0.2.2、标签「雨中客日常台账」；签名证书 SHA-256 与 0.2.1 一致。
- APK 大小、SHA-256、公钥与打包时间见 `BUILD-REPORT.md` 第 7、10 节。

## 7. 测试与验证情况

### 7.1 已完成（工程侧可复核）

| 项目 | 结果 |
| --- | --- |
| TypeScript 类型检查 | 0 错误，退出码 0 |
| Vite 生产构建 | 成功，产物完整同步到安卓 assets |
| Gradle debug 打包 | BUILD SUCCESSFUL，APK 产出 |
| 包名 / 版本 / 标签 | aapt2 badging 核对一致 |
| 签名方案与证书 | apksigner 核对并记录 SHA-256 |
| 文件完整性 | APK SHA-256 与大小记录在案 |
| 密钥 / 隐私扫描 | 无密钥文件、无硬编码秘密、无预置真实数据 |

### 7.2 未在真机完成（不得写成已验证）

- 通知权限与后台提醒准时送达；系统分享落地路径；订单截图拍照 / 相册原生调用。
- 旧条码解码 / OCR 为 0.2.2 留存源码、当前界面不可达；若后续重新启用，解码成功率、实时取景、WebView 加载成功率与离线降级表现需真机验证。
- recharts 在 WebView 内缩放与字号跟随；各页面在不同安卓尺寸下的排版。
- 轻量动画在低端 vivo 机型上的流畅度，以及系统 `prefers-reduced-motion` 开关下的降级表现。
- 系统键盘手写 / 语音输入在目标机型上的唤起与识别。
- debug 签名安装、旧版本升级覆盖安装的实际表现。

### 7.3 验证建议（真机测试清单）

1. 安装 APK，核对桌面图标名称与启动后首页。
2. 切换三档字号，检查按钮 / 输入框 / 卡片 / 图表标签放大与重启保持。
3. 分别录入一笔支出、一笔日结打卡、一笔订单、一条血压、一条喝水记录，核对账本 / 订单 / 统计汇总。
4. 极简记账：分别录入一笔支出、一笔收入，核对金额、分类、日期、商家 / 备注可正常保存并计入账本与统计；查看历史记录中的旧字段是否只读完整展示。
5. 订单关联支出：确认勾选关联后不重复扣账；删除订单时关联支出选项生效。
6. 重复提醒：构造同图、同条码、30 分钟内同商家同金额同分类记录，核对弹窗三按钮行为；分次支付时点「仍要保存」。
7. 导出 JSON 备份，清空数据后导入恢复，核对记录完整。
8. 授权通知后观察取件 / 服药 / 喝水提醒在后台是否准时弹出。

## 8. 未实现项与风险清单

### 8.1 功能缺口

- 条码扫码、OCR 文字识别与称重换算为 0.2.2 留存能力（源码与依赖保留），当前界面未展示；实时取景扫码、商品库自动匹配、离线 OCR 如后续重新启用再单独评估。
- 完全离线 OCR：tesseract worker / wasm / 语言包未本地打包；Google ML Kit 文字识别（`@capacitor-mlkit/text-recognition`）此前因兼容性、中文模型、包体与真机风险未接入，列为后续评估项。
- pHash 图片相似指纹；交易记录订单号字段与订单号重复匹配。
- 应用内语音转文字输入；批量编辑收支；更多统计周期对比与报表导出。
- 驿站地图展示、订单状态自动流转。

### 8.2 风险

| 风险 | 说明 | 缓解 |
| --- | --- | --- |
| 数据仅本机 | 卸载 / 清数据未备份将丢失记录 | 设置页与教程明确备份前置要求；JSON 可跨机恢复 |
| 识别能力延后评估 | 条码 / OCR / 称重界面已移除；旧代码后续若重新启用，存在网络中文包、离线模型与解码成功率风险 | 当前主包不加载识别运行时；金额全部手动输入；不编造金额、商家、商品、重量或日期 |
| debug 签名 | 非正式发布签名，覆盖安装可能受限 | 正式发布前配置 release keystore；更换签名前先卸载旧包 |
| 通知后台送达 | 厂商后台策略可能拦截 | 真机授权并验证；应用内记录入口不依赖通知 |
| 图表 WebView 兼容 | recharts 缩放 / 字号需真机复核 | 字号走 CSS 变量与 context；真机回归图表 |
| 重复检测误报 / 漏报 | 指纹有限，相似图与订单号未覆盖 | 弹窗只提醒不拦截；用户可核对后仍要保存 |
| 体积 | 主 chunk 超过 500 kB 提示，主要来自 React、路由与 recharts；zxing / tesseract 已不进入当前产物 | 非构建错误；后续可按需拆分图表与运行时依赖 |

## 9. 后续建议

1. **release 签名**：生成正式 keystore，配置 signing config；区分 debug / release 构建；发布前核对签名与版本号。
2. **离线 OCR**：如需无网络识别，把 tesseract worker、core wasm 与中文 / 英文语言包纳入本地静态资源，评估打包体积与加载性能。
3. **实时扫码**：接入摄像头连续取景解码（zxing 或原生扫码能力），替代当前图片元素解码。
4. **重复检测增强**：引入 pHash 相似图片指纹；按需为交易记录补充订单号字段并做订单号匹配。
5. **真机测试**：按第 7.3 清单在 vivo / iQOO 等目标机型回归通知、分享、拍照、重复提醒、键盘手写语音、图表与字号。
6. **数据增强**：评估批量编辑、报表导出、驿站地图；云同步如需引入，先完成隐私授权、数据加密与备份策略设计。
7. **体积优化**：按需拆分条码 / OCR 模块，检查图表与运行时依赖，控制主 chunk 体积。

## 10. 交付物与文档索引

| 路径 | 内容 |
| --- | --- |
| `docs/CONTRACT.md` | 类型、状态、组件、路由、token 与边界冻结契约 |
| `docs/BUILD-REPORT.md` | 类型检查、构建、Gradle、APK 校验、隐私扫描事实清单 |
| `docs/USAGE-REPORT.md` | 已实现功能逐模块对照代码、适老化、边界与校验信息 |
| `docs/PROCESS-REPORT.md` | 本流程报告 |
| `雨中客日常台账-安卓安装与使用教程.md` | 小白 / 老人向安装与使用步骤、FAQ、校验值 |
| `release/雨中客日常台账-0.2.2.apk` | 最终调试安装包 |
| `release/雨中客日常台账-0.2.2-离线归档.zip` | 离线保存的完整工程快照与交付文档 |
