# 雨中客日常台账 · 构建 / 测试 / 打包流程报告（0.2.2）

> 工程根目录：`/home/user/Doubao/chats/38456161185018370/daily-ledger-app`
> 版本：0.2.2（versionCode 4）｜包名：`com.daily.ledger`｜应用标签：雨中客日常台账
> 打包时间：2026-12-28 13:49（Asia/Shanghai，UTC+8；与 APK 文件 mtime 一致）

## 1. 任务范围

0.2.2 在 0.2.1 基础上完成：记账改为直接输入总额的极简表单；拍照 / 条码 / OCR / 称重换算从主流程界面移除（源码与数据字段保留，后续版本再评估）；加入克制 CSS 轻量动画并遵守 `prefers-reduced-motion`；视觉统一为暖米白 + 军绿 + 柔阴影；版本升至 0.2.2 / versionCode 4，重新执行类型检查、生产构建、Capacitor 同步、Gradle 打包、APK 校验与离线归档。历史 0.1.0 / 0.2.0 / 0.2.1 的实现记录见 `docs/PROCESS-REPORT.md`，共享层契约见 `docs/CONTRACT.md`。

## 2. 工具链环境

| 项 | 实测版本 / 路径 |
| --- | --- |
| Node | v22.24.0 |
| npm | 10.9.9 |
| JDK | Temurin 17.0.21.1+2，`/home/user/tools/jdk-17.0.21.1+2` |
| Gradle | 8.9，`/home/user/tools/gradle-8.9/bin/gradle` |
| Android SDK | `/home/user/android-sdk`；platform android-34；build-tools 34.0.0 |
| Capacitor | core / cli / android 6.2.4（未升级 7） |

构建前置环境变量：

```bash
export JAVA_HOME=/home/user/tools/jdk-17.0.21.1+2
export ANDROID_SDK_ROOT=/home/user/android-sdk
export ANDROID_HOME=/home/user/android-sdk
export PATH="$JAVA_HOME/bin:$PATH"
```

## 3. 前端依赖（实测安装版本）

| 依赖 | 版本 |
| --- | --- |
| react / react-dom | 19.3.1 |
| react-router-dom | 7.18.8 |
| recharts | 2.15.4 |
| date-fns | 4.4.0 |
| lucide-react | 1.96.0 |
| sonner | 2.0.8 |
| tailwindcss | 4.3.5 |
| vite | 8.4.6 |
| typescript | 5.9.3 |
| @zxing/library | 0.21.3（依赖保留在 package-lock；0.2.2 起主流程不再 import，运行时代码不进入产物） |
| tesseract.js | 5.1.1（同上，保留待后续评估，主包不加载） |
| @capacitor/camera | 6.1.3 |
| @capacitor/filesystem | 6.0.4 |
| @capacitor/local-notifications | 6.1.3 |
| @capacitor/share | 6.0.4 |
| @capacitor/app | 6.0.3（0.2.1 新增，硬件返回监听） |

## 4. 类型检查结果

命令：`npm run typecheck`（`tsc -p tsconfig.app.json`）

结果：**通过，0 错误**（退出码 0，无 TS 诊断输出）。

## 5. 生产构建结果

命令：`npm run build`（`vite build`），产物目录 `dist/static`。

结果：**构建成功**，耗时约 5.71s；主 chunk 880,292 B。

| 产物（字节） | 大小 |
| --- | --- |
| `index.html` | 663 B |
| `assets/index-*.css` | 19,134 B |
| `assets/web-*.js`（4 个） | 365 B / 676 B / 3,335 B / 8,321 B |
| `assets/index-*.js`（主 chunk） | 880,292 B |

**构建警告**：主 chunk 超过 500 kB（Vite 体积提示，非错误）；主要来自 React、路由与 recharts 图表运行时。0.2.2 起 capture 子树不再被主流程 import，经 `grep` 产物确认主 bundle 不含 zxing / tesseract 运行时代码，未再为识别库拆包。

### 5.1 条码 / OCR 旧实现留存说明（0.2.2 界面已移除，不参与当前运行）

