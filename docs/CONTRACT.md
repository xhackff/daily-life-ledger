# 雨中客日常台账 · 前端 / 安卓地基冻结契约（CONTRACT）

> 版本：0.2.2（versionCode 4）
> 适用范围：后续并行功能开发 Agent 必须遵守本契约；契约冻结后，并行阶段不得擅自修改共享类型、Context 方法签名、路由路径与设计 token。确需变更时，先在变更说明中列出并同步本文件。
> 工程根目录：`/home/user/Doubao/chats/38456161185018370/daily-ledger-app`

## 1. 技术栈与版本

| 项 | 选型 / 版本 |
| --- | --- |
| 框架 | React 19.3.1 + React DOM 19.3.1 |
| 构建 | Vite 8.4.6，TypeScript 5.9.3 |
| 样式 | Tailwind CSS 4.3.5（CSS 变量 token，见第 8 节） |
| 路由 | react-router-dom 7.18.8，**HashRouter**（安卓 WebView 兼容） |
| 图表 | recharts 2.15.4（优先；不强制引入 echarts） |
| 图标 | lucide-react 1.96.0 |
| 日期 | date-fns 4.4.0 |
| 提示 | sonner 2.0.8 |
| 原生容器 | Capacitor **6.2.4**（core / cli / android，禁止升级到 7；7 需要 Java 21） |
| 原生插件 | camera 6.1.3、filesystem 6.0.4、local-notifications 6.1.3、share 6.0.4 |

### 1.1 环境与构建命令

每条 shell 命令前先导出：

```bash
export JAVA_HOME=/home/user/tools/jdk-17.0.21.1+2
export ANDROID_SDK_ROOT=/home/user/android-sdk
export ANDROID_HOME=/home/user/android-sdk
export PATH="$JAVA_HOME/bin:$PATH"
```

| 命令 | 作用 |
| --- | --- |
| `npm install` | 安装前端依赖 |
| `npm run typecheck` | `tsc -p tsconfig.app.json` 类型检查，必须 0 错误 |
| `npm run build` | Vite 生产构建，产物输出到 `dist/static` |
| `npx cap copy android` | 把 `dist/static` 同步进安卓工程 assets |
| `gradle :app:assembleDebug` | 位于 `android/`，使用 `/home/user/tools/gradle-8.9/bin/gradle` 打包 debug APK |

- Node：v22.24.0；JDK：17.0.21.1；Android SDK：platform 34、build-tools 34.0.0。
- `android/local.properties`：`sdk.dir=/home/user/android-sdk`（已写入，不提交密钥）。

## 2. 目录结构与页面归属

```
src/
├── App.tsx                     # HashRouter + 路由表
├── main.tsx                    # Provider、Toaster、挂载入口
├── index.css                   # 军绿主题 + 三档字号 token
├── types/index.ts              # 全部实体类型与枚举（冻结）
├── lib/
│   ├── db.ts                   # IndexedDB 单文档读写、导出/导入/清空/体积估算
│   ├── format.ts               # 金额、日期、工时、掩码、分类常量与文案
│   ├── ids.ts                  # 本地唯一 id
│   ├── services.ts             # 拍照压缩、系统分享、备份文件、本地通知封装
│   └── utils.ts                # cn() 类名合并
├── store/AppContext.tsx        # useApp 全局状态与持久化
├── components/
│   ├── Placeholder.tsx
│   ├── layout/AppLayout.tsx    # 头部 + Outlet + 设置入口
│   ├── layout/BottomNav.tsx     # 5 个底部标签（0.2.2 移除拍照 Tab）
│   └── ui/                     # 大控件组件（见第 7 节）
└── pages/
    ├── today/TodayPage.tsx      # 归属 A
    ├── ledger/LedgerPage.tsx    # 归属 A
    ├── capture/CapturePage.tsx  # 留存源码；0.2.2 未挂载，/capture 重定向到 /ledger
    ├── orders/OrdersPage.tsx    # 归属 B
    ├── health/HealthPage.tsx    # 归属 C
    ├── stats/StatsPage.tsx       # 归属 C
    └── settings/SettingsPage.tsx # 已实现（字号 / 备份 / 关于）
```

### 2.1 路由表（不可改名）

