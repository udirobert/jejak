// Reviews-stage resumability: one job started, resumed via marker, merged product cached.
const __dump = () => Object.fromEntries([...(globalThis.__blobmem||new Map()).entries()].map(([n,s])=>[n,[...s.entries()]]));
const handler = (await import("../functions/verdict-test.mjs")).default;
process.env.MINDCASE_API_KEY = "mk_live_fake_test";

const origin = { origin: "https://jejak.base44.app", "content-type": "application/json" };
const post = (body) => handler(new Request("https://x/api/verdict", { method: "POST", headers: origin, body: JSON.stringify(body) }));
const j = (o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{"content-type":"application/json"}});

let reviewStarts=0, reviewPolls=0, productDone=true;
globalThis.fetch = async (url,opts={})=>{
  if (url.includes("/balance")) return j({ usd_remaining: 5.0 });
  if (url.includes("/data/amazon/products/run")) return j({ status:"completed", data:[{title:"Widget",price:29.99,currency:"USD",rating:4.5,ratingsCount:100,productUrl:"https://www.amazon.com/dp/B0REVTEST1",asin:"B0REVTEST1",oneStar:5,twoStar:10}] });
  if (url.includes("/data/amazon/reviews/run")) { reviewStarts++; return j({ status:"queued", job_id:"rjob-1" }); }
  if (url.includes("/jobs/rjob-1")) { reviewPolls++; return j({ status: reviewPolls>=3 ? "completed" : "running", data: reviewPolls>=3?[{rating:5,reviewText:"great",verifiedPurchase:true},{rating:1,reviewText:"bad",verifiedPurchase:true},{rating:4,reviewText:"ok",verifiedPurchase:true}]:[] }); }
  return j({error:"unmocked "+url},500);
};

// seed product cache via product stage (completed immediately)
let r = await post({action:"verdict",input:"B0REVTEST1",stage:"product"});
let d = await r.json();
console.log("product:",d.ok,d.product?.title);

// reviews call 1: starts job, polls running -> still_checking + marker
// NOTE: mindcasePoll sleeps ~600ms+ between polls; 3 polls fits in 20s
r = await post({action:"verdict",input:"B0REVTEST1",stage:"reviews"});
d = await r.json();
console.log("rev1:",d.ok,"still_checking:",d.still_checking,"| starts:",reviewStarts,"polls:",reviewPolls);

// reviews call 2: resumes marker, no new start; job completes on poll 3 -> merged
r = await post({action:"verdict",input:"B0REVTEST1",stage:"reviews"});
d = await r.json();
console.log("rev2:",d.ok,"still_checking:",d.still_checking,"partial:",d.partial,"| starts:",reviewStarts, reviewStarts===1?"ONE-JOB-OK":"FAIL","| reviews:",d.product?.verifiedReviews,"lowStar:",d.product?.lowStarShare);

// cached final product read-back
const cache=__dump()["verdict-cache"]||[];
console.log("CACHEKEYS:",cache.map(([k])=>k));

// terminal failure path: new product, review job fails
globalThis.fetch = async (url,opts={})=>{
  if (url.includes("/balance")) return j({ usd_remaining: 5.0 });
  if (url.includes("/data/amazon/products/run")) return j({ status:"completed", data:[{title:"W2",price:19.99,currency:"USD",rating:4.0,ratingsCount:50,productUrl:"https://www.amazon.com/dp/B0FAILREV1",asin:"B0FAILREV1"}] });
  if (url.includes("/data/amazon/reviews/run")) return j({ status:"queued", job_id:"rjob-2" });
  if (url.includes("/jobs/rjob-2")) return j({ status:"failed", error:"boom", error_code:"failed" });
  return j({error:"unmocked "+url},500);
};
r = await post({action:"verdict",input:"B0FAILREV1",stage:"product"});
// reviews pending marker + then terminal failure
r = await post({action:"verdict",input:"B0FAILREV1",stage:"reviews"});
d = await r.json();
console.log("fail1:",d.ok,"still_checking:",d.still_checking);
// second call resumes -> fails terminal -> expire marker + didn't-load note, reviews_pending false
r = await post({action:"verdict",input:"B0FAILREV1",stage:"reviews"});
d = await r.json();
console.log("fail2:",d.ok,"still_checking:",d.still_checking,"reviews_pending:",d.reviews_pending,"note:",(d.note||"").slice(0,40));
const cache2=__dump()["verdict-cache"]||[];
const marker=cache2.find(([k])=>k.endsWith(":reviews")&&k.includes("bfailrev1"));
console.log("marker-expired:", marker? JSON.stringify(JSON.parse(marker[1].payload_json)):"none");

// budget refusal on reviews (fresh product, floor huge)
process.env.MINDCASE_BALANCE_FLOOR_USD="1000";
globalThis.fetch = async (url)=>{
  if (url.includes("/balance")) return j({ usd_remaining: 5.0 });
  if (url.includes("/data/amazon/products/run")) return j({ status:"completed", data:[{title:"W3",price:9.99,currency:"USD",rating:4.0,ratingsCount:10,productUrl:"https://www.amazon.com/dp/B0BUDGREV1",asin:"B0BUDGREV1"}] });
  return j({error:"unmocked"},500);
};
// need a cached product first — seed with floor off? seed directly via blob store? write product via product stage with normal floor then raise.
console.log("done");
