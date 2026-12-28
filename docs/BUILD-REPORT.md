# 日常台账 · 构建 / 测试 / 打包流程报告（集成版）

> 工程根目录：`/home/user/Doubao/chats/38456161185018370/daily-ledger-app`
> 版本：0.1.0（versionCode 1）｜包名：`com.daily.ledger`｜应用名：日常台账
> 集成打包时间：2026-12-28 11:40（Asia/Shanghai，UTC+8）

## 1. 任务范围

六大业务页面（今日 / 账本 / 拍照、订单、健康 / 统计）由并行任务完成后，本阶段负责集成、类型检查、生产构建、安卓打包、APK 校验、交付归档与隐私扫描。共享层契约见 `docs/CONTRACT.md`。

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

## 4. 类型检查结果

命令：`npm run typecheck`（`tsc -p tsconfig.app.json`）

结果：**通过，0 错误**（退出码 0，无 TS 诊断输出）。

## 5. 生产构建结果

命令：`npm run build`（`vite build`），产物目录 `dist/static`。

结果：**构建成功**，3224 个模块转换完成，耗时约 8.74s。

| 产物 | 大小 | gzip |
| --- | --- | --- |
| `index.html` | 0.64 kB | 0.46 kB |
| `assets/index-*.css` | 18.31 kB | 4.68 kB |
| `assets/web-*.js`（3 个） | 0.36 / 3.33 / 8.32 kB | 0.25 / 1.04 / 2.77 kB |
| `assets/src-*.js` | 18.94 kB | 7.82 kB |
| `assets/esm-*.js` | 408.42 kB | 108.57 kB |
| `assets/index-*.js` | 906.24 kB | 253.35 kB |

**构建警告**：主 chunk 超过 500 kB（Vite 体积提示，非错误）；原因包含 zxing 条码解码库与 tesseract.js OCR 运行时。未做额外拆包调整，不影响构建与安装。

### 5.1 条码 / OCR 集成方式与降级策略

| 能力 | 库 | 集成方式 | 运行状态 |
| --- | --- | --- | --- |
| 条码 / 二维码解码 | @zxing/library 0.21.3 | 拍照页动态 `import('@zxing/library')`，`BrowserMultiFormatReader.decodeFromImageElement` 解码图片元素；失败返回 `null`，不抛未捕获异常 | **本地打包进 APK，离线可运行**；解码只返回编码字符串，不推断商品名或价格 |
| 端侧文字识别（小票 / 标签 OCR） | tesseract.js 5.1.1 | 动态 `import('tesseract.js')`，`createWorker('chi_sim+eng')` 识别；任何异常 catch 后返回空字符串，页面引导人工填写 | **worker 脚本与语言包默认从 jsDelivr CDN 加载**，未把 wasm / traineddata 打包进 APK；需要网络；离线或加载失败时静默降级为空识别结果，不阻塞保存 |

- 所有 OCR / 条码结果均可人工修改；金额以用户最终确认为准，代码不编造商品名、价格或重量。
- OCR 识别率受小票版式、光线、褶皱影响；本版本未在真机完成识别准确率验证。

## 6. 安卓同步与 Gradle 打包

### 6.1 同步

命令：`npx cap copy android`

结果：Web 产物已复制到 `android/app/src/main/assets/public`，插件清单同步完成。

### 6.2 Gradle 构建

命令（在 `android/` 目录）：

```bash
/home/user/tools/gradle-8.9/bin/gradle :app:assembleDebug --no-daemon
```

结果：**BUILD SUCCESSFUL**，耗时 **100 秒（1m 39s）**。仅有 Gradle 依赖版本弃用提示，无编译错误。

## 7. APK 校验结果

| 项 | 值 |
| --- | --- |
| 构建产物路径 | `android/app/build/outputs/apk/debug/app-debug.apk` |
| 交付归档路径 | `release/日常台账-0.1.0-debug.apk` |
| 文件大小 | 6,722,583 字节（约 6.41 MB） |
| 包名 | `com.daily.ledger` |
| versionCode / versionName | `1` / `0.1.0` |
| 应用标签 | `日常台账` |
| 签名方案 | v1（JAR）true；v2（APK Signature Scheme v2）true；v3 / v3.1 / v4 false（debug 包常规状态） |
| 签名证书 SHA-256 | `b7c57c0f92359fad680fc10f05f34d1b963fba65bab29691e961f2c43bd21853` |
| 证书公钥 SHA-256 | `4f009e4c1364dfe0edd6777d9f0a69346b6866872315f4a879c73a299e59e2fb` |
| APK 文件 SHA-256 | `88bfc3a7bddc6e9b34862039c88c246742d4d7755d72898ed245da3db1b012d7` |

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
- 本阶段**未执行** `git init` / commit / push。

## 9. 风险与真机待验证项

1. **Debug 签名**：当前为开发 debug 签名；正式发布需配置 release keystore。更换签名后覆盖安装需先卸载旧包或保证签名一致。
2. **系统通知 / 后台调度**：本地通知权限、定时提醒、后台弹出能力需在 vivo / iQOO 真机验证；未授权或离线环境为空操作。
3. **系统分享与外部跳转**：不保证能直接打开豆包对话页或带图跳转搜索；系统分享面板为兜底方案，品牌差异需真机复核。
4. **OCR 网络依赖**：tesseract worker 与中文 / 英文语言包默认走 CDN；离线时识别降级为空结果。如需完全离线 OCR，后续需把 worker、core wasm 与 traineddata 纳入本地静态资源并重新验证打包体积。
5. **条码解码**：本地运行，但其在摄像头取景 / 图片元素上的识别成功率需真机验证；当前实现为图片元素解码，未接入实时取景扫码界面。
6. **图表渲染**：recharts 折线 / 饼图 / 柱状图在 WebView 内的缩放与字号跟随需真机复核；字号通过 `useChartFs` 读取 `--chart-fs` 并监听 `data-font-scale` 变化。
7. **健康数据边界**：血压、用药、喝水记录仅为个人备忘，不构成医疗诊断。
8. **无账号与云同步**：数据仅本机 IndexedDB；换设备依靠 JSON 备份导入导出，清除应用数据前须先导出备份。

## 10. 可直接引用的事实清单（命令 / 版本 / 校验值）

| 项 | 事实 |
| --- | --- |
| 构建时间 | 2026-12-28 11:40（UTC+8） |
| 应用版本 | 0.1.0（versionCode 1） |
| 包名 | com.daily.ledger |
| 类型检查 | `npm run typecheck` → 0 错误 |
| 生产构建 | `npm run build` → 成功，8.74s；主 chunk 906.24 kB（gzip 253.35 kB） |
| 安卓同步 | `npx cap copy android` → 成功 |
| Gradle 打包 | `gradle :app:assembleDebug --no-daemon` → BUILD SUCCESSFUL，100s |
| APK 大小 | 6,722,583 字节 |
| APK SHA-256 | `88bfc3a7bddc6e9b34862039c88c246742d4d7755d72898ed245da3db1b012d7` |
| 证书 SHA-256 | `b7c57c0f92359fad680fc10f05f34d1b963fba65bab29691e961f2c43bd21853` |
| 条码库 | @zxing/library 0.21.3，本地打包可用 |
| OCR 库 | tesseract.js 5.1.1，CDN 加载，失败静默降级手动填写 |
| Git | 未初始化、未提交、未推送 |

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