| 路径 | 页面 | 底部标签 | 归属 |
| --- | --- | --- | --- |
| `/today` | TodayPage | 今日 | A |
| `/ledger` | LedgerPage | 账本 | A |
| `/orders` | OrdersPage | 订单 | B |
| `/capture` | 重定向到 `/ledger`（CapturePage 留存但不挂载） | 无（0.2.2 移除拍照 Tab） | A |
| `/health` | HealthPage | 健康 | C |
| `/stats` | StatsPage | 统计 | C |
| `/settings` | SettingsPage | 不在底部导航；由今日 / 统计页头部齿轮进入 | 共享 |
| `*` | 重定向到 `/today` | — | — |

## 3. 数据类型契约（`src/types/index.ts`）

### 3.1 枚举（字符串联合类型，禁止改成数字或自由字符串）

| 类型 | 取值 | 说明 |
| --- | --- | --- |
| `PayStatus` | `paid` `partial` `unpaid` | 已结 / 部分结算 / 未结 |
| `TxType` | `expense` `income` | 支出 / 收入 |
| `ExpenseCategory` | `餐饮` `交通` `超市` `其他` | 支出分类 |
| `IncomeCategory` | `日结工资` `兼职` `退款` `其他` | 收入分类 |
| `PaymentMethod` | `现金` `微信` `支付宝` `银行卡` `其他` | 支付方式 |
| `ShopPlatform` | `淘宝` `京东` `拼多多` `抖音` `快手` `美团` `其他` | 平台 |
| `OrderStatus` | `pending_shipment` `shipped` `await_pickup` `pickedup` `returned` `aftersale` | 待发货 / 运输中 / 待取件 / 已取件 / 已退货 / 售后中 |
| `BPArm` | `left` `right` | 左 / 右臂 |
| `BPPeriod` | `morning` `evening` `after_exercise` `other` | 晨起 / 睡前 / 运动后 / 其他 |
| `MedTakeResult` | `taken` `remind_later` `skipped` | 已服 / 稍后提醒 / 跳过 |
| `FontScale` | `standard` `large` `xlarge` | 标准 / 大（默认） / 特大 |

### 3.2 实体字段

#### `WorkCheckin`（日结打卡）
`id` `date(YYYY-MM-DD)` `clockIn(HH:mm|null)` `clockOut(HH:mm|null)` `workMinutes(number|null)` `shiftName` `amount(number)` `payStatus` `paymentMethod` `note` `createdAt` `updatedAt`

#### `Transaction`（收支）
`id` `type` `category` `subCategory` `amount(number)` `occurredAt(ISO)` `merchant` `paymentMethod` `note` `receiptImage(JPEG dataURL|null)` `evidenceKind('receipt'|'weigh_label'|'screenshot'|'other')` `barcode(string)` `items(ReceiptItem[])` `weight(number|null)` `weightUnit('kg'|'g')` `unitPrice(number|null)` `priceUnit('kg'|'g')` `quantity(number|null)` `ocrText(string)` `linkedWorkId(Id|null)` `createdAt` `updatedAt`

- `ReceiptItem = { name:string; qty:number|null; unitPrice:number|null; subtotal:number|null }`。
- 称重 / 条码 / OCR 相关字段为旧版本留存字段（0.2.2 界面不再录入）：`weight`+`weightUnit`、`unitPrice`+`priceUnit`、`quantity`、`barcode`、`ocrText`、`receiptImage`、`items` 仅用于历史记录只读展示；旧称重自动计价逻辑保留在 `src/pages/capture/` 留存源码中。
- 金额 `amount` 以用户手动确认为准；**禁止编造金额、商家、商品、重量或日期**。

#### `Order`（订单 / 取件码）
`id` `platform` `title` `spec` `quantity(number)` `amount(number)` `orderNo` `expressNo` `expressCompany` `pickupCode` `station` `status` `orderedAt(ISO|null)` `shippedAt(ISO|null)` `arrivedAt(ISO|null)` `deadlineAt(ISO|null)` `note` `screenshot(JPEG dataURL|null)` `countedAsExpense(boolean)` `linkedTxId(Id|null)` `createdAt` `updatedAt`

#### `HealthBP`（血压）
`id` `measuredAt(ISO)` `systolic(number)` `diastolic(number)` `pulse(number|null)` `arm` `period` `note` `createdAt` `updatedAt`

#### `Medication`（药品）
`id` `name` `dosage` `times(string[] HH:mm)` `remindEnabled(boolean)` `note` `createdAt` `updatedAt`

#### `MedLog`（服药打卡）
`id` `medicationId(Id)` `date(YYYY-MM-DD)` `plannedTime(HH:mm)` `result` `takenAt(ISO|null)` `note` `createdAt` `updatedAt`

