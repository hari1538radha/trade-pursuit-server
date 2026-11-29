// What the Terminal tracks. Yahoo symbols unless noted.

// Live quote board: [symbol, name, group]
export const WORLD = [
  ['^GSPC', 'S&P 500', 'US'], ['^NDX', 'Nasdaq 100', 'US'], ['^IXIC', 'Nasdaq Composite', 'US'], ['^DJI', 'Dow Jones', 'US'], ['^RUT', 'Russell 2000', 'US'],
  ['ES=F', 'S&P 500 futures', 'US'], ['NQ=F', 'Nasdaq 100 futures', 'US'], ['YM=F', 'Dow futures', 'US'],
  ['^NSEI', 'NIFTY 50', 'India'], ['^BSESN', 'SENSEX', 'India'], ['^NSEBANK', 'Bank NIFTY', 'India'], ['^CNXIT', 'NIFTY IT', 'India'], ['^NSEMDCP50', 'NIFTY Midcap 50', 'India'], ['^INDIAVIX', 'India VIX', 'India'],
  ['^STOXX50E', 'Euro Stoxx 50', 'Europe'], ['^GDAXI', 'DAX', 'Europe'], ['^FTSE', 'FTSE 100', 'Europe'], ['^FCHI', 'CAC 40', 'Europe'],
  ['^N225', 'Nikkei 225', 'Asia'], ['^HSI', 'Hang Seng', 'Asia'], ['000001.SS', 'Shanghai Composite', 'Asia'], ['^KS11', 'KOSPI', 'Asia'], ['^TWII', 'Taiwan', 'Asia'], ['^AXJO', 'ASX 200', 'Asia'],
  ['^GSPTSE', 'S&P/TSX (Canada)', 'Americas'], ['^BVSP', 'Bovespa (Brazil)', 'Americas'], ['^MXX', 'IPC (Mexico)', 'Americas'], ['^MERV', 'Merval (Argentina)', 'Americas'],
  ['FTSEMIB.MI', 'FTSE MIB (Italy)', 'Europe'], ['^IBEX', 'IBEX 35 (Spain)', 'Europe'], ['^AEX', 'AEX (Netherlands)', 'Europe'], ['^SSMI', 'SMI (Switzerland)', 'Europe'], ['^OMX', 'OMX 30 (Sweden)', 'Europe'], ['^BFX', 'BEL 20 (Belgium)', 'Europe'], ['^ATX', 'ATX (Austria)', 'Europe'],
  ['399001.SS', 'Shenzhen Component', 'Asia'], ['^STI', 'Straits Times (Singapore)', 'Asia'], ['^JKSE', 'Jakarta Composite', 'Asia'], ['^KLSE', 'KLCI (Malaysia)', 'Asia'], ['^SET.BK', 'SET (Thailand)', 'Asia'], ['PSEI.PS', 'PSEi (Philippines)', 'Asia'], ['^NZ50', 'NZX 50 (New Zealand)', 'Asia'],
  ['^TA125.TA', 'TA-125 (Israel)', 'MEA'], ['^TASI.SR', 'Tadawul (Saudi Arabia)', 'MEA'], ['XU100.IS', 'BIST 100 (Turkey)', 'MEA'], ['^CASE30', 'EGX 30 (Egypt)', 'MEA'], ['^J203.JO', 'JSE All Share (South Africa)', 'MEA'],
  ['^IRX', 'US 13-week T-bill yield', 'Rates'], ['^FVX', 'US 5-year yield', 'Rates'], ['^TNX', 'US 10-year yield', 'Rates'], ['^TYX', 'US 30-year yield', 'Rates'], ['ZN=F', '10-year T-note futures', 'Rates'],
  ['DX-Y.NYB', 'US dollar index (DXY)', 'FX'], ['EURUSD=X', 'EUR/USD', 'FX'], ['USDJPY=X', 'USD/JPY', 'FX'], ['GBPUSD=X', 'GBP/USD', 'FX'], ['USDINR=X', 'USD/INR', 'FX'], ['USDCNY=X', 'USD/CNY', 'FX'], ['AUDUSD=X', 'AUD/USD', 'FX'], ['USDCHF=X', 'USD/CHF', 'FX'], ['USDCAD=X', 'USD/CAD', 'FX'], ['USDMXN=X', 'USD/MXN', 'FX'], ['USDBRL=X', 'USD/BRL', 'FX'], ['USDKRW=X', 'USD/KRW', 'FX'], ['USDSGD=X', 'USD/SGD', 'FX'], ['USDZAR=X', 'USD/ZAR', 'FX'], ['AUDJPY=X', 'AUD/JPY', 'FX'],
  ['GC=F', 'Gold', 'Commodities'], ['SI=F', 'Silver', 'Commodities'], ['CL=F', 'WTI crude', 'Commodities'], ['BZ=F', 'Brent crude', 'Commodities'], ['NG=F', 'Natural gas', 'Commodities'], ['HG=F', 'Copper', 'Commodities'], ['PL=F', 'Platinum', 'Commodities'], ['ZW=F', 'Wheat', 'Commodities'], ['ZC=F', 'Corn', 'Commodities'], ['ZS=F', 'Soybeans', 'Commodities'],
  ['BTC-USD', 'Bitcoin', 'Crypto'], ['ETH-USD', 'Ether', 'Crypto'],
  ['^VIX', 'VIX (S&P 500 30-day)', 'Volatility'], ['^VIX9D', 'VIX 9-day', 'Volatility'], ['^VIX3M', 'VIX 3-month', 'Volatility'], ['^VVIX', 'VVIX (vol of VIX)', 'Volatility'], ['^VXN', 'Nasdaq 100 volatility', 'Volatility'], ['^MOVE', 'MOVE (bond volatility)', 'Volatility'],
];

