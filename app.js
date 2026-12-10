const canvas = document.getElementById("storm");
const ctx = canvas.getContext("2d");
let w, h, bolts = [], sparks = [];
function resize(){w=canvas.width=innerWidth*devicePixelRatio;h=canvas.height=innerHeight*devicePixelRatio;ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);w=innerWidth;h=innerHeight;}
addEventListener("resize",resize);resize();
function bolt(){let x=Math.random()*w*.9+w*.05,y=0,pts=[[x,y]],steps=8+Math.floor(Math.random()*8);for(let i=0;i<steps;i++){y+=h/(steps+1);x+=(Math.random()-.5)*95;pts.push([x,y]);}bolts.push({pts,life:1});}
for(let i=0;i<65;i++)sparks.push({x:Math.random()*innerWidth,y:Math.random()*innerHeight,r:Math.random()*1.7+.4,s:Math.random()*.35+.08});
let last=0;
function draw(t){ctx.clearRect(0,0,w,h);sparks.forEach(p=>{p.y-=p.s;if(p.y<0){p.y=h;p.x=Math.random()*w}ctx.fillStyle="rgba(135,214,255,.55)";ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill()});
 if(t-last>2300+Math.random()*3000){bolt();last=t}
 bolts.forEach((b,i)=>{ctx.beginPath();b.pts.forEach((p,j)=>j?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.strokeStyle=`rgba(154,224,255,${b.life})`;ctx.lineWidth=2.2;ctx.shadowColor="#60cfff";ctx.shadowBlur=22;ctx.stroke();ctx.shadowBlur=0;b.life-=.035;if(b.life<=0)bolts.splice(i,1)});
 requestAnimationFrame(draw)}
requestAnimationFrame(draw);
document.getElementById("year").textContent=new Date().getFullYear();
document.getElementById("menuToggle").addEventListener("click",()=>document.getElementById("nav").classList.toggle("open"));
document.querySelectorAll("#nav a").forEach(a=>a.addEventListener("click",()=>document.getElementById("nav").classList.remove("open")));
const form=document.getElementById("applyForm"),msg=document.getElementById("formMessage");
form.addEventListener("submit",async e=>{e.preventDefault();const button=form.querySelector("button");button.disabled=true;button.textContent="جارٍ إرسال الطلب...";msg.textContent="";
 try{const body=Object.fromEntries(new FormData(form).entries());const r=await fetch("/api/applications",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const data=await r.json();if(!r.ok)throw new Error(data.error||"تعذر إرسال الطلب.");msg.textContent=data.message;form.reset();}
 catch(err){msg.textContent=err.message;msg.style.color="#ffaaa5";}
 finally{button.disabled=false;button.innerHTML='إرسال طلب التقديم <span>←</span>';}
});