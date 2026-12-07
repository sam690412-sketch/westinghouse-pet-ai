const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const vm=require('node:vm');
const source=fs.readFileSync('src/config/market.ts','utf8');
const output=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const moduleBox={exports:{}};vm.runInNewContext(output,{module:moduleBox,exports:moduleBox.exports});
const m=moduleBox.exports;
let count=0;function check(name,fn){fn();count++;console.log('PASS '+name);}
check('zh-TW selects TW',()=>assert.equal(m.resolveMarket('zh-TW','TH'),'TW'));
check('Thai selects TH',()=>assert.equal(m.resolveMarket('th','TW'),'TH'));
check('English keeps TW',()=>assert.equal(m.resolveMarket('en','TW'),'TW'));
check('English keeps TH',()=>assert.equal(m.resolveMarket('en','TH'),'TH'));
check('direct Thailand URL overrides saved Taiwan',()=>assert.equal(m.initialMarketState('zh-TW','TW','TH',null).locale,'th'));
check('direct Thai English URL stays TH',()=>assert.equal(m.initialMarketState('zh-TW','TW','TH','en').market,'TH'));
check('mismatched locale falls back to market default',()=>assert.equal(m.initialMarketState('en','TW','TH','zh-TW').locale,'th'));
check('legacy Thai language selects TH',()=>assert.equal(m.initialMarketState('th',null,null,null).market,'TH'));
check('English preference persists market',()=>assert.equal(m.initialMarketState('en','TH',null,null).market,'TH'));
check('unknown market/locale falls back to TW',()=>assert.equal(m.initialMarketState('bad','XX','XX','bad').market,'TW'));
check('independent cart storage and original Taiwan key preserved',()=>{assert.equal(m.cartStorageKey('TW'),'wpet_cart');assert.notEqual(m.cartStorageKey('TW'),m.cartStorageKey('TH'));});
check('THB vs TWD and distinct checkout targets',()=>{assert.equal(m.MARKETS.TW.currency,'TWD');assert.equal(m.MARKETS.TH.currency,'THB');assert.notEqual(m.MARKETS.TW.checkoutPath,m.MARKETS.TH.checkoutPath);});
check('Thailand reservation disabled',()=>assert.equal(m.MARKETS.TH.reservationsEnabled,false));
const read=p=>fs.readFileSync(p,'utf8');
check('cart provider keyed by market',()=>assert.match(read('src/App.tsx'),/<CartProvider key=\{market\} market=\{market\}/));
check('Thai price cannot fall back to Taiwan reference price',()=>assert.match(read('src/components/atomic/StorefrontPrice.tsx'),/if\(market==='TH'\) return/));
check('Thailand cannot submit Taiwan reservation from UI',()=>{const s=read('src/components/organism/CartDrawer.tsx');assert.ok(s.includes('!canReserve||items.length===0'));assert.ok(s.includes('locale,market,items:'));});
check('Taiwan API denies Thailand reservation',()=>assert.ok(read('api-server.cjs').includes("body.market !== 'TW') || locale === 'th'")));
check('regional payment write gate present',()=>assert.ok(read('api-server.cjs').includes('REGIONAL_CHECKOUT_NOT_READY')));
check('two checkout routes and no checkout component mounted',()=>{const s=read('src/App.tsx');assert.ok(s.includes('path="/checkout/tw"'));assert.ok(s.includes('path="/checkout/th"'));assert.ok(!s.includes('<Checkout />'));});
check('Thailand AI does not call Taiwan service',()=>{const s=read('src/components/AiChatWidget.tsx');assert.ok(s.indexOf("if(market==='TH'){")<s.indexOf('fetch(`${env.API_BASE}/ai/chat`'));});
check('original product card and gallery asset paths reused',()=>{const s=read('src/components/organism/CatalogGrid.tsx');assert.ok(s.includes('src={p.image}'));assert.ok(s.includes('galleryFor(p.slug,p.name)[1].url'));});
console.log(`V4_SOURCE_AND_PURE_TESTS_PASS ${count} checks (not browser/DB/payment integration)`);

// Exercise the actual extracted reservation handler, not just its source text.
(async()=>{
 const api=read('api-server.cjs');
 const start=api.indexOf('  "/api/early-bird-reservations": async');
 const end=api.indexOf('\n  // Cart',start);
 assert.ok(start>=0&&end>start);
 let writes=0;
 const handler=vm.runInNewContext('({'+api.slice(start,end)+'})',{process:{env:{IS_LIVE_STORE:'false'}},DATABASE_URI:'mock-only',rbac:{reserveListedProducts:async()=>{writes++;return true}},console})['/api/early-bird-reservations'];
 const request={name:'QA',email:'qa@example.com',contact:'QA',region:'QA',locale:'en',items:[{sku:'m81-fresh-food-feeder',quantity:1}]};
 for(const body of [{...request,market:'TH'},{...request,market:'XX'},{...request,locale:'th'},{...request,locale:'th',market:'TW'}]){
  assert.equal((await handler(null,body)).status,403);assert.equal(writes,0);
 }
 console.log('PASS actual reservation route: four invalid/Thailand market requests cause zero writes (mock DB)');
 assert.equal((await handler(null,{...request,market:'TW'})).ok,true);assert.equal(writes,1);
 assert.equal((await handler(null,request)).ok,true);assert.equal(writes,2);
 console.log('PASS actual reservation route: Taiwan English and legacy Taiwan requests accepted (mock DB)');
 const gate=api.slice(api.indexOf('  // Prelaunch server gate:'),api.indexOf('  // 6. Secure RBAC router'));
 const gateFn=vm.runInNewContext('(function(pathname,res,process,sendJSON){'+gate+'})');
 for(const path of ['/api/orders/create','/api/payments/create','/api/payments/mock'])for(const live of ['true','false']){
  let status=0;gateFn(path,{}, {env:{IS_LIVE_STORE:live,NODE_ENV:'production'}},(_res,code)=>status=code);assert.equal(status,403);
 }
 console.log('PASS actual prelaunch and V4 regional gates deny 3 write routes even when legacy live flag is true (mock)');
 console.log('V4_MARKET_MOCKS_PASS 3 groups; no actual customer/payment/DB writes');
})().catch(e=>{console.error(e);process.exitCode=1});
