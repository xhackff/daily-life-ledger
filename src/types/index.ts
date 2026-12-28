/* ─────────────────────────────────────────────────────────────
   雨中客日常台账 · 全局类型定义（冻结契约一部分，改动需同步 docs/CONTRACT.md）
   所有实体存于本地 IndexedDB 单文档；图片为压缩后 JPEG dataURL 内嵌。
   ───────────────────────────────────────────────────────────── */

/** 通用唯一 id（本地生成，时间戳 + 随机串） */
export type Id = string;

/** ISO 日期时间字符串（本地时区，date-fns 格式化展示） */
export type ISODateTime = string;

/* ───────────────────────── 枚举（字符串联合类型） ───────────────────────── */

/** 日结结算状态：已结 / 部分结算 / 未结 */
export type PayStatus = 'paid' | 'partial' | 'unpaid';

/** 收支方向 */
export type TxType = 'expense' | 'income';

/** 支出分类 */
export type ExpenseCategory = '餐饮' | '交通' | '超市' | '其他';

/** 收入分类 */
export type IncomeCategory = '日结工资' | '兼职' | '退款' | '其他';

/** 支付方式 */
export type PaymentMethod = '现金' | '微信' | '支付宝' | '银行卡' | '其他';

/** 网购平台 */
export type ShopPlatform =
  | '淘宝'
  | '京东'
  | '拼多多'
  | '抖音'
  | '快手'
  | '美团'
  | '其他';

/** 订单状态 */
export type OrderStatus =
  | 'pending_shipment' // 待发货
  | 'shipped' // 运输中
  | 'await_pickup' // 待取件
  | 'pickedup' // 已取件
  | 'returned' // 已退货
  | 'aftersale'; // 售后中

/** 测量手臂 */
export type BPArm = 'left' | 'right';

/** 血压测量时段 */
export type BPPeriod = 'morning' | 'evening' | 'after_exercise' | 'other';

/** 服药打卡结果 */
export type MedTakeResult = 'taken' | 'remind_later' | 'skipped';

/** 字号档位：标准 / 大（默认） / 特大 */
export type FontScale = 'standard' | 'large' | 'xlarge';

/** 凭证类型：纸质小票 / 超市称重袋标签 / 截图 / 其他 */
export type EvidenceKind = 'receipt' | 'weigh_label' | 'screenshot' | 'other';

/** 称重标签重量单位 */
export type WeightUnit = 'kg' | 'g';

/** 称重标签单价计价单位（元/kg 或 元/g） */
export type PriceUnit = 'kg' | 'g';

/** 小票 / 称重标签识别出的商品明细（全部可人工修改） */
export interface ReceiptItem {
  /** 商品名（识别不到可留空，由用户手填） */
  name: string;
  /** 数量 */
  qty: number | null;
  /** 单价 */
  unitPrice: number | null;
  /** 小计 / 金额 */
  subtotal: number | null;
}

/* ───────────────────────── 1. 日结工作打卡 ───────────────────────── */