#### `WaterLog`（喝水）
`id` `date(YYYY-MM-DD)` `amountMl(number)` `loggedAt(ISO)` `note` `createdAt` `updatedAt`

#### `AppSettings`
`fontScale: FontScale`（**默认 `'large'`**）`waterGoalMl: number`（默认 1500）`medicationReminder: { enabled, times[] }` `waterReminder: { enabled, times[] }` `greeting: string`

#### `AppState` 根文档
`workCheckins[]` `transactions[]` `orders[]` `healthBP[]` `medications[]` `medLogs[]` `waterLogs[]` `settings` `meta{ version, createdAt, updatedAt }`

- 集合名常量见 `CollectionName`；`CollectionItem<C>` 为对应实体类型。
- 图片一律为压缩后的 JPEG dataURL（`data:image/jpeg;base64,...`），不保存本地文件路径作为唯一引用。

## 4. 全局状态契约（`src/store/AppContext.tsx`）

`useApp()` 返回：

```ts
interface AppContextValue {
  state: AppState;
  setState: (next: AppState) => void;
  upsert: <C extends CollectionName>(collection: C, item: CollectionItem<C>) => void;
  remove: (collection: CollectionName, id: Id) => void;
  getById: <C extends CollectionName>(collection: C, id: Id) => CollectionItem<C> | undefined;
  updateSettings: (patch: Partial<AppState['settings']>) => void;
  setFontScale: (scale: FontScale) => void;
  importState: (next: AppState) => void;
  resetAll: () => Promise<void>;
  storageEstimate: number;
  loaded: boolean;
}
```

### 4.1 使用约定

- 新增记录：先 `genId()` 取 id，用 `nowStamps()`（Context 导出）取 `createdAt/updatedAt`，再 `upsert(collection, item)`。
- `upsert` 按 `id` 匹配：存在则替换，不存在则追加；所有写操作自动防抖持久化到 IndexedDB，**不要**在页面里手动调用 `saveState`。
- `remove(collection, id)` 按 id 删除；删除前若有关联字段（如 `linkedTxId`、`linkedWorkId`），由页面层决定是否同步清理引用。
- `importState` 为整体覆盖（备份恢复）；`resetAll` 清空本机全部数据并重置为空状态。
- `loaded` 为 false 时页面应展示加载占位，不要在数据未加载前渲染空列表结论。

### 4.2 数据层（`src/lib/db.ts`）

- 数据库名 `daily-ledger-db`，对象仓库 `state`，文档 key `daily-ledger-state-v1`，结构版本 `SCHEMA_VERSION = 1`。
- `loadState()` / `saveState(state)`（300ms 防抖）/ `exportJSON(state)` / `parseImportJSON(raw)`（结构校验，非法抛中文 Error）/ `clearAll()` / `estimateSize(state)` / `formatBytes(bytes)`。
- 导入校验：七个集合必须为数组；`settings.fontScale` 非法时回退 `'large'`；不校验业务字段完整性（页面层负责）。

## 5. 原生服务契约（`src/lib/services.ts`）

| 函数 | 签名 | 说明 / 限制 |
| --- | --- | --- |
| `compressImage(dataUrl)` | `Promise<string>` | 长边 ≤1280，JPEG 质量 0.8 |
| `pickImage(source?)` | `Promise<{ dataUrl, sizeBytes }>` | 拍照 / 相册；Web 环境抛降级提示，安卓真机走 Camera 插件 |
| `sharePayload(payload)` | `Promise<boolean>` | 系统分享图片或文本；**不保证**能直接打开豆包对话页；失败返回 false |
| `exportBackup(state)` | `Promise<{ fileName, sizeBytes }>` | 安卓写 Documents 并分享；Web 生成下载 |
| `requestNotificationPermission()` | `Promise<{ granted, note }>` | 通知权限；Web 为 no-op 占位 |
| `scheduleNotification(opts)` | `Promise<void>` | 调度本地通知；Web 为空操作 |
| `cancelAllNotifications()` | `Promise<void>` | 取消全部待发通知；Web 为空操作 |

> 限制：系统通知、系统分享、文件选择等行为**仅在安卓真机真实生效**；本工程尚未在 vivo / iQOO 真机验证。Web 环境所有原生调用必须安全降级，不得抛未捕获异常导致白屏。

### 5.1 凭证与识别字段（0.2.2 界面已移除；类型与历史字段冻结留存）

