import type { Locale } from '@/i18n/types';
export type Market = 'TW' | 'TH';
// R1: display and local selection only for TH. No regional payment provider is connected.
export const MARKETS = {
 TW: {currency:'TWD', defaultLocale:'zh-TW', brand:'Westinghouse Pet Taiwan', checkoutPath:'/checkout/tw', reservationsEnabled:true},
 TH: {currency:'THB', defaultLocale:'th', brand:'Westinghouse Pet Thailand', checkoutPath:'/checkout/th', reservationsEnabled:false},
} as const;
export function resolveMarket(locale:Locale, current:Market='TW'):Market {
 return locale==='th'?'TH':locale==='zh-TW'?'TW':current;
}
export function parseMarket(value:unknown):Market|undefined {return value==='TW'||value==='TH'?value:undefined;}
export function cartStorageKey(market:Market):string {return market==='TW'?'wpet_cart':'wpet_cart_TH_v1';}
export function initialMarketState(savedLocale:unknown,savedMarket:unknown,urlMarket:unknown,urlLang:unknown):{locale:Locale;market:Market} {
 const preferred=parseMarket(urlMarket);
 const validLocale=(v:unknown):v is Locale=>v==='zh-TW'||v==='en'||v==='th';
 if(preferred){const locale=validLocale(urlLang)&&resolveMarket(urlLang,preferred)===preferred?urlLang:MARKETS[preferred].defaultLocale;return {locale,market:preferred};}
 const locale=validLocale(savedLocale)?savedLocale:'zh-TW';
 return {locale,market:resolveMarket(locale,parseMarket(savedMarket)??'TW')};
}
