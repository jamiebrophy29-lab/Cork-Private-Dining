module.exports = async function handler(req,res) {
 if(req.method!=='POST') return res.status(405).json({error:'Method not allowed'});
 const b=req.body; if(!b || typeof b!=='object') return res.status(400).json({error:'Invalid request'});
 const keys=['Name','Email','Phone','Date','Guests','Experience','Occasion','Location','County','Budget','Dietary','Details','Privacy'];
 const limits={Name:120,Email:254,Phone:40,Date:10,Guests:2,Experience:80,Occasion:80,Location:160,County:30,Budget:5,Dietary:3,Details:3000,Privacy:20};
 const required=['Name','Email','Date','Guests','Experience','Occasion','Location','County','Privacy'];
 const experiences=['Nine-course tasting menu','Three-course private dining','Family-style dining','Pizza party','Canapés','Other / undecided','Holiday home dining','Grazing boards'];
 const occasions=['Dinner party','Birthday','Hen party','Anniversary','Family celebration','Corporate event','Holiday gathering','Other'];
 const counties=['Cork','Kerry','Limerick','Clare','Waterford','Tipperary'];
 if(keys.some(k=>typeof b[k]!=='string'||b[k].length>limits[k])||required.some(k=>!b[k].trim())) return res.status(400).json({error:'Invalid fields'});
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Dublin',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
 const part=t=>today.find(p=>p.type===t).value;
 const minDate=part('year')+'-'+part('month')+'-'+part('day');
 const date=new Date(b.Date+'T00:00:00Z');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(b.Date)||!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==b.Date||b.Date<minDate||!/^\S+@[^\s@]+\.[^\s@]+$/.test(b.Email)||/[\r\n]/.test(b.Email)||!/^\d{1,2}$/.test(b.Guests)||Number(b.Guests)<6||Number(b.Guests)>30||!experiences.includes(b.Experience)||!occasions.includes(b.Occasion)||!counties.includes(b.County)||b.Privacy!=='acknowledged'||!['','Yes','No'].includes(b.Dietary)||(b.Budget!==''&&(!/^\d+$/.test(b.Budget)||Number(b.Budget)<1||Number(b.Budget)>10000))) return res.status(400).json({error:'Invalid fields'});
 const token=b['cf-turnstile-response'];
 if(typeof token!=='string'||!token.trim()||token.length>2048) return res.status(403).json({error:'Security verification required'});
 if(!process.env.TURNSTILE_SECRET_KEY) return res.status(503).json({error:'Security verification unavailable'});
 try {
  const verification=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({secret:process.env.TURNSTILE_SECRET_KEY,response:token}),signal:AbortSignal.timeout(8000)});
  if(!verification.ok) return res.status(503).json({error:'Security verification unavailable'});
  const result=await verification.json();
  const hosts=['corkprivatedining.ie','www.corkprivatedining.ie','cork-private-dining.vercel.app'];
  if(result.success!==true||!hosts.includes(result.hostname)||result.action!=='booking_enquiry') return res.status(403).json({error:'Security verification failed'});
 } catch {return res.status(503).json({error:'Security verification unavailable'});}
 if(!process.env.RESEND_API_KEY||!process.env.ENQUIRY_FROM) return res.status(503).json({error:'Email not configured'});
 try { const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({from:process.env.ENQUIRY_FROM,to:['corkprivatedining@gmail.com'],reply_to:b.Email,subject:'New Cork Private Dining booking enquiry',text:keys.map(k=>k+': '+b[k]).join('\n')})}); if(!r.ok)return res.status(502).json({error:'Email delivery failed'}); return res.status(200).json({ok:true}); } catch {return res.status(502).json({error:'Email delivery failed'});}
};
