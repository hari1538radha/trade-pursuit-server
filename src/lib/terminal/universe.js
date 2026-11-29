// What the Terminal tracks. Yahoo symbols unless noted.

// Live quote board: [symbol, name, group]
export const WORLD = [
  ['^GSPC', 'S&P 500', 'US'], ['^NDX', 'Nasdaq 100', 'US'], ['^IXIC', 'Nasdaq Composite', 'US'], ['^DJI', 'Dow Jones', 'US'], ['^RUT', 'Russell 2000', 'US'],
  ['ES=F', 'S&P 500 futures', 'US'], ['NQ=F', 'Nasdaq 100 futures', 'US'], ['YM=F', 'Dow futures', 'US'],
  ['^NSEI', 'NIFTY 50', 'India'], ['^BSESN', 'SENSEX', 'India'], ['^NSEBANK', 'Bank NIFTY', 'India'], ['^CNXIT', 'NIFTY IT', 'India'], ['^NSEMDCP50', 'NIFTY Midcap 50', 'India'], ['^INDIAVIX', 'India VIX', 'India'],
  ['^STOXX50E', 'Euro Stoxx 50', 'Europe'], ['^GDAXI', 'DAX', 'Europe'], ['^FTSE', 'FTSE 100', 'Europe'], ['^FCHI', 'CAC 40', 'Europe'],
  ['^N225', 'Nikkei 225', 'Asia'], ['^HSI', 'Hang Seng', 'Asia'], ['000001.SS', 'Shanghai Composite', 'Asia'], ['^KS11', 'KOSPI', 'Asia'], ['^TWII', 'Taiwan', 'Asia'], ['^AXJO', 'ASX 200', 'Asia'],
  ['^IRX', 'US 13-week T-bill yield', 'Rates'], ['^FVX', 'US 5-year yield', 'Rates'], ['^TNX', 'US 10-year yield', 'Rates'], ['^TYX', 'US 30-year yield', 'Rates'], ['ZN=F', '10-year T-note futures', 'Rates'],
  ['DX-Y.NYB', 'US dollar index (DXY)', 'FX'], ['EURUSD=X', 'EUR/USD', 'FX'], ['USDJPY=X', 'USD/JPY', 'FX'], ['GBPUSD=X', 'GBP/USD', 'FX'], ['USDINR=X', 'USD/INR', 'FX'], ['USDCNY=X', 'USD/CNY', 'FX'], ['AUDUSD=X', 'AUD/USD', 'FX'], ['USDCHF=X', 'USD/CHF', 'FX'],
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

// Breadth baskets: large, liquid names standing in for the full indices
export const US_BASKET = `AAPL MSFT NVDA AMZN GOOGL META AVGO TSLA BRK-B JPM LLY V UNH XOM MA COST HD PG JNJ WMT NFLX ABBV BAC CRM ORCL CVX KO MRK AMD PEP
TMO LIN ADBE ACN MCD CSCO ABT WFC IBM GE DHR PM TXN QCOM CAT INTU NOW VZ AMGN ISRG DIS GS CMCSA PFE SPGI AXP UBER RTX NEE T LOW BKNG HON UNP AMAT PGR MS
BLK COP ETN SYK ELV SCHW BSX C LMT ADP VRTX MDT PLD MU DE CB ADI LRCX PANW REGN MMC KLAC SBUX BX GILD BMY SO MO ICE CI TMUS`.split(/\s+/);
export const IN_BASKET = `RELIANCE HDFCBANK ICICIBANK INFY TCS BHARTIARTL ITC LT SBIN AXISBANK KOTAKBANK HINDUNILVR BAJFINANCE M&M SUNPHARMA MARUTI HCLTECH NTPC TATAMOTORS
POWERGRID ULTRACEMCO TITAN ASIANPAINT BAJAJFINSV NESTLEIND ONGC ADANIENT ADANIPORTS JSWSTEEL TATASTEEL COALINDIA WIPRO TECHM GRASIM HINDALCO CIPLA DRREDDY
BRITANNIA EICHERMOT HEROMOTOCO BAJAJ-AUTO APOLLOHOSP TATACONSUM SBILIFE HDFCLIFE INDUSINDBK SHRIRAMFIN BEL TRENT ETERNAL`.split(/\s+/).map((s) => `${s}.NS`);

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
