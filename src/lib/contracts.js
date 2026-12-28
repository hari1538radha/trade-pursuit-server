import { z } from 'zod';

const price = z.number().finite().min(0).max(1e9);
const tags = z.array(z.string().trim().min(1).max(60)).max(30).optional();
const excursion = z.number().finite().min(0).max(1e12).nullable().optional();
const count = z.number().int().positive().max(1e6);
const round = (n) => Math.round(n * 100) / 100;

export const contractInput = z
  .object({
    market: z.enum(['IN', 'US']),
    mode: z.enum(['live', 'paper']),
    date: z.iso.date(),
    symbol: z.string().trim().min(1).max(20).toUpperCase(),
    direction: z.enum(['long', 'short']),
    entry: price.positive(),
    exit: price.nullable(),
    stopLoss: price.nullable(),
    target: price.nullable(),
    entryTime: z.union([z.iso.time({ precision: -1 }), z.literal('')]).optional(),
    exitTime: z.union([z.iso.time({ precision: -1 }), z.literal('')]).optional(),
    playbook: z.string().trim().max(60),
    notes: z.string().max(5000),
    confluences: tags,
    emotionsPos: tags,
    emotionsNeg: tags,
    exitHow: z.enum(['', 'sl', 'tp', 'manual', 'be']).optional(),
    mae: excursion,
    mfe: excursion,
    followedPlan: z.boolean(),
    ruleBreak: z.string().max(300).optional(),
    grade: z.enum(['', 'A+', 'A', 'B', 'C', 'F']).optional(),
    contract: z.object({
      status: z.enum(['planned', 'closed']),
      segment: z.enum(['options', 'futures']),
      expiry: z.iso.date(),
      strike: price.positive().nullable(),
      right: z.enum(['call', 'put']).nullable(),
      contracts: count,
      multiplier: price.positive().max(1e7),
      fees: price,
      exchange: z.enum(['US', 'NSE', 'BSE']),
      feeSource: z.enum(['manual', 'estimate']),
      product: z.enum(['MIS', 'NRML']).optional(),
    }),
  })
  .superRefine((t, ctx) => {
    const c = t.contract;
    const issue = (path, message) => ctx.addIssue({ code: 'custom', path: [path], message });
    if (c.expiry < t.date) issue('date', 'Entry cannot follow contract expiry');
    if ((t.market === 'US') !== (c.exchange === 'US')) issue('market', 'Exchange and market must agree');
    if (t.market === 'US' && c.feeSource !== 'manual') issue('contract', 'Use the broker fee for US trades');
    if (t.market === 'IN' && !Number.isInteger(c.multiplier))
      issue('contract', 'Lot size must be a whole number');
    if (c.segment === 'options' ? !c.strike || !c.right : c.strike != null || c.right != null)
      issue('contract', 'Only options require a strike and a call or put');
    if (c.status === 'closed' && t.exit == null) issue('exit', 'A completed trade needs an exit');
    if (c.status === 'planned' && (t.exit != null || t.stopLoss == null || t.target == null))
      issue('contract', 'A plan needs a stop, target and no exit');
    if (
      c.status === 'planned' &&
      (t.direction === 'long'
        ? !(t.stopLoss < t.entry && t.entry < t.target)
        : !(t.target < t.entry && t.entry < t.stopLoss))
    )
      issue('contract', 'Check the stop and target against the trade direction');
    if (Math.max(t.entry, t.exit ?? 0, t.target ?? 0, t.stopLoss ?? 0) * c.contracts * c.multiplier > 1e12)
      issue('contract', 'Contract value is too large');
  });

// Recompute financial fields on the server. A saved plan has no realized result.
export function contractDocument(input, prior) {
  const t = contractInput.parse(input);
  const c = t.contract;
  const qty = c.contracts * c.multiplier;
  const gross =
    c.status === 'closed' ? round((t.exit - t.entry) * (t.direction === 'short' ? -1 : 1) * qty) : null;
  const fees = round(c.fees);
  const original =
    prior?.contract?.status === 'planned' && c.status === 'closed'
      ? {
          entry: prior.entry,
          stopLoss: prior.stopLoss,
          target: prior.target,
          date: prior.date,
          notes: prior.notes,
        }
      : prior?.contract?.original;
  return {
    ...t,
    accounts: [],
    noTrade: false,
    session: c.exchange,
    assetClass: c.segment === 'options' ? 'Options' : 'Futures',
    size: qty,
    pnl: gross == null ? null : round(gross - fees),
    contract: { ...c, gross, fees, original },
    ...(t.market === 'IN' && {
      india: {
        segment: c.segment,
        product: c.product || 'NRML',
        exchange: c.exchange,
        underlying: t.symbol,
        expiry: c.expiry,
        strike: c.strike,
        optionType: c.right ? (c.right === 'call' ? 'CE' : 'PE') : null,
        lots: c.contracts,
        lotSize: c.multiplier,
        qty,
        gross,
        charges: { total: fees },
      },
    }),
  };
}

export const progressGoals = z.partialRecord(
  z.enum([
    'live-evals',
    'live-funded',
    'live-IN',
    'live-US',
    'paper-evals',
    'paper-funded',
    'paper-IN',
    'paper-US',
  ]),
  z.object({ start: z.iso.date(), amount: price.positive(), discipline: z.number().int().min(1).max(100) }),
);
