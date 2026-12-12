module.exports = async function handler(req,res) {
 if(req.method!=='POST') return res.status(405).json({error:'Method not allowed'});
 const b=req.body; if(!b || typeof b!=='object') return res.status(400).json({error:'Invalid request'});
 const keys=['Name','Email','Date','Guests','Experience','Location','Details'];
 if(keys.some(k=>typeof b[k]!=='string'||b[k].length>3000)||keys.slice(0,6).some(k=>!b[k].trim())||!/^\S+@[^\s@]+\.[^\s@]+$/.test(b.Email)||/[\r\n]/.test(b.Email)||!Number.isInteger(Number(b.Guests))||Number(b.Guests)<1) return res.status(400).json({error:'Invalid fields'});
 if(!process.env.RESEND_API_KEY||!process.env.ENQUIRY_FROM) return res.status(503).json({error:'Email not configured'});
 try { const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({from:process.env.ENQUIRY_FROM,to:['corkprivatedining@gmail.com'],reply_to:b.Email,subject:'New Cork Private Dining booking enquiry',text:keys.map(k=>k+': '+b[k]).join('\n')})}); if(!r.ok)return res.status(502).json({error:'Email delivery failed'}); return res.status(200).json({ok:true}); } catch {return res.status(502).json({error:'Email delivery failed'});}
};