// Sector and style ETFs (US) and NSE sector indices (India): [symbol, name, macro drivers]
export const US_SECTORS = [
  ['XLK', 'Technology', 'Real yields, capex, earnings expectations'], ['SMH', 'Semiconductors', 'Global tech demand, inventory cycles, capex'],
  ['XLC', 'Communication', 'Ad spending, consumer demand, real yields'], ['XLY', 'Consumer discretionary', 'Consumer spending, credit, employment'],
  ['XLF', 'Financials', 'Yield curve, credit growth, credit quality'], ['XLI', 'Industrials', 'Manufacturing, infrastructure, capex'],
  ['XLB', 'Materials', 'Commodity prices, China demand'], ['XLE', 'Energy', 'Crude, natural gas, supply and demand'],
  ['XLV', 'Healthcare', 'Regulation, drug pipelines, demographics'], ['XLP', 'Consumer staples', 'Defensive demand, input costs'],
  ['XLU', 'Utilities', 'Interest rates, energy costs, regulation'], ['XLRE', 'Real estate', 'Interest rates, credit spreads, rental demand'],
];
export const STYLE = [
  ['SPY', 'S&P 500 ETF'], ['QQQ', 'Nasdaq 100 ETF'], ['IWM', 'Russell 2000 (small caps)'], ['RSP', 'S&P 500 equal weight'], ['MTUM', 'Momentum factor'], ['QUAL', 'Quality factor'],
  ['VLUE', 'Value factor'], ['USMV', 'Low volatility factor'], ['SPHB', 'High beta'], ['SPLV', 'Low volatility'], ['EEM', 'Emerging markets'], ['HYG', 'High-yield bonds'],
  ['LQD', 'Investment-grade bonds'], ['IEF', '7-10y Treasuries'], ['TLT', '20+y Treasuries'], ['GLD', 'Gold ETF'],
];
export const IN_SECTORS = [
  ['^CNXIT', 'IT', 'US tech spending, USD/INR, global demand'], ['^NSEBANK', 'Banks', 'RBI policy, credit growth, asset quality'],
  ['NIFTY_FIN_SERVICE.NS', 'Financial services', 'Rates, credit growth, markets activity'], ['^CNXPSUBANK', 'PSU banks', 'Credit growth, government policy, bad loans'],
  ['^CNXAUTO', 'Auto', 'Rates, rural demand, steel and fuel costs'], ['^CNXPHARMA', 'Pharma', 'US generics pricing, USD/INR, regulation'],
  ['^CNXFMCG', 'FMCG', 'Rural demand, input costs, monsoon'], ['^CNXMETAL', 'Metals', 'China demand, global metal prices'],
  ['^CNXENERGY', 'Energy', 'Crude oil, government pricing'], ['^CNXREALTY', 'Realty', 'Home-loan rates, housing demand'],
  ['^CNXINFRA', 'Infrastructure', 'Government capex, rates'], ['^CNXMEDIA', 'Media', 'Ad spending, consumer demand'],
];

