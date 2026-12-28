# 雨中客日常台账（daily-ledger-app）

面向个人本地使用的安卓记录应用：日结打卡、日常收支与小票凭证、网购订单与取件码、血压 / 用药 / 喝水备忘、统计图表与 JSON 备份。数据默认只保存在本机，第一版不做账号与云端同步。

- 应用标签：雨中客日常台账
- 版本：0.2.1（versionCode 3）
- 包名：`com.daily.ledger`
- 技术栈：React 19 · Vite 8 · TypeScript 5.9 · Tailwind CSS 4 · Capacitor 6.2.4 · recharts 2.15.4

## 功能清单

### 今日（`/today`）

- 今日收入 / 支出 / 结余、本月累计概览。
- 快捷记账（支出 / 收入）、上班打卡、记血压、喝水 +100ml。
- 日结打卡：班次、上下班时间、工时、日结金额、结算状态、支付方式、备注；可编辑删除。
- 最近收支与待取件提醒。

### 账本（`/ledger`）

- 按收支方向、分类、日期范围、关键词筛选；筛选结果汇总收入 / 支出 / 结余。
- 收支明细与凭证照片预览；凭证类型：纸质小票、称重标签、截图、其他。
- 记录编辑、删除（二次确认）；表单支持关联日结打卡。
- **疑似重复提醒（0.2.0）**：保存前本地检测完全相同图片、相同条码、30 分钟内同商家同金额同分类等候选；弹窗提供查看已有记录、返回修改、仍要保存；金额相同不单独触发。

### 订单（`/orders`）

- 待取件卡片与一键已取件；订单号 / 快递单号 / 取件码掩码 + 眼睛查看。
- 订单 / 短信截图保存；状态、平台、日期、关键词筛选；按状态分组。
- 关联已有支出或由订单生成支出，避免重复扣账；删除订单时可选是否删除关联支出。
- 表单内可设置取件提醒（本地通知，需真机验证）。

### 拍照（`/capture`）

- 纸质小票：商品明细增删改，总计自动合计或手动填写；照片预览 / 重拍 / 删除。
- 称重标签：重量（kg / g）× 单价（元/kg 或 元/g）自动计算总价并显示公式，总价可手动修改。
- 通用商品 / 物体：拍照或相册选图，手动录入名称 / 价格 / 分类，系统分享外部工具兜底。
- 条码 / 二维码：`@zxing/library` 本地图片解码，离线可运行；OCR：`tesseract.js` 动态加载，失败降级手动填写。

### 健康（`/health`）

- 血压：高压、低压、心率、手臂、时段、备注；卡片内增删改。
- 用药：药品名、剂量、多个计划服药时间、提醒开关；已服用 / 稍后提醒 / 跳过打卡。
- 喝水：快捷 100 / 200 / 300 ml 与自定义水量；当日总量、目标进度、连续达标天数。
- 健康记录仅为个人备忘，不构成医疗诊断。

### 统计（`/stats`）

- 日 / 周 / 月 / 全部 时间维度；总收入、总支出、净结余、日均支出、未结工资、血压平均值。
- 收支趋势折线、分类占比环形图、每日支出柱状对比、血压趋势；本期小结。
- 备份入口。

### 设置（`/settings`，头部齿轮进入，不占底部标签）

- 字号三档切换；备份导出 / 导入 JSON；清空全部数据；关于与版本。
- 顶部「返回」按钮、底部「返回首页」按钮，以及安卓硬件返回键均可回到今日首页。

## 适老化

- `fontScale: 'standard' | 'large' | 'xlarge'`，默认 `large`；挂载于 `<html data-font-scale="...">`。
- 根字号 rem + CSS 变量联动；按钮、输入框、卡片、底部导航、弹窗、状态提示、图表标签随档位放大；主要触控目标高度 ≥48px。
- 金额、取件码、血压 / 心率、喝水量为大号粗体 `tabular-nums`；状态同时配文字与图标，不只靠颜色。
- 图表字号读取 `--chart-fs`，并监听 `data-font-scale` 变化刷新。
- 商家、商品、药品、备注等文本字段为大输入框 / 多行备注框；应用内未实现独立麦克风语音转文字，可使用系统键盘手写、语音输入与粘贴。

## 本地构建

前置：Node 22、JDK 17、Android SDK（platform 34、build-tools 34.0.0）、Gradle 8.9。

