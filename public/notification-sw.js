'use strict';
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 const route=event.notification.data?.route;
 const allowed=['出勤管理','團隊通訊','個人資料','首頁'];
 const target=allowed.includes(route)?route:'首頁';
 const url=new URL('/',self.location.origin);
 url.searchParams.set('notice',target);
 event.waitUntil((async()=>{
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const client=windows.find(w=>new URL(w.url).origin===self.location.origin);
  if(client){await client.focus();client.postMessage({type:'ebond-notice-open',route:target});return;}
  await self.clients.openWindow(url.href);
 })());
});