// Index constituents for breadth and heat maps: [symbol, name, sector, approximate market cap in US$ bn]
// Sizes are approximate and only set the tile size in the heat map.
export const US_STOCKS = `AAPL|Apple|Technology|3500 MSFT|Microsoft|Technology|3800 NVDA|Nvidia|Technology|4300 AMZN|Amazon|Consumer discretionary|2400 GOOGL|Alphabet|Communication|2900
META|Meta|Communication|1800 AVGO|Broadcom|Technology|1600 TSLA|Tesla|Consumer discretionary|1400 BRK-B|Berkshire Hathaway|Financials|1050 JPM|JPMorgan|Financials|850
LLY|Eli Lilly|Healthcare|800 V|Visa|Financials|650 UNH|UnitedHealth|Healthcare|300 XOM|Exxon Mobil|Energy|470 MA|Mastercard|Financials|520 COST|Costco|Consumer staples|410
HD|Home Depot|Consumer discretionary|380 PG|Procter & Gamble|Consumer staples|360 JNJ|Johnson & Johnson|Healthcare|450 WMT|Walmart|Consumer staples|820 NFLX|Netflix|Communication|480
ABBV|AbbVie|Healthcare|400 BAC|Bank of America|Financials|380 CRM|Salesforce|Technology|230 ORCL|Oracle|Technology|650 CVX|Chevron|Energy|300 KO|Coca-Cola|Consumer staples|300
MRK|Merck|Healthcare|220 AMD|AMD|Technology|380 PEP|PepsiCo|Consumer staples|200 TMO|Thermo Fisher|Healthcare|200 LIN|Linde|Materials|215 ADBE|Adobe|Technology|150
ACN|Accenture|Technology|160 MCD|McDonald's|Consumer discretionary|215 CSCO|Cisco|Technology|275 ABT|Abbott|Healthcare|230 WFC|Wells Fargo|Financials|270 IBM|IBM|Technology|270
GE|GE Aerospace|Industrials|300 DHR|Danaher|Healthcare|150 PM|Philip Morris|Consumer staples|250 TXN|Texas Instruments|Technology|165 QCOM|Qualcomm|Technology|180
CAT|Caterpillar|Industrials|250 INTU|Intuit|Technology|185 NOW|ServiceNow|Technology|190 VZ|Verizon|Communication|175 AMGN|Amgen|Healthcare|160 ISRG|Intuitive Surgical|Healthcare|170
DIS|Disney|Communication|200 GS|Goldman Sachs|Financials|240 CMCSA|Comcast|Communication|120 PFE|Pfizer|Healthcare|140 SPGI|S&P Global|Financials|160 AXP|American Express|Financials|230
UBER|Uber|Industrials|200 RTX|RTX|Industrials|220 NEE|NextEra Energy|Utilities|150 T|AT&T|Communication|200 LOW|Lowe's|Consumer discretionary|140 BKNG|Booking|Consumer discretionary|170
HON|Honeywell|Industrials|135 UNP|Union Pacific|Industrials|135 AMAT|Applied Materials|Technology|150 PGR|Progressive|Financials|140 MS|Morgan Stanley|Financials|230
BLK|BlackRock|Financials|170 COP|ConocoPhillips|Energy|115 ETN|Eaton|Industrials|140 SYK|Stryker|Healthcare|145 ELV|Elevance Health|Healthcare|75 SCHW|Charles Schwab|Financials|170
BSX|Boston Scientific|Healthcare|150 C|Citigroup|Financials|180 LMT|Lockheed Martin|Industrials|110 ADP|ADP|Industrials|120 VRTX|Vertex|Healthcare|110 MDT|Medtronic|Healthcare|120
PLD|Prologis|Real estate|105 MU|Micron|Technology|180 DE|Deere|Industrials|130 CB|Chubb|Financials|110 ADI|Analog Devices|Technology|115 LRCX|Lam Research|Technology|170
PANW|Palo Alto Networks|Technology|130 REGN|Regeneron|Healthcare|65 MMC|Marsh McLennan|Financials|100 KLAC|KLA|Technology|130 SBUX|Starbucks|Consumer discretionary|95
BX|Blackstone|Financials|200 GILD|Gilead|Healthcare|145 BMY|Bristol-Myers Squibb|Healthcare|95 SO|Southern Co|Utilities|100 MO|Altria|Consumer staples|100 ICE|Intercontinental Exchange|Financials|95
CI|Cigna|Healthcare|80 TMUS|T-Mobile|Communication|260`.trim().split(/\s+(?=[A-Z0-9&-]+\|)/).map((x) => { const [s, n, sec, cap] = x.split('|'); return [s, n, sec, +cap]; });
export const IN_STOCKS = `RELIANCE|Reliance Industries|Energy|230 HDFCBANK|HDFC Bank|Financials|175 ICICIBANK|ICICI Bank|Financials|115 INFY|Infosys|IT|75 TCS|TCS|IT|130
BHARTIARTL|Bharti Airtel|Telecom|140 ITC|ITC|FMCG|60 LT|Larsen & Toubro|Capital goods|60 SBIN|State Bank of India|Financials|90 AXISBANK|Axis Bank|Financials|40
KOTAKBANK|Kotak Mahindra Bank|Financials|50 HINDUNILVR|Hindustan Unilever|FMCG|65 BAJFINANCE|Bajaj Finance|Financials|70 M&M|Mahindra & Mahindra|Auto|50 SUNPHARMA|Sun Pharma|Pharma|45
MARUTI|Maruti Suzuki|Auto|55 HCLTECH|HCL Tech|IT|50 NTPC|NTPC|Power|40 TATAMOTORS|Tata Motors|Auto|30 POWERGRID|Power Grid|Power|33 ULTRACEMCO|UltraTech Cement|Materials|42
TITAN|Titan|Consumer|38 ASIANPAINT|Asian Paints|Materials|28 BAJAJFINSV|Bajaj Finserv|Financials|38 NESTLEIND|Nestle India|FMCG|28 ONGC|ONGC|Energy|37 ADANIENT|Adani Enterprises|Metals & mining|33
ADANIPORTS|Adani Ports|Capital goods|35 JSWSTEEL|JSW Steel|Metals & mining|30 TATASTEEL|Tata Steel|Metals & mining|24 COALINDIA|Coal India|Energy|28 WIPRO|Wipro|IT|32 TECHM|Tech Mahindra|IT|18
GRASIM|Grasim|Materials|22 HINDALCO|Hindalco|Metals & mining|18 CIPLA|Cipla|Pharma|14 DRREDDY|Dr Reddy's|Pharma|13 BRITANNIA|Britannia|FMCG|15 EICHERMOT|Eicher Motors|Auto|19
HEROMOTOCO|Hero MotoCorp|Auto|11 BAJAJ-AUTO|Bajaj Auto|Auto|28 APOLLOHOSP|Apollo Hospitals|Pharma|12 TATACONSUM|Tata Consumer|FMCG|13 SBILIFE|SBI Life|Financials|21 HDFCLIFE|HDFC Life|Financials|18
INDUSINDBK|IndusInd Bank|Financials|8 SHRIRAMFIN|Shriram Finance|Financials|14 BEL|Bharat Electronics|Capital goods|32 TRENT|Trent|Consumer|22 ETERNAL|Eternal (Zomato)|Consumer|32`.trim().split(/\s+(?=[A-Z0-9&-]+\|)/).map((x) => { const [s, n, sec, cap] = x.split('|'); return [`${s}.NS`, n, sec, +cap]; });
export const US_BASKET = US_STOCKS.map((x) => x[0]);
export const IN_BASKET = IN_STOCKS.map((x) => x[0]);

