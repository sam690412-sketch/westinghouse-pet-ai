'use strict';
// Offline tests exercise actual admin router with transactional mock pg. No external connection.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'), source=fs.readFileSync(path.join(root,'admin-rbac.cjs'),'utf8');
const maker='00000000-0000-4000-8000-000000000001',checker='00000000-0000-4000-8000-000000000002',target='00000000-0000-4000-8000-000000000003',ops='00000000-0000-4000-8000-000000000004';
const key='offline-only-qa-maker-checker-key-never-used-in-render';
let db,events,failAudit,revokeReviewer,passed=0;
const clone=x=>structuredClone(x),row=(id,role)=>({id,email:id+'@example.invalid',role,is_active:true,session_version:1});
function reset(){db={users:{[maker]:row(maker,'super_admin'),[checker]:row(checker,'super_admin'),[target]:row(target,'marketing_editor'),[ops]:row(ops,'operations_manager')},prices:{M81:{sku:'M81',msrp_twd:6480,retail_twd:5480,promo_twd:4880}},stocks:{'WH-M81-TW':{sku:'WH-M81-TW',stock_quantity:10}},settings:{IS_LIVE_STORE:{key:'IS_LIVE_STORE',value:false},enabled_locales:{key:'enabled_locales',value:['zh-TW','en','th']}},requests:{},audit:[]};events=[];failAudit=false;revokeReviewer=false;}
// Reproduce PostgreSQL JSONB ordering (intentionally not insertion order).
function jsonb(s){const x=JSON.parse(s);if(!x||typeof x!=='object'||Array.isArray(x))return x;return Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]]));}
function result(x){return {rows:x?[clone(x)]:[],rowCount:x?1:0};}
class Client{
 async connect(){} async end(){}
 async query(sql,p=[]){events.push({sql,p});if(sql==='BEGIN'){this.snapshot=clone(db);return result();}if(sql==='COMMIT'){this.snapshot=null;return result();}if(sql==='ROLLBACK'){db=this.snapshot;this.snapshot=null;return result();}
  if(sql.startsWith('SELECT id,email,role,is_active,session_version FROM admin_users'))return result(db.users[p[0]]);
  if(sql.startsWith('SELECT id,role,is_active,session_version FROM admin_users')){const u=db.users[p[0]];return result(revokeReviewer?{...u,is_active:false}:u);}
  if(sql.startsWith('SELECT id,role FROM admin_users')){const u=db.users[p[0]];return result(u&&{id:u.id,role:u.role});}
  if(sql.startsWith('SELECT sku,msrp_twd,retail_twd,promo_twd FROM product_prices'))return result(db.prices[p[0]]);
  if(sql.startsWith('SELECT sku,stock_quantity FROM commerce_products'))return result(db.stocks[p[0]]);
  if(sql.startsWith('SELECT key,value FROM store_settings'))return result(db.settings[p[0]]);
  if(sql.startsWith('INSERT INTO admin_approval_requests')){const id=crypto.randomUUID();db.requests[id]={id,action_type:p[0],target_type:p[1],target_id:p[2],before_value:jsonb(p[3]),after_value:jsonb(p[4]),reason:p[5],requester_id:p[6],requester_role:p[7],status:'pending'};return result({id});}
  if(sql.startsWith('SELECT * FROM admin_approval_requests WHERE id='))return result(db.requests[p[0]]);
  if(sql.startsWith('UPDATE product_prices')){Object.assign(db.prices[p[3]],{msrp_twd:p[0],retail_twd:p[1],promo_twd:p[2]});return result({});}
  if(sql.startsWith('UPDATE commerce_products SET stock_quantity')){db.stocks[p[1]].stock_quantity=p[0];return result({});}
  if(sql.startsWith('UPDATE store_settings')){db.settings[p[1]].value=JSON.parse(p[0]);return result({});}
  if(sql.startsWith('UPDATE admin_users SET role=')){db.users[p[1]].role=p[0];db.users[p[1]].session_version++;return result({});}
  if(sql.startsWith('UPDATE admin_approval_requests SET status=')){Object.assign(db.requests[p[3]],{status:p[0],reviewer_id:p[1],review_note:p[2]});return result({});}
  if(sql.startsWith('INSERT INTO admin_audit_logs')){if(failAudit)throw Error('simulated audit failure');db.audit.push({type:p[0],target:p[2],before:JSON.parse(p[3]),after:JSON.parse(p[4]),maker:p[5],checker:p[6],request:p[7]});return result({});}
  throw Error('Unexpected SQL: '+sql);
 }
}
const m={exports:{}};
vm.runInNewContext(source,{require:n=>n==='pg'?{Client}:n==='./qa-product-schema.cjs'?{PRICE_MAPPING:"('WH-M81-TW','M81')"}:n==='./reservation-admin.cjs'?require('../reservation-admin.cjs'):require(n),module:m,exports:m.exports,process:{env:{NODE_ENV:'production',DATABASE_URI:'mock-only',ADMIN_SESSION_SIGNING_KEY:key}},Buffer,URL,console,__dirname:root});
function token(id,v=db.users[id].session_version){const b=Buffer.from(JSON.stringify({id,v,exp:Date.now()+60000})).toString('base64url');return 'wh_admin='+b+'.'+crypto.createHmac('sha256',key).update(b).digest('base64url');}
async function call(id,method,p,b={},version){const req={method,headers:{host:'qa.example.invalid',origin:'https://qa.example.invalid','x-requested-with':'XMLHttpRequest','sec-fetch-site':'same-origin',...(id?{cookie:token(id,version)}:{})}};return m.exports.handle(req,p,b);}
const change=[['price','PATCH','/api/admin/products/M81/price',{msrp_twd:6500,retail_twd:5500,promo_twd:4900}],['stock','POST','/api/admin/inventory/adjust',{sku:'WH-M81-TW',newQuantity:12}],['setting','PATCH','/api/admin/store-config',{key:'enabled_locales',value:['zh-TW','en']}],['role','PATCH',`/api/admin/users/${target}/role`,{role:'customer_support'}]];
const propose=(entry,id=maker,extra={})=>call(id,entry[1],entry[2],{...entry[3],reason:'QA synthetic proposal',...extra});
const decide=(id,who=checker,decision='approve',note='QA review note')=>call(who,'POST',`/api/admin/approvals/${id}/decision`,{decision,note});
async function test(label,f){reset();await f();passed++;console.log('PASS '+label);}
function state(){return clone({prices:db.prices,stocks:db.stocks,settings:db.settings,users:db.users});}
async function pending(e,who=maker){const initial=state(),r=await propose(e,who);assert.equal(r.status,202);assert.equal(db.requests[r.data.id].status,'pending');assert.deepEqual(state(),initial);return r.data.id;}
(async()=>{
 for(const e of change){await test(e[0]+' direct=true forbidden before mutation',async()=>{const initial=clone(db);assert.equal((await propose(e,maker,{direct:true})).status,403);assert.deepEqual(db,initial);assert(!events.some(e=>e.sql==='BEGIN'));});}
 for(const e of change){await test(e[0]+' independent approval, actual before/after audit, replay denied',async()=>{const id=await pending(e);assert.equal((await decide(id,maker)).status,403);assert.equal((await decide(id,ops)).status,403);assert.equal((await decide(id)).status,200);assert.equal(db.requests[id].status,'approved');assert.equal(db.requests[id].reviewer_id,checker);assert.equal(db.audit.length,1);assert.equal(db.audit[0].maker,maker);assert.equal(db.audit[0].checker,checker);assert.notDeepEqual(db.audit[0].before,db.audit[0].after);assert.equal((await decide(id)).status,409);assert.equal(db.audit.length,1);});}
 await test('operations manager may propose price, cannot approve',async()=>{const id=await pending(change[0],ops);assert.equal((await decide(id,ops)).status,403);assert.equal((await decide(id)).status,200);});
 await test('rejection records unchanged actual value and no approver',async()=>{const id=await pending(change[3]);const initial=state();assert.equal((await decide(id,checker,'reject')).status,200);assert.deepEqual(state(),initial);assert.equal(db.requests[id].status,'rejected');assert.deepEqual(db.audit[0].before,db.audit[0].after);assert.equal(db.audit[0].checker,null);});
 await test('stale snapshot rejects approval, independent rejection closes it',async()=>{const first=await pending(change[3]),second=await pending(change[3]);assert.equal((await decide(first)).status,200);const after=state();assert.equal((await decide(second)).status,409);assert.deepEqual(state(),after);assert.equal(db.requests[second].status,'pending');assert.equal((await decide(second,checker,'reject')).status,200);assert.deepEqual(state(),after);});
 await test('audit failure rolls back target and decision',async()=>{const id=await pending(change[3]);const initial=clone(db);failAudit=true;assert.equal((await decide(id)).status,500);assert.deepEqual(db,initial);assert.equal(events.at(-1).sql,'ROLLBACK');});
 await test('reviewer revoked after authentication denied at transaction',async()=>{const id=await pending(change[3]);const initial=clone(db);revokeReviewer=true;assert.equal((await decide(id)).status,401);assert.deepEqual(db,initial);});
 await test('role change revokes prior session version',async()=>{const id=await pending(change[3]);assert.equal((await decide(id)).status,200);assert.equal((await call(target,'GET','/api/admin/me',{},1)).status,401);assert.equal(db.users[target].session_version,2);});
 await test('invalid values and incomplete notes rejected before writes',async()=>{for(const [e,extra] of [[change[0],{promo_twd:7000}],[change[1],{newQuantity:-1}],[change[2],{value:['unknown']}],[change[3],{role:'__proto__'}]])assert.equal((await propose(e,maker,extra)).status,400);assert.equal(Object.keys(db.requests).length,0);const id=await pending(change[3]);assert.equal((await decide(id,checker,'approve','x')).status,400);assert.equal(db.requests[id].status,'pending');});
 await test('live checkout setting cannot be proposed or approved from old request',async()=>{const e=['live','PATCH','/api/admin/store-config',{key:'IS_LIVE_STORE',value:true}];assert.equal((await propose(e)).status,403);const id=await pending(['false','PATCH','/api/admin/store-config',{key:'IS_LIVE_STORE',value:false}]);db.requests[id].after_value.value=true;assert.equal((await decide(id)).status,403);assert.equal(db.settings.IS_LIVE_STORE.value,false);assert.equal(db.audit.length,0);});
 await test('refund provider remains unavailable',async()=>{assert.equal((await call(maker,'POST','/api/admin/orders/qa-only/refund',{})).status,501);assert.equal(db.audit.length,0);});
 await test('approval UI no direct toggle and no self-review action',async()=>{const products=fs.readFileSync(path.join(root,'src/pages/admin/AdminProducts.tsx'),'utf8'), approvals=fs.readFileSync(path.join(root,'src/pages/admin/AdminApprovals.tsx'),'utf8');assert(!products.includes('立即生效')&&!products.includes('setDirect'));assert(approvals.includes('account.id!==a.requester_id'));assert(approvals.includes('本人申請'));});
 console.log(`V40_MAKER_CHECKER_MOCK_PASS ${passed} checks; not live PostgreSQL/HTTP`);
})().catch(e=>{console.error(e);process.exitCode=1});