export interface WorkCheckin {
  id: Id;
  /** 记录日期 YYYY-MM-DD */
  date: string;
  /** 上班时间 HH:mm，可为空（未打卡上班） */
  clockIn: string | null;
  /** 下班时间 HH:mm，可为空 */
  clockOut: string | null;
  /** 工时（分钟）；由上下班时间推算，可手工覆盖 */
  workMinutes: number | null;
  /** 工作内容 / 班次名称 */
  shiftName: string;
  /** 当日日结金额（元） */
  amount: number;
  payStatus: PayStatus;
  paymentMethod: PaymentMethod;
  note: string;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

/* ───────────────────────── 2. 日常收支记账 ───────────────────────── */

export interface Transaction {
  id: Id;
  type: TxType;
  /** 支出分类或收入分类（按 type 取用对应联合类型） */
  category: ExpenseCategory | IncomeCategory;
  /** 子分类（如午餐 / 车费 / 日用品），可为空 */
  subCategory: string;
  amount: number;
  /** 发生时间 ISO */
  occurredAt: ISODateTime;
  /** 商家 / 来源 */
  merchant: string;
  paymentMethod: PaymentMethod;
  note: string;
  /** 关联凭证照片（小票 / 称重标签 / 截图，JPEG dataURL），可为空 */
  receiptImage: string | null;
  /** 凭证类型（小票 / 称重标签 / 截图 / 其他） */
  evidenceKind?: EvidenceKind;
  /** 识别出的条码 / 二维码原始编码（条码通常只含编码，不含价格） */
  barcode?: string;
  /** 小票 / 标签识别出的商品明细（可人工增删改） */
  items?: ReceiptItem[];
  /** 称重标签：净重 */
  weight?: number | null;
  /** 重量单位 kg / g */
  weightUnit?: WeightUnit;
  /** 称重标签：单价 */
  unitPrice?: number | null;
  /** 单价计价单位 元/kg 或 元/g */
  priceUnit?: PriceUnit;
  /** 数量（称重标签可能与重量一致，也可能是件数） */
  quantity?: number | null;
  /** 端侧 OCR 原始文本（便于核对，不直接作为金额结论） */
  ocrText?: string;
  /** 关联日结打卡 id（收入记录可挂到当天工作） */
  linkedWorkId: Id | null;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

/* ───────────────────────── 3. 网购订单 / 取件码 ───────────────────────── */

export interface Order {
  id: Id;
  platform: ShopPlatform;
  /** 商品名称 */
  title: string;
  /** 规格 / 颜色等描述 */
  spec: string;
  quantity: number;
  /** 订单金额（元） */
  amount: number;
  /** 订单号（掩码存储展示，原始号可由眼睛切换查看） */
  orderNo: string;
  /** 快递单号 */
  expressNo: string;
  /** 快递公司 */
  expressCompany: string;
  /** 取件码 */
  pickupCode: string;
  /** 驿站 / 快递柜位置 */
  station: string;
  status: OrderStatus;
  orderedAt: ISODateTime | null;
  shippedAt: ISODateTime | null;
  arrivedAt: ISODateTime | null;
  /** 取件截止时间 */
  deadlineAt: ISODateTime | null;
  note: string;
  /** 订单 / 短信截图（JPEG dataURL） */
  screenshot: string | null;
  /** 是否已计入日常支出（避免重复扣账） */
  countedAsExpense: boolean;
  /** 若已记账，关联收支记录 id */
  linkedTxId: Id | null;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

/* ───────────────────────── 4. 血压记录 ───────────────────────── */

export interface HealthBP {
  id: Id;
  measuredAt: ISODateTime;
  /** 收缩压（高压）mmHg */
  systolic: number;
  /** 舒张压（低压）mmHg */
  diastolic: number;
  /** 脉搏 / 心率 bpm */
  pulse: number | null;
  arm: BPArm;
  period: BPPeriod;
  note: string;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

/* ───────────────────────── 5. 用药与服药打卡 ───────────────────────── */

export interface Medication {
  id: Id;
  /** 药名 */
  name: string;
  /** 剂量（如“1 片 / 5ml”） */
  dosage: string;
  /** 计划服用时间 HH:mm 列表（早 / 晚等多个时间点） */
  times: string[];
  /** 是否启用提醒 */
  remindEnabled: boolean;
  note: string;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface MedLog {
  id: Id;
  medicationId: Id;
  /** 服药日期 YYYY-MM-DD */
  date: string;
  /** 计划时间 HH:mm */
  plannedTime: string;
  result: MedTakeResult;
  /** 实际服药时间，可为空（延后 / 跳过） */
  takenAt: ISODateTime | null;
  note: string;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

/* ───────────────────────── 6. 喝水记录 ───────────────────────── */

export interface WaterLog {
  id: Id;
  /** 记录日期 YYYY-MM-DD */
  date: string;
  /** 饮水量 ml */
  amountMl: number;
  loggedAt: ISODateTime;
  note: string;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

/* ───────────────────────── 7. 应用设置 ───────────────────────── */

export interface ReminderSetting {
  /** 是否启用该提醒 */
  enabled: boolean;
  /** 提醒时间 HH:mm 列表 */
  times: string[];
}

export interface AppSettings {
  /** 字号档位，默认 'large' */
  fontScale: FontScale;
  /** 每日喝水目标 ml（用户自填，不做医学建议） */
  waterGoalMl: number;
  medicationReminder: ReminderSetting;
  waterReminder: ReminderSetting;
  /** 顶部自定义备注 / 个人签名，可为空 */
  greeting: string;
}

/* ───────────────────────── 应用状态根文档 ───────────────────────── */

export interface StateMeta {
  /** 数据结构版本号，导入校验用 */
  version: number;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface AppState {
  workCheckins: WorkCheckin[];
  transactions: Transaction[];
  orders: Order[];
  healthBP: HealthBP[];
  medications: Medication[];
  medLogs: MedLog[];
  waterLogs: WaterLog[];
  settings: AppSettings;
  meta: StateMeta;
}

/** 集合名 → 对应实体类型，供 Context upsert/remove 约束 */
export type CollectionName =
  | 'workCheckins'
  | 'transactions'
  | 'orders'
  | 'healthBP'
  | 'medications'
  | 'medLogs'
  | 'waterLogs';

export type CollectionItem<C extends CollectionName> = AppState[C] extends (infer T)[]
  ? T
  : never;