> 0.2.2 记账表单为手动总额录入，不再展示拍照相册、扫码、OCR 原文、重量 / 单价 / 数量与自动合计。下列依赖与字段定义保留在类型契约与源码中，供后续版本评估；当前主流程不加载识别运行时。

- 依赖（留存于 package-lock）：`@zxing/library@^0.21.3`（条码 / 二维码解码，纯 JS）、`tesseract.js@^5.1.1`（端侧数字 / 文本 OCR 辅助）。当前版本主包不 import 这两个库。
- 当前录入顺序：**收支类型 → 金额（必填，大于 0）→ 分类 → 日期时间 → 商家（可选）→ 备注（可选）→ 保存**；金额有效即可保存，不以拍照、识别或重量单价为前提。
- 历史记录中的 `receiptImage`、`evidenceKind`、`barcode`、`items`、`weight`、`weightUnit`、`unitPrice`、`priceUnit`、`quantity`、`ocrText` 等字段只读保留展示；新记录这些字段留空，字段不删除、不清库、不做迁移。
- 旧称重标签逻辑（留存源码）：重量 + 单价自动算总价并展示公式，用户可直接改总价；旧条码 / OCR 结果只作留痕，`amount` 一律以用户最终确认为准，代码不编造金额、商家、商品、重量或日期。
- 订单记录的截图拍照能力属于订单业务，保留未删。

## 6. 格式化工具（`src/lib/format.ts`）

- `formatMoney(amount, withSymbol?)`：两位小数、千分位、`¥`；负数保留符号。
- `parseMoney(input)`：去除 `¥`、逗号、空格，返回两位小数数字；非法返回 0。
- `formatDateSafe / formatTimeSafe / formatDateTimeSafe`、`nowISO()`、`todayDate()`。
- `minutesToHours(minutes)`：分钟 → `x.xh`；`calcMinutes(clockIn, clockOut)`：上下班时间推算分钟。
- `maskCode(value)`：单号 / 手机号保留前 3 后 4，中间星号。
- 常量：`EXPENSE_CATEGORIES`、`INCOME_CATEGORIES`、`PAYMENT_METHODS`、`PAY_STATUS_LABEL`、`ORDER_STATUS_LABEL`、`TX_TYPE_LABEL`。

## 7. UI 组件契约（`src/components/ui/`）

| 组件 | 文件 | Props / 要点 |
| --- | --- | --- |
| `AppButton` | button.tsx | `variant: primary/secondary/outline/ghost/danger`；`size: md/lg/sm`；触控最小高度由 `.lf-control` 提供 |
| `Card` / `CardHeader` / `CardTitle` | card.tsx | 卡片容器；标题与间距 |
| `Label` / `Input` / `Textarea` / `Select` | field.tsx | 表单控件；输入框 `.lf-control` 最小高度 |
| `Modal` / `Sheet` | modal.tsx | 居中弹窗 / 底部弹层；`open` `onClose` `title` `children` |
| `EmptyState` | empty-state.tsx | `icon?` `title` `hint?`；空数据大字提示 |
| `StatCard` | stat-card.tsx | `label` `value` `sub?` |
| `BigMoney` | big-money.tsx | `amount` `type?`；大号粗体 `tabular-nums`；收入绿、支出砖红 |
| `MaskedText` | masked-text.tsx | `value` `size: lg/md`；眼睛切换显隐；状态同时有文字，不只靠颜色 |
| `ConfirmDialog` | confirm-dialog.tsx | `open` `title` `description?` `confirmText?` `cancelText?` `danger?` `onConfirm` `onCancel` |

- 类名合并统一用 `cn()`（`src/lib/utils.ts`）。
- 新增控件必须复用上述 token 变量，禁止写死 px 字号 / 高度（见第 8 节）。

## 8. 适老化设计 token（强制遵守）

### 8.1 字号档位与挂载位置

- 字段：`AppSettings.fontScale: 'standard' | 'large' | 'xlarge'`，**默认 `'large'`**。
- 挂载：`AppProvider` 加载后与 `setFontScale` 都会写入 `document.documentElement.dataset.fontScale`（即 `<html data-font-scale="...">`）；CSS 选择器 `[data-font-scale="standard|large|xlarge"]` 切换根字号与变量。
- 切换即时生效并持久化到设置；重启后由 `loadState` 恢复档位。

### 8.2 三档 CSS 变量取值（`src/index.css`）

