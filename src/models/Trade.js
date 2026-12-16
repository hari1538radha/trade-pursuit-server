import mongoose from 'mongoose';

const tradeSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    mode: { type: String, enum: ['live', 'paper'], default: 'live' },
    noTrade: { type: Boolean, default: false }, // "No Trade Day" entry
    date: { type: String, required: true }, // YYYY-MM-DD (trader's local day)
    symbol: { type: String, uppercase: true, trim: true, maxlength: 20, default: '' },
    assetClass: { type: String, default: 'Futures' },
    tradeType: { type: String, default: 'Day' },
    direction: { type: String, enum: ['long', 'short'], default: 'long' },
    session: { type: String, default: '' },
    followedPlan: { type: Boolean, default: true },
    accounts: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Account' }],
    entry: Number,
    exit: Number,
    pnl: { type: Number, default: 0 },
    size: Number,
    plannedRR: Number,
    realizedRR: Number,
    entryTime: String,
    exitTime: String,
    stopLoss: Number,
    target: Number,
    partials: [{ price: Number, size: Number, _id: false }],
    addOns: [{ price: Number, size: Number, _id: false }],
    mae: Number,
    mfe: Number,
    exitReason: String,
    exitHow: { type: String, default: '' }, // how it ended: sl | tp | manual | be
    slMoved: { type: String, default: '' }, // moved the stop during the trade: no | tighter | wider
    playbook: String,
    targets: [String],
    confluences: [String],
    confirmations: [String],
    bonus: [String],
    postLoss: { type: String, default: 'No revenge trade' },
    emotionsPos: [String],
    emotionsNeg: [String],
    grade: { type: String, enum: ['A+', 'A', 'B', 'C', 'F', ''], default: '' },
    notes: { type: String, maxlength: 5000 },
    images: { type: [String], validate: (v) => v.length <= 6 }, // URLs or small data URLs
    checklist: [Boolean],
    // Indian market (NSE/BSE) trades: P&L is in ₹ and kept apart from the USD journal
    market: { type: String, enum: ['GLOBAL', 'IN', 'US'], default: 'GLOBAL' },
    contract: {
      type: new mongoose.Schema({
        status: { type: String, enum: ['planned','closed'], required: true },
        segment: { type: String, enum: ['options','futures'], required: true },
        expiry: String, strike: Number, right: {type:String, enum:['call','put']},
        contracts: Number, multiplier: Number, gross: Number, fees: Number,
        feeSource: String, product: String, exchange: String,
        original: { date: String, entry: Number, stopLoss: Number, target: Number, notes: String },
      }, { _id: false }), default: undefined,
    },
    india: {
      segment: { type: String, enum: ['equity', 'futures', 'options'] },
      product: { type: String, enum: ['MIS', 'CNC', 'NRML'] }, // intraday, delivery, carry-forward
      exchange: { type: String, enum: ['NSE', 'BSE'] },
      underlying: String, // NIFTY, BANKNIFTY, RELIANCE…
      expiry: String, // YYYY-MM-DD
      strike: Number,
      optionType: { type: String, enum: ['CE', 'PE'] },
      lots: Number,
      lotSize: Number,
      qty: Number, // shares, or lots × lot size
      gross: Number, // ₹ before charges
      charges: { brokerage: Number, stt: Number, exchange: Number, sebi: Number, stamp: Number, gst: Number, total: Number, _id: false },
      broker: String,
      _id: false,
    },
    // Logged while a guardrail was locked: the reason typed to go past it
    ruleBreak: { type: String, default: '' },
  },
  { timestamps: true }
);

tradeSchema.index({ user: 1, date: -1, createdAt: -1, _id: -1 });
tradeSchema.index({ user: 1, accounts: 1 });
tradeSchema.index({ user: 1, market: 1, date: -1 });

tradeSchema.set('toJSON', {
  transform: (_d, r) => {
    r.id = String(r._id);
    delete r._id;
    delete r.__v;
    return r;
  },
});

export const Trade = mongoose.model('Trade', tradeSchema);
