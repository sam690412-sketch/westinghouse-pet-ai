import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { Locale } from './types';
import {initialMarketState,resolveMarket,MARKETS,type Market} from '@/config/market';
export type { Locale } from './types';
const KEY = 'westinghouse_locale';
export const messages = {
  'zh-TW': { checkoutBlocked:'正式結帳尚未開放，請從購物車送出早鳥預約清單。',products:'全部商品',feeders:'智能餵食器',fountains:'智能飲水機',brand:'品牌故事',guides:'使用指南',reviews:'顧客評價',faq:'常見問題',contact:'聯絡我們',cart:'預約清單',add:'加入預購清單',continue:'繼續選購',empty:'清單尚無商品',pending:'上市早鳥預約價（待公佈）',submit:'送出早鳥預約清單',name:'姓名',email:'Email',contactMethod:'Email / LINE / WhatsApp',region:'所在地區',success:'預約清單已送出',failed:'送出失敗，請稍後重試',qty:'數量',remove:'移除',total:'合計',checkout:'前往結帳',specs:'產品規格',disclaimer:'規格與續航數據依原廠資料，實際使用可能因環境及操作條件不同而異；台灣上市版本待確認。',reservation:'上市前預約',loading:'處理中…',accessories:'專屬耗材（待確認型號相容性）',noAccessories:'耗材型號及相容性待原廠確認',home:'首頁',collection:'全系列智慧寵物家電',explore:'查看詳情',missingPrice:'此地區價格待公佈',phone:'聯絡方式'},
  en: { checkoutBlocked:'Checkout is not open yet. Submit an early-bird reservation from your cart.',products:'All products',feeders:'Smart feeders',fountains:'Water fountains',brand:'Our heritage',guides:'Guides',reviews:'Reviews',faq:'FAQ',contact:'Contact',cart:'Reservation list',add:'Add to reservation list',continue:'Continue browsing',empty:'Your list is empty',pending:'Early-bird launch price (to be announced)',submit:'Submit early-bird reservation',name:'Name',email:'Email',contactMethod:'Email / LINE / WhatsApp',region:'Region',success:'Reservation submitted',failed:'Submission failed. Please try again.',qty:'Quantity',remove:'Remove',total:'Total',checkout:'Checkout',specs:'Specifications',disclaimer:'Specifications and battery-life figures are based on manufacturer materials. Actual results vary with usage and conditions. Taiwan-market versions are pending confirmation.',reservation:'Pre-launch reservation',loading:'Processing…',accessories:'Compatible consumables (pending verification)',noAccessories:'Consumable SKUs and compatibility are pending manufacturer confirmation',home:'Home',collection:'Smart pet appliances',explore:'View details',missingPrice:'Regional price to be announced',phone:'Contact details'},
  th: { checkoutBlocked:'ยังไม่เปิดชำระเงิน กรุณาส่งรายการจองล่วงหน้าจากตะกร้า',products:'สินค้าทั้งหมด',feeders:'เครื่องให้อาหารอัจฉริยะ',fountains:'น้ำพุสำหรับสัตว์เลี้ยง',brand:'เรื่องราวแบรนด์',guides:'คู่มือ',reviews:'รีวิว',faq:'คำถามที่พบบ่อย',contact:'ติดต่อเรา',cart:'รายการจองล่วงหน้า',add:'เพิ่มในรายการจอง',continue:'เลือกสินค้าต่อ',empty:'ยังไม่มีสินค้าในรายการ',pending:'ราคาเปิดตัวสำหรับผู้จองก่อน (รอประกาศ)',submit:'ส่งรายการจองล่วงหน้า',name:'ชื่อ',email:'อีเมล',contactMethod:'อีเมล / LINE / WhatsApp',region:'พื้นที่',success:'ส่งรายการจองแล้ว',failed:'ส่งไม่สำเร็จ โปรดลองอีกครั้ง',qty:'จำนวน',remove:'ลบ',total:'รวม',checkout:'ชำระเงิน',specs:'ข้อมูลจำเพาะ',disclaimer:'ข้อมูลจำเพาะและระยะเวลาใช้งานแบตเตอรี่อ้างอิงจากผู้ผลิต ผลจริงอาจแตกต่างตามการใช้งานและสภาพแวดล้อม รุ่นจำหน่ายในไต้หวันรอยืนยัน',reservation:'จองก่อนเปิดตัว',loading:'กำลังดำเนินการ…',accessories:'วัสดุสิ้นเปลือง (รอตรวจสอบรุ่นที่รองรับ)',noAccessories:'รอยืนยันรุ่นและความเข้ากันได้ของวัสดุสิ้นเปลืองจากผู้ผลิต',home:'หน้าแรก',collection:'เครื่องใช้ไฟฟ้าสำหรับสัตว์เลี้ยง',explore:'ดูรายละเอียด',missingPrice:'รอประกาศราคาสำหรับภูมิภาคนี้',phone:'ข้อมูลติดต่อ'}
} as const;
const MARKET_KEY='westinghouse_market';
const Ctx=createContext<{locale:Locale;market:Market;setLocale:(v:Locale)=>void}>({locale:'zh-TW',market:'TW',setLocale:()=>{}});
export function I18nProvider({children}:{children:ReactNode}) {
 const [state,setState]=useState(()=>{
  let locale:string|null=null,market:string|null=null;
  try{locale=localStorage.getItem(KEY);market=localStorage.getItem(MARKET_KEY)}catch{/* storage unavailable */}
  const query=new URLSearchParams(window.location.search);
  return initialMarketState(locale,market,query.get('market'),query.get('lang'));
 });
 const {locale,market}=state;
 const setLocale=(v:Locale)=>setState(old=>({locale:v,market:resolveMarket(v,old.market)}));
 useEffect(()=>{
  document.documentElement.lang=locale;document.documentElement.dataset.locale=locale;document.documentElement.dataset.market=market;
  try{localStorage.setItem(KEY,locale);localStorage.setItem(MARKET_KEY,market)}catch{/* storage unavailable */}
  const url=new URL(window.location.href);url.searchParams.set('market',market);url.searchParams.set('lang',locale);
  if(url.href!==window.location.href)window.history.replaceState(window.history.state,'',url.href);
 },[locale,market]);
 return <Ctx.Provider value={{locale,market,setLocale}}>{children}</Ctx.Provider>;
}
export function useI18n() {
 const {locale,market,setLocale}=useContext(Ctx);
 const t=(key:keyof typeof messages['zh-TW']):string=>{
  if(market==='TH'){
   const th=locale==='th';
   const preview:Partial<Record<keyof typeof messages['zh-TW'],string>>={
    cart:th?'รายการสินค้าที่สนใจ':'Product shortlist',add:th?'เพิ่มในรายการที่สนใจ':'Add to shortlist',
    reservation:th?'ชมสินค้าก่อนเปิดตัว':'Pre-launch preview',checkoutBlocked:th?'ร้านประเทศไทยยังไม่เปิดรับคำสั่งซื้อหรือชำระเงิน':'Thailand orders and payment are not open yet.',
    disclaimer:th?'ข้อมูลอ้างอิงจากผู้ผลิต รุ่นจำหน่ายและเงื่อนไขในประเทศไทยรอยืนยัน':'Manufacturer reference specifications; Thailand-market versions and conditions are pending confirmation.',
    pending:th?'รอประกาศราคาในประเทศไทย (THB)':'Thailand price to be announced (THB)',
   };if(preview[key])return preview[key]!;
  }
  return messages[locale][key];
 };
 return {locale,market,setLocale,t,marketConfig:MARKETS[market]};
}