| 能力 | 库 | 旧集成方式（留存源码） | 0.2.2 运行状态 |
| --- | --- | --- | --- |
| 条码 / 二维码解码 | @zxing/library 0.21.3 | 拍照页动态 `import('@zxing/library')`，`BrowserMultiFormatReader.decodeFromImageElement` 解码图片元素；失败返回 `null`，不抛未捕获异常 | 页面与封装保留在 `src/pages/capture/`，但 App 不再静态 import；库代码不进入当前 APK 产物。解码只返回编码字符串，不推断商品名或价格 |
| 端侧文字识别（小票 / 标签 OCR） | tesseract.js 5.1.1 | 动态 `import('tesseract.js')`，`createWorker('chi_sim+eng')` 识别；异常 catch 后返回空字符串 | 同上，当前主包不加载 worker / 语言包；后续如重新启用，需另行评估网络依赖、离线模型与包体体积 |

- 当前版本金额一律由用户手动输入；代码不编造商品名、价格、重量、商家或日期。
- 旧识别准确率未在真机验证；相关能力列为后续评估项，不在 0.2.2 交付范围内。

### 5.2 0.2.0 增量：疑似重复记账提醒（纯前端本地检测）

- 实现文件：`src/lib/duplicate.ts`、`src/pages/ledger/components/DuplicateConfirmDialog.tsx`，接入 `src/pages/ledger/components/TxFormSheet.tsx`。
- 检测规则（满足任一即候选；**金额相同不单独触发**）：
  1. 凭证图片字节 SHA-256 完全一致；
  2. 条码 / 二维码原文去空格后一致；
  3. 同收支方向、同本地日期、归一化商家相同、金额到分相等、分类相同，且两条记录创建时间相隔 ≤30 分钟。
- 候选弹窗三按钮：**查看已有记录**（关闭弹窗并跳转账本列表）、**返回修改**（保留表单内容与图片，不保存）、**仍要保存**（继续原保存逻辑）。
- 检测异常静默降级为直接保存，不阻塞记账；最多展示 3 条候选。
- **未实现**：图片感知哈希（pHash）；当前仅比对完全相同的图片字节，重拍 / 裁剪 / 调光后的相似图不在识别范围内。Transaction 实体未定义订单号字段，交易层面不做订单号指纹匹配；订单模块通过 `countedAsExpense` 与 `linkedTxId` 关联支出避免重复扣账。

## 6. 安卓同步与 Gradle 打包

### 6.1 同步

命令：`npx cap copy android`

结果：Web 产物已复制到 `android/app/src/main/assets/public`，插件清单同步完成。

### 6.2 Gradle 构建

命令（在 `android/` 目录）：

```bash
/home/user/tools/gradle-8.9/bin/gradle :app:assembleDebug --no-daemon
```

结果：**BUILD SUCCESSFUL**，耗时 **1 分 25 秒**。仅有 Gradle 依赖版本弃用提示，无编译错误。

## 7. APK 校验结果

| 项 | 值 |
| --- | --- |
| 构建产物路径 | `android/app/build/outputs/apk/debug/app-debug.apk` |
| 交付归档路径 | `release/雨中客日常台账-0.2.2.apk` |
| 文件大小 | 6,541,810 字节（约 6.24 MB） |
| 包名 | `com.daily.ledger` |
| versionCode / versionName | `4` / `0.2.2` |
| 应用标签 | 雨中客日常台账 |
| 签名方案 | v1（JAR）true；v2（APK Signature Scheme v2）true；v3 / v3.1 / v4 false（debug 包常规状态） |
| 签名证书 SHA-256 | `b7c57c0f92359fad680fc10f05f34d1b963fba65bab29691e961f2c43bd21853` |
| 证书公钥 SHA-256 | `4f009e4c1364dfe0edd6777d9f0a69346b6866872315f4a879c73a299e59e2fb` |
| APK 文件 SHA-256 | `b22a3fd401ec5326d79fafc584d7195e96327d353f5ff33ae547b6adec98b10f` |

校验命令：

```bash
BT=/home/user/android-sdk/build-tools/34.0.0
$BT/aapt2 dump badging app-debug.apk
$BT/apksigner verify --verbose --print-certs app-debug.apk
sha256sum app-debug.apk
```

## 8. 隐私 / 密钥扫描结果

- 未发现 `.env`、`.env.*`、`*.keystore`、`*.jks`、`keystore.properties`、`key.properties` 文件。
- `src/` 与安卓 Gradle 配置中未发现硬编码 API Key、Secret、Access Token、密码或私钥。
- 工程内未预置个人真实业务数据；初始状态为空记录（`createEmptyState()`）。
- `.gitignore` 已排除：`node_modules/`、`dist/`、`android/.gradle/`、`android/app/build/`、`android/local.properties`、签名材料、`.env`、`release/`、`*.apk`。
- 离线归档 ZIP 打包时另行排除 `local.properties`、`.git`、构建缓存与日志；本报告与交付包不含本机路径密钥或个人数据。
- 本轮**未执行** `git init` / add / commit / push。

