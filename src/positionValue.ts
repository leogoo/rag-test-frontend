// 合约持仓价值计算公式（线性 / USDT 本位合约）。
// 产品文档见 docs/position-value-formula.md，二者保持一致。
//
// 本文件特意保留一个真实缺陷用于演示：未知 symbol 没有合约规格时不做兜底，
// 直接读取 spec.multiplier 会抛 TypeError —— 后端会用 sourcemap 把线上压缩堆栈
// 反解回这里的源码行。

export interface ContractSpec {
  multiplier: number; // 合约乘数：每张合约对应的标的数量
  imr: number; // 起始保证金率 Initial Margin Rate
  mmr: number; // 维持保证金率 Maintenance Margin Rate
}

// 合约规格表。线上需修改: 这类规格应来自后端接口/配置中心，不应硬编码在前端。
const CONTRACT_SPECS: Record<string, ContractSpec> = {
  BTCUSDT: { multiplier: 0.001, imr: 0.01, mmr: 0.005 },
  ETHUSDT: { multiplier: 0.01, imr: 0.01, mmr: 0.005 },
};

// 模拟"昂贵的规格来源"：线上这里是一次后端接口/配置中心请求或解析。
function loadContractSpecFromSource(symbol: string): ContractSpec | undefined {
  return CONTRACT_SPECS[symbol];
}

// 优化: 合约规格是"读多写少"的热数据，每次计算持仓价值都重新获取很浪费。
//       这里加一层进程内缓存（memoize），命中后直接返回，避免重复请求/解析。
// 线上需修改: 缓存需要 TTL 与失效策略（规格调整、上新/下架币种时刷新），
//            并考虑并发与多标签页/SSR 场景；可换成带过期时间的 LRU。
const specCache = new Map<string, ContractSpec | undefined>();

// 注意：未知 symbol 仍会返回 undefined（缓存也会记住这个 undefined）。
// 线上需修改: 这里应做兜底 —— 要么抛带 symbol 上下文的业务错误，要么返回默认规格，
//            而不是把 undefined 透传给调用方导致 "Cannot read properties of undefined"。
export function getContractSpec(symbol: string): ContractSpec {
  if (specCache.has(symbol)) {
    return specCache.get(symbol) as ContractSpec;
  }
  const spec = loadContractSpecFromSource(symbol);
  specCache.set(symbol, spec);
  return spec as ContractSpec;
}

// 持仓价值（名义价值） = |size| × multiplier × markPrice
export function calcPositionValue(
  symbol: string,
  size: number,
  markPrice: number,
): number {
  const spec = getContractSpec(symbol);
  // ↓↓↓ 演示缺陷：spec 为 undefined 时这一行抛 TypeError ↓↓↓
  return Math.abs(size) * spec.multiplier * markPrice;
}

// 未实现盈亏 = (markPrice - entryPrice) × |size| × multiplier × side
export function calcUnrealizedPnl(
  symbol: string,
  size: number,
  entryPrice: number,
  markPrice: number,
): number {
  const spec = getContractSpec(symbol);
  const side = size > 0 ? 1 : -1;
  return (markPrice - entryPrice) * Math.abs(size) * spec.multiplier * side;
}

// 起始保证金 = 持仓价值 × imr
export function calcInitialMargin(
  symbol: string,
  size: number,
  markPrice: number,
): number {
  const spec = getContractSpec(symbol);
  return calcPositionValue(symbol, size, markPrice) * spec.imr;
}
