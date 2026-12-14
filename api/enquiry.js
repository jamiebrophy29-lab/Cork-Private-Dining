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
 try { const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({from:process.env.ENQUIRY_FROM,to:['corkprivatedining@gmail.com'],reply_to:b.Email,subject:'New Cork Private Dining booking enquiry',text:keys.map(k=>k+': '+b[k]).join('\n')})}); if(!r.ok)return res.status(502).json({error:'Email delivery failed'}); // The business notification has already succeeded. Never ask the customer to resubmit if acknowledgement fails.
  const escapeHtml=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fields=[['Experience',b.Experience],['Event date',b.Date],['Guests',b.Guests],['Occasion',b.Occasion],['Location',b.Location+', '+b.County]];
  const summary=fields.map(([k,v])=>k+': '+v).join('\n');
  const rows=fields.map(([k,v])=>`<tr><td style="padding:8px;color:#526052">${escapeHtml(k)}</td><td style="padding:8px;color:#26392f">${escapeHtml(v)}</td></tr>`).join('');
  const next='We will review your enquiry and contact you to discuss your menu, availability and personalised quotation. Your booking is not confirmed until arrangements are agreed and the 50% deposit is received.';
  const html=`<!doctype html><html lang="en"><body style="margin:0;background:#f7f4ed;font-family:Arial,sans-serif;color:#26392f"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="100%" style="max-width:600px;background:#fff;border:1px solid #d8cbb5" cellspacing="0" cellpadding="0"><tr><td align="center" style="background:#26392f;color:#f7f4ed;padding:28px"><img src="https://www.corkprivatedining.ie/images/email-logo.png" width="100" alt="Cork Private Dining" style="border-radius:50%;display:block;margin:auto"><h1 style="font:normal 28px Georgia,serif">Thank you for your enquiry</h1><p style="color:#e2c99a">Exceptional food. Personal experiences.</p></td></tr><tr><td style="padding:28px;line-height:1.6"><p>Hi ${escapeHtml(b.Name)},</p><p>Thank you for considering Cork Private Dining for your occasion. We have received your enquiry.</p><h2 style="font:normal 22px Georgia,serif">Your enquiry details</h2><table width="100%" style="background:#f7f4ed;border-collapse:collapse">${rows}</table><p>${next}</p><p>If you have any questions, simply reply to this email.</p><p>Kind regards,<br>Jamie Brophy<br>Cork Private Dining</p></td></tr><tr><td align="center" style="padding:20px;background:#f1ebe2;font-size:13px"><a style="color:#26392f" href="https://www.corkprivatedining.ie/">Website</a> &nbsp; | &nbsp; <a style="color:#26392f" href="https://www.corkprivatedining.ie/terms.html">Terms &amp; Conditions</a> &nbsp; | &nbsp; <a style="color:#26392f" href="https://www.corkprivatedining.ie/privacy.html">Privacy</a></td></tr></table></td></tr></table></body></html>`;
  let acknowledgementSent=false;
  try {const ack=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json'},signal:AbortSignal.timeout(5000),body:JSON.stringify({from:process.env.ENQUIRY_FROM,to:[b.Email],reply_to:'corkprivatedining@gmail.com',subject:'We have received your enquiry | Cork Private Dining',html,text:'Hi '+b.Name+',\n\nThank you for considering Cork Private Dining. We have received your enquiry.\n\n'+summary+'\n\n'+next+'\n\nSimply reply to this email with any questions.\n\nKind regards,\nJamie Brophy\nCork Private Dining\nhttps://www.corkprivatedining.ie/'})}); acknowledgementSent=ack.ok;} catch {}
  if(!acknowledgementSent) console.warn('Customer acknowledgement not accepted by email provider');
  return res.status(200).json({ok:true,acknowledgementSent}); } catch {return res.status(502).json({error:'Email delivery failed'});}
};