// FRED series for the macro dashboard: id -> [name, section, unit, how to show, days until public, which direction is "hot"]
// show: level | yoy (% change on a year) | mom (% change on the previous value) | diff (change on the previous value)
export const MACRO = {
  // A. Inflation
  CPIAUCSL: ['CPI', 'inflation', '%', 'yoy', 45, 1], CPILFESL: ['Core CPI', 'inflation', '%', 'yoy', 45, 1], PCEPI: ['PCE prices', 'inflation', '%', 'yoy', 60, 1],
  PCEPILFE: ['Core PCE prices', 'inflation', '%', 'yoy', 60, 1], PPIFIS: ['PPI final demand', 'inflation', '%', 'yoy', 45, 1], CUSR0000SAH1: ['Shelter CPI', 'inflation', '%', 'yoy', 45, 1],
  IR: ['Import prices', 'inflation', '%', 'yoy', 45, 1], IQ: ['Export prices', 'inflation', '%', 'yoy', 45, 1], CES0500000003: ['Average hourly earnings', 'inflation', '%', 'yoy', 38, 1],
  ECIALLCIV: ['Employment cost index', 'inflation', '%', 'yoy', 120, 1], MICH: ['Consumer 1-year inflation expectations (UMich)', 'inflation', '%', 'level', 30, 1],
  T5YIE: ['5-year breakeven inflation', 'inflation', '%', 'level', 0, 1], T10YIE: ['10-year breakeven inflation', 'inflation', '%', 'level', 0, 1], T5YIFR: ['5y5y forward inflation', 'inflation', '%', 'level', 0, 1],
  // B. Growth
  GDPC1: ['Real GDP', 'growth', '%', 'yoy', 121, 1], GDP: ['Nominal GDP', 'growth', '%', 'yoy', 121, 1], INDPRO: ['Industrial production', 'growth', '%', 'yoy', 47, 1],
  RSAFS: ['Retail sales', 'growth', '%', 'yoy', 45, 1], DGORDER: ['Durable goods orders', 'growth', '%', 'yoy', 56, 1], AMTMNO: ['Factory orders (manufacturers’ new orders)', 'growth', '%', 'yoy', 65, 1],
  CFNAI: ['Chicago Fed National Activity Index', 'growth', 'index', 'level', 55, 1], GACDFSA066MSFRBPHI: ['Philly Fed manufacturing (current activity)', 'growth', 'index', 'level', 20, 1],
  GACDINA066MSFRBNY: ['Empire State manufacturing', 'growth', 'index', 'level', 15, 1], UMCSENT: ['Consumer sentiment (UMich)', 'growth', 'index', 'level', 30, 1],
  TCU: ['Capacity utilisation', 'growth', '%', 'level', 47, 1], BUSINV: ['Business inventories', 'growth', '%', 'yoy', 75, 1], HOUST: ['Housing starts', 'growth', 'k', 'level', 48, 1], PERMIT: ['Building permits', 'growth', 'k', 'level', 48, 1],
  // C. Labour
  PAYEMS: ['Non-farm payrolls (monthly change)', 'labour', 'k', 'diff', 38, 1], UNRATE: ['Unemployment rate', 'labour', '%', 'level', 38, -1], U6RATE: ['Underemployment (U-6)', 'labour', '%', 'level', 38, -1],
  ICSA: ['Initial jobless claims', 'labour', 'k', 'level', 5, -1], CCSA: ['Continuing claims', 'labour', 'k', 'level', 12, -1], JTSJOL: ['JOLTS job openings', 'labour', 'k', 'level', 68, 1],
  JTSQUR: ['Quits rate', 'labour', '%', 'level', 68, 1], CIVPART: ['Labour force participation', 'labour', '%', 'level', 38, 1], OPHNFB: ['Productivity', 'labour', '%', 'yoy', 130, 1],
  ULCNFB: ['Unit labour costs', 'labour', '%', 'yoy', 130, 1], SAHMREALTIME: ['Sahm recession indicator', 'labour', 'pts', 'level', 38, -1],
  // D. Rates and central banks
  DFEDTARU: ['Fed funds target (upper)', 'rates', '%', 'level', 0, 1], DFF: ['Effective fed funds rate', 'rates', '%', 'level', 1, 1], SOFR: ['SOFR', 'rates', '%', 'level', 1, 1],
  DGS1MO: ['1-month Treasury', 'rates', '%', 'level', 0, 1], DGS3MO: ['3-month Treasury', 'rates', '%', 'level', 0, 1], DGS6MO: ['6-month Treasury', 'rates', '%', 'level', 0, 1],
  DGS1: ['1-year Treasury', 'rates', '%', 'level', 0, 1], DGS2: ['2-year Treasury', 'rates', '%', 'level', 0, 1], DGS3: ['3-year Treasury', 'rates', '%', 'level', 0, 1],
  DGS5: ['5-year Treasury', 'rates', '%', 'level', 0, 1], DGS7: ['7-year Treasury', 'rates', '%', 'level', 0, 1], DGS10: ['10-year Treasury', 'rates', '%', 'level', 0, 1],
  DGS20: ['20-year Treasury', 'rates', '%', 'level', 0, 1], DGS30: ['30-year Treasury', 'rates', '%', 'level', 0, 1], DFII5: ['5-year real yield (TIPS)', 'rates', '%', 'level', 0, 1],
  DFII10: ['10-year real yield (TIPS)', 'rates', '%', 'level', 0, 1], T10Y2Y: ['10y minus 2y', 'rates', '%', 'level', 0, 1], T10Y3M: ['10y minus 3-month', 'rates', '%', 'level', 0, 1],
  ECBDFR: ['ECB deposit rate', 'rates', '%', 'level', 0, 1], IRSTCB01INM156N: ['RBI policy rate (OECD series)', 'rates', '%', 'level', 30, 1],
  IRSTCB01GBM156N: ['Bank of England rate (OECD series)', 'rates', '%', 'level', 30, 1], IRSTCB01JPM156N: ['Bank of Japan rate (OECD series)', 'rates', '%', 'level', 30, 1],
  // E. Liquidity
  WALCL: ['Fed balance sheet', 'liquidity', '$bn', 'level', 1, 1], WRESBAL: ['Bank reserves at the Fed', 'liquidity', '$bn', 'level', 1, 1], RRPONTSYD: ['Fed reverse repo', 'liquidity', '$bn', 'level', 0, -1],
  WTREGEN: ['Treasury cash account (TGA)', 'liquidity', '$bn', 'level', 1, -1], M1SL: ['M1 money supply', 'liquidity', '%', 'yoy', 25, 1], M2SL: ['M2 money supply', 'liquidity', '%', 'yoy', 25, 1],
  TOTLL: ['Bank loans and leases', 'liquidity', '%', 'yoy', 10, 1], DPSACBW027SBOG: ['Bank deposits', 'liquidity', '%', 'yoy', 10, 1], NFCI: ['Financial conditions (Chicago Fed)', 'liquidity', 'index', 'level', 5, -1],
  STLFSI4: ['Financial stress (St. Louis Fed)', 'liquidity', 'index', 'level', 6, -1], DCPF3M: ['3-month commercial paper rate', 'liquidity', '%', 'level', 1, 1],
  // F. Credit
  BAMLC0A0CM: ['Investment-grade credit spread', 'credit', '%', 'level', 0, -1], BAMLH0A0HYM2: ['High-yield credit spread', 'credit', '%', 'level', 0, -1], BAMLH0A3HYC: ['CCC credit spread', 'credit', '%', 'level', 0, -1],
  DRTSCILM: ['Banks tightening business-loan standards', 'credit', '%', 'level', 35, -1], DRCCLACBS: ['Credit-card delinquency rate', 'credit', '%', 'level', 60, -1], TOTALSL: ['Consumer credit', 'credit', '%', 'yoy', 38, 1],
  // G. FX
  DTWEXBGS: ['Broad dollar index', 'fx', 'index', 'level', 0, 1], DTWEXAFEGS: ['Dollar vs advanced economies', 'fx', 'index', 'level', 0, 1], DTWEXEMEGS: ['Dollar vs emerging markets', 'fx', 'index', 'level', 0, 1],
  RTWEXBGS: ['Real broad dollar (inflation-adjusted)', 'fx', 'index', 'level', 20, 1], DEXINUS: ['Rupees per US dollar', 'fx', '₹', 'level', 1, 1],
  // H. Commodities
  DCOILWTICO: ['WTI crude', 'commodities', '$', 'level', 1, 1], DCOILBRENTEU: ['Brent crude', 'commodities', '$', 'level', 1, 1], DHHNGSP: ['Henry Hub natural gas', 'commodities', '$', 'level', 1, 1], PCOPPUSDM: ['Copper (global price)', 'commodities', '$/t', 'level', 20, 1],
  // I. Fiscal
  MTSDS133FMS: ['Federal surplus or deficit (monthly)', 'fiscal', '$bn', 'level', 15, 1], FYFSGDA188S: ['Federal deficit as % of GDP', 'fiscal', '%', 'level', 100, 1],
  GFDEGDQ188S: ['Federal debt as % of GDP', 'fiscal', '%', 'level', 90, -1], A091RC1Q027SBEA: ['Federal interest payments', 'fiscal', '$bn', 'level', 60, -1],
  // J. Global
  CP0000EZ19M086NEST: ['Euro area inflation (HICP)', 'global', '%', 'yoy', 20, 1], GBRCPIALLMINMEI: ['UK inflation', 'global', '%', 'yoy', 45, 1], JPNCPIALLMINMEI: ['Japan inflation', 'global', '%', 'yoy', 45, 1],
  CHNCPIALLMINMEI: ['China inflation', 'global', '%', 'yoy', 45, 1], INDCPIALLMINMEI: ['India inflation', 'global', '%', 'yoy', 45, 1], CLVMNACSCAB1GQEA19: ['Euro area real GDP', 'global', '%', 'yoy', 75, 1],
};