```bash
npm install
npm run typecheck      # TypeScript 类型检查，0 错误
npm run build          # Vite 生产构建，产物 dist/static
npx cap copy android   # 同步 Web 产物到安卓工程
cd android
# 使用本机 Gradle 8.9：assembleDebug --no-daemon
gradle :app:assembleDebug --no-daemon
```

构建产物：`android/app/build/outputs/apk/debug/app-debug.apk`。

> 构建环境变量示例（JDK / SDK 路径按本机调整）：
>
> ```bash
> export JAVA_HOME=/home/user/tools/jdk-17.0.21.1+2
> export ANDROID_SDK_ROOT=/home/user/android-sdk
> export ANDROID_HOME=/home/user/android-sdk
> export PATH="$JAVA_HOME/bin:$PATH"
> ```

## 目录结构

```
daily-ledger-app/
├── src/
│   ├── App.tsx                 # 路由表（HashRouter）
│   ├── main.tsx               # Provider 与入口
│   ├── index.css              # 主题色与字号 / 尺寸 token
│   ├── types/index.ts          # 实体类型与枚举
│   ├── lib/                   # db、format、duplicate、ids、services、utils
│   ├── store/AppContext.tsx   # 全局状态与持久化
│   ├── components/             # 布局与通用 UI 组件
│   └── pages/
│       ├── today/  ledger/  orders/  capture/  health/  stats/  settings/
├── android/                   # Capacitor 安卓工程（Gradle）
├── docs/
│   ├── CONTRACT.md            # 冻结契约
│   ├── BUILD-REPORT.md        # 构建 / 打包 / 校验事实
│   ├── USAGE-REPORT.md        # 功能对照代码与边界
│   └── PROCESS-REPORT.md      # 项目流程报告
├── release/                   # 交付 APK 与离线归档 ZIP（不进入版本库）
├── index.html
├── vite.config.ts
├── tsconfig*.json
└── package.json
```

## 文档与交付物

| 文件 | 说明 |
| --- | --- |
| `docs/CONTRACT.md` | 类型、状态、组件、路由、token、适老清单与边界冻结契约 |
| `docs/BUILD-REPORT.md` | 类型检查、构建产物、Gradle 结果、APK 签名与哈希、隐私扫描 |
| `docs/USAGE-REPORT.md` | 逐模块对照代码的已实现功能、未实现项与真机待验证清单 |
| `docs/PROCESS-REPORT.md` | 需求 → 选型 → 骨架 → 并行开发 → 0.2.0 增量 → 集成打包 → 验证流程 |
| `雨中客日常台账-安卓安装与使用教程.md` | 小白 / 老人向安装步骤、使用说明、FAQ 与校验值 |
| `release/雨中客日常台账-0.2.1.apk` | 调试安装包 |
| `release/雨中客日常台账-0.2.1-离线归档.zip` | 离线保存的完整源码快照、APK 与文档 |

## 数据与隐私边界

- 数据仅存本机 IndexedDB；无账号、无云端同步、无多设备同步。
- 凭证图片压缩为 JPEG dataURL 内嵌记录与备份 JSON；备份文件含全部记录与设置。
- 不接入云端 OCR / 视觉识别密钥；不登录购物平台、不自动抓取订单。
- 条码解码在本机运行；OCR worker 与语言包默认走网络 CDN，离线或失败时返回空结果并降级手动填写。
- 工程内无硬编码密钥、Token、密码或私钥；无预置个人真实业务数据。
- 卸载应用、清除应用数据或换手机前，先在设置页导出 JSON 备份。

## 交付说明

- 本版本通过**离线归档 ZIP** 交付；GitHub 暂未提供 Release 资产。源码可按上文命令使用 `package-lock.json` 经 `npm install && npm run build` 自行复现。
- 当前为 debug 签名，仅供预览；正式发布需另行配置 release keystore。

## 版本与校验值

| 项目 | 值 |
| --- | --- |
| APK 文件名 | `雨中客日常台账-0.2.1.apk` |
| 文件大小 | 6,732,698 字节（约 6.42 MB） |
| APK 文件 SHA-256 | `c7e05e18e1faeb20dbfb3409f18e3ee6f426ab335a9975c7253fa596362d4878` |
| 签名证书 SHA-256 | `b7c57c0f92359fad680fc10f05f34d1b963fba65bab29691e961f2c43bd21853` |
| 签名方案 | v1、v2 通过；v3 / v3.1 / v4 关闭（debug 包常规状态） |
