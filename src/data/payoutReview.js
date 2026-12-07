// The owner's own payout review. Only the super admin can import it (POST /api/me/props/import-review).
// From 'Funded Account Purchases vs Payouts' review (Sep 2025 – 27 Oct 2026), synced with the Niyo statement to 26 Nov 2026:
// Niyo card statement purchases (not bank-verified), October purchases you reported, Rise payout history.
// Payouts: from the Rise invoices and withdrawal history. Rupee withdrawals are valued at that day's USD/INR close,
// so the gap between the payout and the rupees received shows up as a charge ('other' = conversion cost).
// A row with `was` corrects one imported earlier with that date and fee (the import updates it in place instead of adding it again).
export const REVIEW_SOURCE = 'Funded Account Payout vs Purchase Review, Oct 2026';
export const REVIEW_PURCHASES = [
{
"date": "2025-09-21",
"firm": "FundedNext",
"fee": 59.0,
"inr": 5212.66,
"note": "",
"status": ""
},
{
"date": "2025-09-27",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3552.11,
"note": "",
"status": ""
},
{
"date": "2025-10-01",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3555.87,
"note": "",
"status": ""
},
{
"date": "2025-10-22",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3519.08,
"note": "",
"status": ""
},
{
"date": "2025-10-29",
"firm": "FundedNext",
"fee": 59.99,
"inr": 5304.91,
"note": "",
"status": ""
},
{
"date": "2025-11-18",
"firm": "FundingPips",
"fee": 44.0,
"inr": 3905.14,
"note": "",
"status": ""
},
{
"date": "2025-11-28",
"firm": "FundingPips",
"fee": 74.25,
"inr": 6639.13,
"note": "",
"status": ""
},
{
"date": "2026-01-15",
"firm": "Paysagi Goa",
"fee": 49.0,
"inr": 4424.82,
"note": "Card narration \"fundedtra\u2026\"; company unconfirmed",
"status": ""
},
{
"date": "2026-02-12",
"firm": "Five Percent",
"fee": 74.46,
"inr": 6723.83,
"note": "USD value estimated from INR",
"status": ""
},
{
"date": "2026-03-19",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3705.8,
"note": "",
"status": ""
},
{
"date": "2026-03-23",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3753.75,
"note": "",
"status": ""
},
{
"date": "2026-03-30",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3794.09,
"note": "",
"status": ""
},
{
"date": "2026-04-20",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3719.3,
"note": "",
"status": ""
},
{
"date": "2026-04-20",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3719.3,
"note": "",
"status": ""
},
{
"date": "2026-04-20",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3719.3,
"note": "",
"status": ""
},
{
"date": "2026-04-21",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3729.88,
"note": "",
"status": ""
},
{
"date": "2026-04-22",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3745.46,
"note": "",
"status": ""
},
{
"date": "2026-05-21",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3878.79,
"note": "",
"status": ""
},
{
"date": "2026-05-21",
"firm": "FundingPips",
"fee": 55.0,
"inr": 5333.33,
"note": "",
"status": ""
},
{
"date": "2026-05-26",
"firm": "FundingPips",
"fee": 55.0,
"inr": 5297.32,
"note": "",
"status": ""
},
{
"date": "2026-05-26",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3852.6,
"note": "",
"status": ""
},
{
"date": "2026-05-27",
"firm": "FundingPips",
"fee": 49.5,
"inr": 4737.66,
"note": "",
"status": ""
},
{
"date": "2026-05-29",
"firm": "FundingPips",
"fee": 44.0,
"inr": 4215.29,
"note": "",
"status": ""
},
{
"date": "2026-05-29",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3832.08,
"note": "",
"status": ""
},
{
"date": "2026-06-01",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3828.41,
"note": "",
"status": ""
},
{
"date": "2026-06-01",
"firm": "FundingPips",
"fee": 49.5,
"inr": 4737.66,
"note": "",
"status": ""
},
{
"date": "2026-06-01",
"firm": "FundingPips",
"fee": 49.5,
"inr": 4737.66,
"note": "",
"status": ""
},
{
"date": "2026-06-01",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3828.41,
"note": "",
"status": ""
},
{
"date": "2026-06-01",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3828.41,
"note": "",
"status": ""
},
{
"date": "2026-06-02",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3802.9,
"note": "",
"status": ""
},
{
"date": "2026-06-02",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3802.9,
"note": "",
"status": ""
},
{
"date": "2026-06-03",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3811.7,
"note": "",
"status": ""
},
{
"date": "2026-06-05",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3832.0,
"note": "",
"status": ""
},
{
"date": "2026-06-05",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3832.0,
"note": "",
"status": ""
},
{
"date": "2026-06-05",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3832.0,
"note": "",
"status": ""
},
{
"date": "2026-06-08",
"firm": "FundingPips",
"fee": 49.5,
"inr": 4741.47,
"note": "",
"status": ""
},
{
"date": "2026-06-08",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3831.49,
"note": "",
"status": ""
},
{
"date": "2026-06-08",
"firm": "FundingPips",
"fee": 49.5,
"inr": 4741.47,
"note": "",
"status": ""
},
{
"date": "2026-06-08",
"firm": "FundingPips",
"fee": 55.0,
"inr": 5268.3,
"note": "",
"status": ""
},
{
"date": "2026-06-09",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3829.29,
"note": "",
"status": ""
},
{
"date": "2026-06-17",
"firm": "FundingPips",
"fee": 44.0,
"inr": 4168.21,
"note": "",
"status": ""
},
{
"date": "2026-06-17",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3789.28,
"note": "",
"status": ""
},
{
"date": "2026-06-17",
"firm": "FundingPips",
"fee": 44.0,
"inr": 4168.21,
"note": "",
"status": ""
},
{
"date": "2026-06-17",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3789.28,
"note": "",
"status": ""
},
{
"date": "2026-06-22",
"firm": "FundingPips",
"fee": 49.5,
"inr": 4680.23,
"note": "",
"status": ""
},
{
"date": "2026-06-22",
"firm": "FundingPips",
"fee": 49.5,
"inr": 4680.23,
"note": "",
"status": ""
},
{
"date": "2026-06-29",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3776.76,
"note": "",
"status": ""
},
{
"date": "2026-06-29",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3776.76,
"note": "",
"status": ""
},
{
"date": "2026-07-03",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3816.39,
"note": "",
"status": ""
},
{
"date": "2026-07-03",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3816.39,
"note": "",
"status": ""
},
{
"date": "2026-07-07",
"firm": "FundingPips",
"fee": 44.0,
"inr": 4201.44,
"note": "",
"status": ""
},
{
"date": "2026-07-16",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3853.6,
"note": "",
"status": ""
},
{
"date": "2026-07-17",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3855.2,
"note": "",
"status": ""
},
{
"date": "2026-08-10",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3814.79,
"note": "",
"status": ""
},
{
"date": "2026-08-17",
"firm": "FundingPips",
"fee": 55.0,
"inr": 5250.3,
"note": "",
"status": ""
},
{
"date": "2026-08-20",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3830.9,
"note": "",
"status": ""
},
{
"date": "2026-08-25",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3830.21,
"note": "",
"status": ""
},
{
"date": "2026-08-25",
"firm": "FundingPips",
"fee": 66.0,
"inr": 6319.84,
"note": "",
"status": ""
},
{
"date": "2026-08-26",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3829.8,
"note": "",
"status": ""
},
{
"date": "2026-08-27",
"firm": "FundingPips",
"fee": 56.1,
"inr": 5354.18,
"note": "",
"status": ""
},
{
"date": "2026-08-27",
"firm": "FundingPips",
"fee": 44.0,
"inr": 4199.35,
"note": "",
"status": ""
},
{
"date": "2026-09-03",
"firm": "FundingPips",
"fee": 56.1,
"inr": 5328.65,
"note": "",
"status": ""
},
{
"date": "2026-09-03",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3799.39,
"note": "",
"status": ""
},
{
"date": "2026-09-07",
"firm": "FundingPips",
"fee": 51.48,
"inr": 4866.38,
"note": "",
"status": ""
},
{
"date": "2026-09-14",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3832.08,
"note": "",
"status": ""
},
{
"date": "2026-09-14",
"firm": "FundingPips",
"fee": 59.4,
"inr": 5690.64,
"note": "",
"status": ""
},
{
"date": "2026-09-21",
"firm": "Alpha Capital",
"fee": 40.0,
"inr": 3837.59,
"note": "",
"status": ""
},
{
"date": "2026-09-21",
"firm": "FundedNext",
"fee": 69.99,
"inr": 6714.83,
"note": "",
"status": ""
},
{
"date": "2026-09-24",
"firm": "FundingPips",
"fee": 61.38,
"inr": 5878.18,
"note": "",
"status": ""
},
{
"date": "2026-09-30",
"firm": "FundingPips",
"fee": 64.0,
"inr": 6154.08,
"note": "",
"status": ""
},
{
"date": "2026-10-14",
"firm": "FundingPips",
"fee": 76.0,
"inr": 7246.24,
"program": "10K 2-Step Pro",
"status": "breached",
"note": "Both steps cleared, master breached.",
"was": { "date": "2026-10-01", "fee": 70.0 }
},
{
"date": "2026-10-26",
"firm": "FundedNext",
"fee": 59.99,
"inr": 5697.98,
"program": "10K 2-Step Pro",
"status": "passed",
"note": "Challenge cleared, waiting for master.",
"was": { "date": "2026-10-01", "fee": 59.0 }
},
{
"date": "2026-11-06",
"firm": "FundingPips",
"fee": 57.6,
"inr": 5448.35,
"note": "",
"status": ""
},
{
"date": "2026-11-18",
"firm": "FundedNext",
"fee": 20.0,
"inr": 1875.64,
"note": "",
"status": ""
},
{
"date": "2026-11-22",
"firm": "FundingPips",
"fee": 208.26,
"inr": 19414.56,
"note": "",
"status": ""
},
{
"date": "2026-11-23",
"firm": "FundingPips",
"fee": 152.1,
"inr": 14179.17,
"note": "",
"status": ""
},
{
"date": "2026-11-24",
"firm": "FundingPips",
"fee": 56.16,
"inr": 5235.39,
"note": "",
"status": ""
},
{
"date": "2026-11-26",
"firm": "FundingPips",
"fee": 55.44,
"inr": 5143.86,
"note": "",
"status": ""
}
];
export const REVIEW_PAYOUTS = [
{
"date": "2026-05-26",
"firm": "Alpha Capital",
"gross": 698,
"fee": 2.52,
"charges": {
"rise": 2.52
},
"net": 695.48,
"account": "",
"ref": "",
"note": "Rise credit; withdrawn to crypto wallets (CoinSwitch, Coinbase, CoinDCX)",
"was": {
"date": "2026-05-15",
"net": 698
}
},
{
"date": "2026-09-29",
"firm": "FundingPips",
"gross": 516,
"fee": 25,
"charges": {
"rise": 25
},
"net": 491,
"account": "Rise 20826945",
"ref": "c09b4ed698c1",
"note": "Paid out to HDFC Current Account ($491 withdrawal)",
"was": {
"date": "2026-09-29",
"net": 491
}
},
{
"date": "2026-10-13",
"firm": "FundingPips",
"gross": 520,
"fee": 21.84,
"charges": {
"rise": 10,
"other": 11.84
},
"net": 498.16,
"inr": 47504.29,
"account": "Rise 20826945",
"ref": "c303f3435419",
"note": "Paid out to INR bank ••5130. Received ₹47,504.29; valued at the day's close of ₹95.36 per $ — 'other' is the conversion cost",
"was": {
"date": "2026-10-13",
"net": 510
}
},
{
"date": "2026-10-22",
"firm": "FundingPips",
"gross": 503,
"fee": 21.06,
"charges": {
"rise": 10,
"other": 11.06
},
"net": 481.94,
"inr": 45697.5,
"account": "Rise 20996789",
"ref": "a86218f1913f",
"note": "INR bank ••5130 · live master. Received ₹45,697.50; valued at the day's close of ₹94.82 per $ — 'other' is the conversion cost",
"was": {
"date": "2026-10-22",
"net": 493
}
},
{
"date": "2026-11-06",
"firm": "FundingPips",
"gross": 793,
"fee": 27.43,
"charges": {
"rise": 10,
"other": 17.43
},
"net": 765.57,
"inr": 71879.41,
"account": "Rise 20996789",
"ref": "6d2f2b9a6fb6",
"note": "INR bank ••5130 · live master. Rise fee assumed $10 like the October INR withdrawals. Received ₹71,879.41; valued at the day's close of ₹93.89 per $ — 'other' is the conversion cost"
}
];