// CFTC Commitments of Traders: [key, name, dataset, contract code, report type]
// dis = disaggregated (commodities: managed money), tff = traders in financial futures (leveraged funds, asset managers)
export const COT = [
  ['gold', 'Gold', '72hh-3qpy', '088691', 'dis'], ['silver', 'Silver', '72hh-3qpy', '084691', 'dis'], ['copper', 'Copper', '72hh-3qpy', '085692', 'dis'],
  ['crude', 'WTI crude oil', '72hh-3qpy', '067651', 'dis'], ['natgas', 'Natural gas', '72hh-3qpy', '023651', 'dis'], ['corn', 'Corn', '72hh-3qpy', '002602', 'dis'],
  ['sp500', 'E-mini S&P 500', 'gpe5-46if', '13874A', 'tff'], ['nasdaq', 'E-mini Nasdaq 100', 'gpe5-46if', '209742', 'tff'], ['russell', 'E-mini Russell 2000', 'gpe5-46if', '239742', 'tff'],
  ['ust10', '10-year T-note', 'gpe5-46if', '043602', 'tff'], ['ust2', '2-year T-note', 'gpe5-46if', '042601', 'tff'], ['dxy', 'US dollar index', 'gpe5-46if', '098662', 'tff'],
  ['eur', 'Euro', 'gpe5-46if', '099741', 'tff'], ['jpy', 'Japanese yen', 'gpe5-46if', '097741', 'tff'], ['gbp', 'British pound', 'gpe5-46if', '096742', 'tff'],
  ['btc', 'Bitcoin (CME)', 'gpe5-46if', '133741', 'tff'], ['vix', 'VIX futures', 'gpe5-46if', '1170E1', 'tff'],
];