## 9. 风险与真机待验证项

1. **Debug 签名**：当前为开发 debug 签名；正式发布需配置 release keystore。更换签名后覆盖安装需先卸载旧包或保证签名一致。
2. **系统通知 / 后台调度**：本地通知权限、定时提醒、后台弹出能力需在 vivo / iQOO 真机验证；未授权或离线环境为空操作。
3. **系统分享与外部跳转**：不保证能直接打开豆包对话页或带图跳转搜索；系统分享面板为兜底方案，品牌差异需真机复核。
4. **识别能力已从界面移除（后续评估）**：0.2.2 不再提供条码 / OCR / 称重换算入口；旧 zxing、tesseract 代码与依赖保留在源码中，当前主包不加载。如需重新启用，需另行评估网络中文语言包、离线模型、摄像头取景识别成功率、包体体积与真机表现。Google ML Kit 文字识别（`@capacitor-mlkit/text-recognition`）此前因 Capacitor 6 兼容性、中文离线模型、包体体积与真机风险未验证而未接入，列为后续评估项。
5. **历史识别字段只读留存**：旧记录中的图片、条码、称重信息在账本中只读展示；新记录这些字段留空。字段未删除、未清库、未做迁移，旧数据兼容性经代码逻辑走查确认，未在真机做旧版本升级覆盖安装验证。
6. **重复检测局限**：仅完全相同图片字节 + 条码 + 30 分钟内相似指纹；pHash 相似图识别、订单号指纹未实现；弹窗只提醒不拦截，分次支付 / 代购可手动选择仍要保存。
7. **图表渲染**：recharts 折线 / 饼图 / 柱状图在 WebView 内的缩放与字号跟随需真机复核；字号通过 `useChartFs` 读取 `--chart-fs` 并监听 `data-font-scale` 变化。
8. **健康数据边界**：血压、用药、喝水记录仅为个人备忘，不构成医疗诊断。
9. **无账号与云同步**：数据仅本机 IndexedDB；换设备依靠 JSON 备份导入导出，清除应用数据前须先导出备份。

## 10. 可直接引用的事实清单（命令 / 版本 / 校验值）

| 项 | 事实 |
| --- | --- |
| 打包时间 | 2026-12-28 13:49（UTC+8，与 APK 文件 mtime 一致） |
| 应用版本 | 0.2.2（versionCode 4） |
| 包名 | com.daily.ledger |
| 类型检查 | `npm run typecheck` → 0 错误 |
| 生产构建 | `npm run build` → 成功，5.71s；主 chunk 880,292 B |
| 安卓同步 | `npx cap copy android` → 成功 |
| Gradle 打包 | `gradle :app:assembleDebug --no-daemon` → BUILD SUCCESSFUL，1m25s |
| APK 大小 | 6,541,810 字节 |
| APK SHA-256 | `b22a3fd401ec5326d79fafc584d7195e96327d353f5ff33ae547b6adec98b10f` |
| 离线归档 ZIP | `release/雨中客日常台账-0.2.2-离线归档.zip`（归档大小与 SHA-256 见最终交付汇总） |
| 证书 SHA-256 | `b7c57c0f92359fad680fc10f05f34d1b963fba65bab29691e961f2c43bd21853` |
| 条码库 | @zxing/library 0.21.3，依赖留存；0.2.2 主包不加载、界面不展示 |
| OCR 库 | tesseract.js 5.1.1，依赖留存；0.2.2 主包不加载、界面不展示 |
| Git | 未提交、未推送 |

## 11. 复现步骤

```bash
cd /home/user/Doubao/chats/38456161185018370/daily-ledger-app
export JAVA_HOME=/home/user/tools/jdk-17.0.21.1+2
export ANDROID_SDK_ROOT=/home/user/android-sdk
export ANDROID_HOME=/home/user/android-sdk
export PATH="$JAVA_HOME/bin:$PATH"

npm install
npm run typecheck
npm run build
npx cap copy android
cd android
/home/user/tools/gradle-8.9/bin/gradle :app:assembleDebug --no-daemon
```
