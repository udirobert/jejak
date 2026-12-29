const __dump = () => Object.fromEntries([...(globalThis.__blobmem||new Map()).entries()].map(([n,s])=>[n,[...s.entries()]]));
const handler = (await import("../functions/verdict-test.mjs")).default;
process.env.MINDCASE_API_KEY = "mk_live_fake_test";
const origin = { origin: "https://jejak.base44.app", "content-type": "application/json" };
const post = (body) => handler(new Request("https://x/api/verdict", { method: "POST", headers: origin, body: JSON.stringify(body) }));
const j = (o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{"content-type":"application/json"}});
let phase=0, starts=0;
globalThis.fetch = async (url)=>{
  if (url.includes("/balance")) return j({ usd_remaining: 5.0 });
  if (url.includes("/data/amazon/products/run")) return j({ status:"completed", data:[{title:"W9",price:9.99,currency:"USD",rating:4.0,ratingsCount:10,productUrl:"https://www.amazon.com/dp/B0MARKTEST",asin:"B0MARKTEST"}] });
  if (url.includes("/data/amazon/reviews/run")) { starts++; return j({ status:"queued", job_id:"rjob-9" }); }
  if (url.includes("/jobs/rjob-9")) return j({ status: phase===0 ? "running" : "failed", error:"boom" });
  return j({error:"x"},500);
};
await post({action:"verdict",input:"B0MARKTEST",stage:"product"});
let t0=Date.now();
let r=await post({action:"verdict",input:"B0MARKTEST",stage:"reviews"});
let d=await r.json();
console.log("call1:",d.ok,"still_checking:",d.still_checking,"ms:",Date.now()-t0,"starts:",starts);
console.log("marker:",(__dump()["verdict-cache"]||[]).filter(([k])=>k.includes(":reviews")));
phase=1;
t0=Date.now();
r=await post({action:"verdict",input:"B0MARKTEST",stage:"reviews"});
d=await r.json();
console.log("call2:",d.ok,"rp:",d.reviews_pending,"note:",(d.note||"").slice(0,50),"ms:",Date.now()-t0,"starts:",starts,starts===1?"NO-RESTART-OK":"FAIL");
const marker=(__dump()["verdict-cache"]||[]).find(([k])=>k.includes(":reviews"));
console.log("marker-after:",marker?JSON.stringify(marker[1]):"gone");
