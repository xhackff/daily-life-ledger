# 雨中客日常台账 · 构建 / 测试 / 打包流程报告（0.2.1）

> 工程根目录：`/home/user/Doubao/chats/38456161185018370/daily-ledger-app`
> 版本：0.2.1（versionCode 3）｜包名：`com.daily.ledger`｜应用标签：雨中客日常台账
> 打包时间：2026-12-28 12:16（Asia/Shanghai，UTC+8；与 APK 文件 mtime 一致）

## 1. 任务范围

在 0.1.0 集成版基础上，完成 0.2.0 增量需求（防重复记账提醒、输入框手写 / 语音现状审计）的集成、类型检查、生产构建、安卓打包、APK 校验、交付归档与隐私扫描。共享层契约见 `docs/CONTRACT.md`。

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
| @zxing/library | 0.21.3 |
| tesseract.js | 5.1.1 |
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

结果：**构建成功**，耗时约 8.61s；主 chunk 918,055 B。

| 产物（字节） | 大小 |
| --- | --- |
| `index.html` | 663 B |
| `assets/index-*.css` | 18,682 B |
| `assets/web-*.js`（4 个） | 365 B / 676 B / 3,335 B / 8,321 B |
| `assets/src-*.js` | 18,946 B |
| `assets/esm-*.js` | 408,422 B |
| `assets/index-*.js`（主 chunk） | 918,055 B |

**构建警告**：主 chunk 超过 500 kB（Vite 体积提示，非错误）；原因包含 zxing 条码解码库与 tesseract.js OCR 运行时。未做额外拆包调整，不影响构建与安装。

### 5.1 条码 / OCR 集成方式与降级策略

| 能力 | 库 | 集成方式 | 运行状态 |
| --- | --- | --- | --- |
| 条码 / 二维码解码 | @zxing/library 0.21.3 | 拍照页动态 `import('@zxing/library')`，`BrowserMultiFormatReader.decodeFromImageElement` 解码图片元素；失败返回 `null`，不抛未捕获异常 | **本地打包进 APK，离线可运行**；解码只返回编码字符串，不推断商品名或价格 |
| 端侧文字识别（小票 / 标签 OCR） | tesseract.js 5.1.1 | 动态 `import('tesseract.js')`，`createWorker('chi_sim+eng')` 识别；任何异常 catch 后返回空字符串，页面按四态提示引导人工填写 | **worker 脚本与语言包默认从 jsDelivr CDN 加载**，未把 wasm / traineddata 打包进 APK；需要网络；离线或加载失败时给出状态提示后降级为空识别结果，不阻塞保存 |

- 所有 OCR / 条码结果均可人工修改；金额以用户最终确认为准，代码不编造商品名、价格或重量。
- OCR 识别率受小票版式、光线、褶皱影响；本版本未在真机完成识别准确率验证。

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

结果：**BUILD SUCCESSFUL**，耗时 **1 分 29 秒**。仅有 Gradle 依赖版本弃用提示，无编译错误。

## 7. APK 校验结果

| 项 | 值 |
| --- | --- |
| 构建产物路径 | `android/app/build/outputs/apk/debug/app-debug.apk` |
| 交付归档路径 | `release/雨中客日常台账-0.2.1.apk` |
| 文件大小 | 6,732,698 字节（约 6.42 MB） |
| 包名 | `com.daily.ledger` |
| versionCode / versionName | `3` / `0.2.1` |
| 应用标签 | 雨中客日常台账 |
| 签名方案 | v1（JAR）true；v2（APK Signature Scheme v2）true；v3 / v3.1 / v4 false（debug 包常规状态） |
| 签名证书 SHA-256 | `b7c57c0f92359fad680fc10f05f34d1b963fba65bab29691e961f2c43bd21853` |
| 证书公钥 SHA-256 | `4f009e4c1364dfe0edd6777d9f0a69346b6866872315f4a879c73a299e59e2fb` |
| APK 文件 SHA-256 | `c7e05e18e1faeb20dbfb3409f18e3ee6f426ab335a9975c7253fa596362d4878` |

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
4. **OCR 网络依赖**：tesseract worker 与中文 / 英文语言包默认走 CDN；离线时识别给出状态提示后降级为空结果。如需完全离线 OCR，后续需把 worker、core wasm 与 traineddata 纳入本地静态资源并重新验证打包体积。Google ML Kit 文字识别（`@capacitor-mlkit/text-recognition`）本轮因 Capacitor 6 兼容性、中文离线模型、包体体积与真机风险未验证而未接入，列为后续评估项。
5. **条码解码**：本地运行，但其在摄像头取景 / 图片元素上的识别成功率需真机验证；当前实现为图片元素解码，未接入实时取景扫码界面。
6. **重复检测局限**：仅完全相同图片字节 + 条码 + 30 分钟内相似指纹；pHash 相似图识别、订单号指纹未实现；弹窗只提醒不拦截，分次支付 / 代购可手动选择仍要保存。
7. **图表渲染**：recharts 折线 / 饼图 / 柱状图在 WebView 内的缩放与字号跟随需真机复核；字号通过 `useChartFs` 读取 `--chart-fs` 并监听 `data-font-scale` 变化。
8. **健康数据边界**：血压、用药、喝水记录仅为个人备忘，不构成医疗诊断。
9. **无账号与云同步**：数据仅本机 IndexedDB；换设备依靠 JSON 备份导入导出，清除应用数据前须先导出备份。

## 10. 可直接引用的事实清单（命令 / 版本 / 校验值）

| 项 | 事实 |
| --- | --- |
| 打包时间 | 2026-12-28 12:55（UTC+8，与 APK 文件 mtime 一致） |
| 应用版本 | 0.2.1（versionCode 3） |
| 包名 | com.daily.ledger |
| 类型检查 | `npm run typecheck` → 0 错误 |
| 生产构建 | `npm run build` → 成功，8.61s；主 chunk 918,055 B |
| 安卓同步 | `npx cap copy android` → 成功 |
| Gradle 打包 | `gradle :app:assembleDebug --no-daemon` → BUILD SUCCESSFUL，1m29s |
| APK 大小 | 6,732,698 字节 |
| APK SHA-256 | `c7e05e18e1faeb20dbfb3409f18e3ee6f426ab335a9975c7253fa596362d4878` |
| 证书 SHA-256 | `b7c57c0f92359fad680fc10f05f34d1b963fba65bab29691e961f2c43bd21853` |
| 条码库 | @zxing/library 0.21.3，本地打包可用 |
| OCR 库 | tesseract.js 5.1.1，CDN 加载，失败给出状态提示后降级手动填写 |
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