// Headline feeds: [source, region, url]
export const FEEDS = [
  ['Federal Reserve', 'Central banks', 'https://www.federalreserve.gov/feeds/press_all.xml'],
  ['ECB', 'Central banks', 'https://www.ecb.europa.eu/rss/press.html'],
  ['RBI', 'Central banks', 'https://www.rbi.org.in/pressreleases_rss.xml'],
  ['Investing.com', 'Global', 'https://www.investing.com/rss/news_25.rss'],
  ['Investing.com', 'Global', 'https://www.investing.com/rss/news_14.rss'],
  ['Investing.com', 'Global', 'https://www.investing.com/rss/news_11.rss'],
  ['Investing.com', 'Global', 'https://www.investing.com/rss/news_1.rss'],
  ['MarketWatch', 'US', 'https://feeds.content.dowjones.io/public/rss/mw_realtimeheadlines'],
  ['MarketWatch', 'US', 'https://feeds.content.dowjones.io/public/rss/mw_marketpulse'],
  ['CNBC', 'US', 'https://www.cnbc.com/id/100003114/device/rss/rss.html'],
  ['BBC', 'Global', 'https://feeds.bbci.co.uk/news/business/rss.xml'],
  ['FXStreet', 'Global', 'https://www.fxstreet.com/rss/news'],
  ['Economic Times', 'India', 'https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms'],
  ['Moneycontrol', 'India', 'https://www.moneycontrol.com/rss/marketreports.xml'],
  ['Moneycontrol', 'India', 'https://www.moneycontrol.com/rss/economy.xml'],
  ['Mint', 'India', 'https://www.livemint.com/rss/markets'],
  ['Business Standard', 'India', 'https://www.business-standard.com/rss/markets-106.rss'],
];