| 变量 | standard | large（默认） | xlarge |
| --- | --- | --- | --- |
| `--root-font-size` | 16px | 17px | 18px |
| `--fs-xs` | 0.75rem | 0.8125rem | 0.875rem |
| `--fs-sm` | 0.875rem | 0.9375rem | 1rem |
| `--fs-base` | 1rem | 1.0625rem | 1.125rem |
| `--fs-md` | 1.0625rem | 1.125rem | 1.1875rem |
| `--fs-lg` | 1.1875rem | 1.25rem | 1.3125rem |
| `--fs-xl` | 1.375rem | 1.4375rem | 1.5rem |
| `--fs-2xl` | 1.625rem | 1.6875rem | 1.75rem |
| `--fs-money` | 1.75rem | 1.875rem | 2rem |
| `--control-min-h` | 48px | 50px | 52px |
| `--control-min-h-lg` | 52px | 54px | 58px |
| `--card-pad` | 1rem | 1.125rem | 1.25rem |
| `--gap` | 0.75rem | 0.875rem | 1rem |
| `--nav-h` | 64px | 68px | 72px |
| `--chart-fs` | 12px | 13px | 14px |
| `--radius` | 14px | 16px | 18px |

### 8.3 颜色变量

主 `--primary: #46533A`；深军绿 `--olive-900: #3F4A36`；橄榄 `--olive-500: #6B7A52`；卡其 `--khaki: #C8B98A`；背景 `--bg-cream: #F6F3EA`；卡片白 `#FFFFFF` / 米灰 `#EFEADF`；收入 `--income: #4F6B3A`；支出 `--expense: #A8543F`；异常琥珀 `--warn-amber: #B7791F`。

### 8.4 图表字号跟随

- recharts 坐标轴 `tick`、图例、数据标签的 `fontSize` 应读取 `var(--chart-fs)`，例如 `style={{ fontSize: 'var(--chart-fs)' }}` 或在组件内 `getComputedStyle(document.documentElement).getPropertyValue('--chart-fs')`。
- 颜色区分必须同时配文字说明（图例 / 标签），不允许只靠颜色表达状态。

### 8.5 各功能页适老检查清单

1. 主要按钮、列表项、导航、开关、步进器触控目标高度 ≥ 48px（使用 `.lf-control` / `.lf-control-lg`）。
2. 正文不小于 `--fs-base`；辅助说明不小于 `--fs-sm`；金额、取件码、血压高压/低压/心率、喝水量用大号粗体 `tabular-nums`。
3. 状态（已结 / 未结、已取件 / 待取件、已服 / 跳过等）必须有文字或图标，颜色仅作辅助。
4. 空数据展示 `EmptyState` 大字提示，不渲染空白密集表格。
5. 不使用低对比灰字；背景米白、卡片白，保持 WCAG AA 对比方向。
6. 新增页面 / 组件复用第 7 节控件与第 8.2 节变量，禁止写死固定 px 字号或高度。

## 9. 边界与未实现项（并行开发不得越界承诺）

- **不做账号体系、云端同步、多设备同步**；第一版数据仅本机 IndexedDB + JSON 备份导入导出。
- **不接入云端 OCR / 视觉识别密钥**；小票第一版为拍照 + 人工核对修改；条码 / 通用物体识别结果允许手动填写，低置信度不得写成确定结论。
- 不登录购物平台、不自动抓取订单；订单 / 取件码均为手动录入 + 截图保存。
- 血压、用药、喝水记录仅作个人备忘，**不构成医疗诊断**；异常值只记录与提示。
- 系统通知、后台调度、分享跳转、文件选择需安卓真机验证；当前 Web 行为为安全降级。
- Debug 签名仅用于开发预览；正式发布需另行配置 release keystore（debug 签名升级覆盖安装前需注意签名一致）。

## 10. 新增页面 / 组件步骤

1. 页面放入 `src/pages/<模块>/<Name>Page.tsx`，在 `App.tsx` 路由表登记路径。
2. 复用 `useApp` 读写对应集合；表单新建记录走 `genId()` + `nowStamps()` + `upsert`。
3. 展示优先使用 `Card`、`StatCard`、`BigMoney`、`MaskedText`、`EmptyState`；弹窗用 `Modal` / `Sheet`。
4. 字号、间距、高度只引用 CSS 变量；不要在组件内写死 px 尺寸。
5. 提交前运行 `npm run typecheck` 与 `npm run build`，确保 0 错误。
