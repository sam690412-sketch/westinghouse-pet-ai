import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { PageLayout } from '@/components/PageLayout';
import { CatalogGrid } from '@/components/organism/CatalogGrid';
import { ProductComparison } from '@/components/organism/ProductComparison';
import { useProductPricing } from '@/context/ProductPricingContext';
import { useI18n } from '@/i18n';
import { productBySku } from '@/i18n/products';
import { storefront, tr } from '@/i18n/storefront';

export function ProductCatalogPage({category}:{category?:'feeder'|'water'}){
 const {products}=useProductPricing();const {locale,t,market}=useI18n();const [sort,setSort]=useState('default');const [params]=useSearchParams();const query=params.get('q')?.trim()??'';const needle=query.toLowerCase();
 const title=category==='feeder'?t('feeders'):category==='water'?t('fountains'):t('products');
 const items=products.filter(p=>!category||p.category===category).filter(p=>!needle||[p.slug,p.name,p.tagline,productBySku(p.slug,locale)?.name??'',productBySku(p.slug,locale)?.tagline??''].some(text=>text.toLowerCase().includes(needle)));
 const sorted=market==='TW'&&sort!=='default'?[...items].sort((a,b)=>sort==='asc'?a.price-b.price:b.price-a.price):items;
 const links=[{label:t('products'),href:'/products',active:!category},{label:t('feeders'),href:'/products/feeders',active:category==='feeder'},{label:t('fountains'),href:'/products/water-dispensers',active:category==='water'},{label:tr(locale,'耗材配件','Accessories','อุปกรณ์เสริม'),href:'/products/accessories',active:false}];
 return <PageLayout title={title} subtitle={storefront.collection[locale]} breadcrumbs={[{label:t('products'),href:category?'/products':undefined},...(category?[{label:title}]:[])]} collectionIntro={<div className="boutique-collection-hero"><img src={category==='water'?'/images/hero/hero-03.webp':category==='feeder'?'/images/hero/hero-02.webp':'/images/hero/hero-01.webp'} alt={storefront.previewOnly[locale]} className="w-full object-contain"/><div><p className="boutique-eyebrow">{tr(locale,'精選系列','THE COLLECTION','คอลเลกชัน')} · {market}</p><h1>{title}</h1><p>{storefront.collection[locale]}</p><p className="mt-3 text-xs">{storefront.previewOnly[locale]}</p></div></div>}><nav className="mb-6 flex flex-wrap gap-2">{links.map(l=><Link key={l.href} to={l.href} aria-current={l.active?'page':undefined} className={`border-b px-4 py-2 text-sm ${l.active?'bg-primary text-white':'bg-white hover:bg-muted'}`}>{l.label}</Link>)}</nav>{query&&<div className="mb-5 flex items-center gap-3"><span className="min-w-0 break-all text-sm">{tr(locale,'搜尋結果','Search results','ผลการค้นหา')}: {query}</span><Link to="/products" className="shrink-0 text-sm text-primary underline">{tr(locale,'清除','Clear','ล้าง')}</Link></div>}<div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b pb-4 text-sm"><span>{tr(locale,`共 ${items.length} 款商品`,`${items.length} products`,`สินค้า ${items.length} รุ่น`)}</span>{market==='TW'?<label className="flex items-center gap-2">{tr(locale,'排序','Sort','เรียงลำดับ')}<select aria-label={tr(locale,'排序','Sort','เรียงลำดับ')} value={sort} onChange={e=>setSort(e.target.value)} className="border bg-white px-3 py-2"><option value="default">{tr(locale,'預設','Featured','แนะนำ')}</option><option value="asc">{tr(locale,'價格由低至高','Price: low to high','ราคาต่ำไปสูง')}</option><option value="desc">{tr(locale,'價格由高至低','Price: high to low','ราคาสูงไปต่ำ')}</option></select></label>:<span>{tr(locale,'泰國售價待公布（THB）','Thailand prices pending (THB)','รอประกาศราคา (THB)')}</span>}</div><CatalogGrid items={sorted}/>{category&&<ProductComparison/>}</PageLayout>;
}
export default function ProductsPage(){return <ProductCatalogPage/>;}
