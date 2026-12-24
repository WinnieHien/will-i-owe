// "Will I Owe?" wizard layout. The default. ?layout=current, stack or side opt out. Uses the real Tax engine from tax.js.
(function () {
  var LY = new URLSearchParams(location.search).get('layout');
  if (LY && LY !== 'wizard') return;
  document.body.dataset.layout = 'wizard';
  var DEV = new URLSearchParams(location.search).has('dev');
  var st = document.createElement('style');
  st.textContent = `#wizard{max-width:860px;margin:0 auto;font-family:inherit;color:var(--ink)}
#wizard .top,#wizard .card{max-width:680px}
#wizard .top{margin-bottom:12px}
#wizard .prog{display:flex;gap:6px}
#wizard .pg1{flex:1;font-size:11px;color:var(--mute);cursor:pointer;user-select:none}
#wizard .pg1 i{display:block;height:4px;border-radius:2px;background:var(--line);margin-bottom:4px}
#wizard .pg1.seen i{background:var(--info);opacity:.45}
#wizard .pg1.on i{background:var(--info);opacity:1}
#wizard .pg1.on{color:var(--ink)}
#wizard .pg1.lk2{cursor:default;pointer-events:none}
#wizard .pg1:not(.lk2):hover{color:var(--ink)}
#wizard .pg1:not(.lk2):hover i{transform:scaleY(1.7);transform-origin:top}
#wizard .pg1:focus-visible{outline:2px solid var(--info);outline-offset:3px;border-radius:2px}
#wizard .card{background:var(--card);border:0.5px solid var(--line);border-radius:12px;padding:20px 22px}
#wizard h2{font-size:18px;font-weight:500;margin:0}
#wizard .hd{margin:0 0 4px}
#wizard .sub{font-size:13px;color:var(--mute);margin:0 0 16px;line-height:1.5}
#wizard .orow{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px;min-height:24px}
#wizard .cb2{display:flex;gap:8px;align-items:center;font-size:14px;cursor:pointer}
#wizard .tg{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--mute);cursor:pointer;margin-left:auto;user-select:none}
#wizard .tg input{position:absolute;opacity:0;width:0;height:0}
#wizard .tg .sw{display:block;width:28px;height:16px;border-radius:99px;background:var(--line);position:relative;transition:background .15s;flex:none}
#wizard .tg .sw:after{content:"";position:absolute;top:2px;left:2px;width:12px;height:12px;border-radius:50%;background:var(--card);transition:left .15s}
#wizard .tg input:checked+.sw{background:var(--info)}
#wizard .tg input:checked+.sw:after{left:14px}
#wizard .tg input:focus-visible+.sw{outline:2px solid var(--info);outline-offset:2px}
#wizard .grid{display:grid;grid-template-columns:1.3fr 1fr 1fr;gap:10px 12px;align-items:center}
#wizard .gh{font-size:12px;color:var(--mute)}
#wizard .grid.g2{grid-template-columns:1.3fr 1fr}
#wizard .job{border-top:0.5px solid var(--line);margin-top:16px;padding-top:12px}
#wizard .jh2{display:flex;justify-content:space-between;align-items:center;font-size:14px;font-weight:500}
#wizard .jseg{display:flex;gap:6px;margin:10px 0 12px}
#wizard .jseg button{flex:1;font-size:13px;padding:8px 10px;border:0.5px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink);cursor:pointer}
#wizard .jseg button.on{border:2px solid var(--acc);padding:7px 9px;font-weight:500}
#wizard .jl{font-size:14px;font-weight:500}
#wizard .jn{font-size:12px;color:var(--mute);margin:10px 0 0;line-height:1.5}
#wizard .in{position:relative}
#wizard .in span{position:absolute;left:11px;top:50%;transform:translateY(-50%);color:var(--mute);font-size:14px;pointer-events:none;z-index:1}
#wizard .in input[type=number],#wizard .in input[type=text]{width:100%;box-sizing:border-box;padding-left:26px}
#wizard .rule2{border:0;border-top:0.5px solid var(--line);margin:18px 0 14px}
#wizard .two{display:grid;grid-template-columns:1fr 1fr;gap:12px}
#wizard .fl{font-size:13px;color:var(--mute);margin-bottom:4px;display:block}
#wizard .two input,#wizard .two select{width:100%;box-sizing:border-box}
#wizard .row{display:flex;justify-content:space-between;align-items:center;margin-top:18px;gap:12px}
#wizard .link{font-size:13px;color:var(--info);cursor:pointer;background:none;border:0;padding:0;text-align:left}
#wizard button.lk{background:none;border:0;padding:0;font:inherit;font-size:14px;font-weight:500;color:var(--ink);cursor:pointer;text-align:left;text-decoration:underline dotted;text-decoration-color:var(--mute);text-underline-offset:4px}
#wizard .hp{font-size:12px;color:var(--mute);line-height:1.6;margin:6px 0 0;padding:8px 10px;background:var(--sec);border-radius:8px}
#wizard .hl{margin-top:10px}
#wizard .off{opacity:.4;pointer-events:none}
#wizard button.pri{background:var(--ink);color:var(--card);border-color:transparent}
#wizard button.pri:disabled{opacity:.4;cursor:default}
#wizard .opt{border:0.5px solid var(--line);border-radius:12px;padding:14px 16px;cursor:pointer;margin-bottom:10px;display:flex;gap:12px;align-items:flex-start}
#wizard .opt.on{border:1.5px solid var(--info);padding:13.5px 15.5px}
#wizard .rad{width:16px;height:16px;border-radius:50%;border:1.5px solid var(--mute);margin-top:2px;flex:none;box-sizing:border-box}
#wizard .opt.on .rad{border:5px solid var(--info)}
#wizard .ot{font-size:15px;font-weight:500}
#wizard .od{font-size:13px;color:var(--mute);margin-top:2px}
#wizard .opt.quiet .ot{font-weight:400;color:var(--mute)}
#wizard .sub2{margin:-2px 0 12px 22px;padding-left:12px;border-left:2px solid var(--line)}
#wizard .sub2>p{font-size:12px;color:var(--mute);margin:0 0 8px}
#wizard .sub2 .opt{padding:10px 14px;margin-bottom:8px}
#wizard .sub2 .opt.on{padding:9.5px 13.5px}
#wizard .sub2 .ot{font-size:14px}
#wizard .chk{display:none;margin-top:12px;padding-top:12px;border-top:0.5px solid var(--line)}
#wizard .opt.on .chk{display:block}
#wizard .chk label{display:flex;gap:10px;align-items:center;font-size:14px;padding:6px 0;cursor:pointer}
#wizard .note{font-size:12px;color:var(--mute);margin-top:8px;line-height:1.5}
#wizard .hint{font-size:13px;color:var(--mute);line-height:1.5}
#wizard .big{font-size:22px;font-weight:500;margin:0 0 6px;line-height:1.3}
#wizard .big.xl{font-size:30px;line-height:1.25;margin:6px 0 10px}
#wizard .big.xl.alone{margin-bottom:26px}
#wizard .why{font-size:14px;color:var(--mute);line-height:1.6;margin:0 0 16px}
#wizard .why.xl{font-size:17px;margin:0 0 26px}
#wizard .cav2{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:16px;font-size:12px;color:var(--mute)}
#wizard button.mini{font-size:12px;padding:3px 11px;line-height:1.4;white-space:nowrap}
#wizard details{border:0.5px solid var(--line);border-radius:8px;padding:10px 14px;margin-bottom:10px}
#wizard summary{cursor:pointer;font-size:14px;font-weight:500}
#wizard summary small,#wizard .actbtn small{font-weight:400;font-size:12px;color:var(--mute);margin-left:8px}
#wizard .sec{border-left:3px solid;padding-left:12px;margin:14px 0 6px}
#wizard .sec .sh{font-size:12px;color:var(--mute);margin-bottom:2px}
#wizard .rw{display:flex;justify-content:space-between;gap:12px;padding:4px 0;font-size:14px}
#wizard .rw small{display:block;font-size:12px;color:var(--mute)}
#wizard .rw.t{font-weight:500;border-top:0.5px solid var(--line);margin-top:4px;padding-top:8px}
#wizard .rw.c4row{display:grid;grid-template-columns:1.5fr 1fr 1fr 1fr}
#wizard .rw.c4row>div+div{text-align:right}
#wizard details.mrow{border:0;border-radius:0;padding:0;margin:0}
#wizard .mrow summary{display:flex;justify-content:space-between;gap:12px;font-weight:400;font-size:14px;padding:5px 0;list-style:none}
#wizard .mrow summary::-webkit-details-marker{display:none}
#wizard .mrow summary>span:first-child:before{content:"+ ";color:var(--mute)}
#wizard .mrow[open] summary>span:first-child:before{content:"− "}
#wizard .mrow.c4 summary{display:grid;grid-template-columns:1.5fr 1fr 1fr 1fr}
#wizard .mrow.c4 summary>span+span{text-align:right}
#wizard .mrow.tot summary,#wizard .mrow.sub summary{font-weight:500}
#wizard .mrow.tot summary{border-top:0.5px solid var(--line);margin-top:4px;padding-top:8px}
#wizard .mrow.good summary>span+span{color:var(--ok)}
#wizard .mrow .more{padding:2px 0 8px 14px}
#wizard .n2{font-size:12px;color:var(--mute);line-height:1.55;margin:2px 0 6px}
#wizard .ln{display:flex;justify-content:space-between;gap:12px;font-size:12px;color:var(--mute);padding:2px 0}
#wizard .bu{display:grid;grid-template-columns:1.1fr 1fr 1.2fr 1fr;gap:3px 8px;font-size:12px;margin:6px 0}
#wizard .bu .h{color:var(--mute)}
#wizard .bu .tt{font-weight:500;border-top:0.5px solid var(--line);padding-top:3px}
#wizard .bu small{display:block;color:var(--mute)}
#wizard .cg{display:grid;grid-template-columns:1.4fr 1fr 1fr 1fr;gap:5px 8px;font-size:13px;margin:8px 0}
#wizard .cg .h{font-size:12px;color:var(--mute)}
#wizard .cg .k{color:var(--mute)}
#wizard .cg .r{font-weight:500}
#wizard .neg{color:var(--ok)}
#wizard .sp{display:flex;justify-content:space-between;align-items:center;gap:12px;margin:10px 0 4px}
#wizard .seg{display:flex;gap:6px;flex-wrap:wrap}
#wizard .seg.sm button{font-size:11px;padding:2px 8px}
#wizard .seg button.on{border-color:var(--info);color:var(--info)}
#wizard .seg em{font-style:normal;font-size:10px;color:var(--mute);margin-left:3px}
#wizard .ask{background:var(--sec);border-radius:8px;padding:14px 16px;margin-top:14px}
#wizard .ask p{margin:0 0 10px;font-size:14px;line-height:1.55}
#wizard .ask p.q{font-size:13px;color:var(--mute)}
#wizard .btns{display:flex;gap:8px;flex-wrap:wrap}
#wizard .res{background:var(--sec);border-radius:8px;padding:12px 14px;margin-top:14px;font-size:14px;line-height:1.5}
#wizard .res b{font-weight:500}
#wizard .res .m{margin-top:8px;color:var(--mute);font-size:13px}
#wizard details.dev{border:0;border-radius:0;padding:0;margin:34px 0 0;opacity:.9}
#wizard details.dev>summary{font-size:11px;font-weight:400;color:var(--mute);display:inline-block}
#wizard .dv{margin-top:8px;padding:10px 12px;border:0.5px dashed var(--line);border-radius:8px;font-size:12px}
#wizard .dv button{font-size:11px;padding:3px 10px}
#wizard .dv .rm{display:flex;gap:8px;align-items:center;margin-top:10px;font-size:12px;cursor:pointer}
#wizard .dv .dm{font-size:11px;color:var(--mute);margin:6px 0 0;line-height:1.5}
#wizard details.dev details{border:0;border-radius:0;padding:0;margin:12px 0 0}
#wizard details.dev details>summary{font-size:12px;font-weight:400;color:var(--mute)}
#wizard .vb{margin-top:8px}#wizard .vb input[type=password],#wizard .vb input[type=text]{width:auto;flex:1 1 130px;min-width:0;font-size:12px;padding:4px 8px}
#wizard .vr{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 0;border-top:0.5px solid var(--line);font-size:12px}
#wizard .vf{display:inline-block;font-size:11px;padding:3px 10px;border:0.5px solid var(--line);border-radius:6px;cursor:pointer;margin:0}
#wizard details.vp{margin:8px 0 0}
#wizard .tag{font-size:10px;padding:1px 7px;border-radius:99px;background:var(--sec);color:var(--mute);margin-left:6px}
#wizard .ok{color:var(--ok)}#wizard .cost{color:var(--owe)}#wizard .mu{color:var(--mute)}
#wizard{--info:light-dark(#1d5fd1,#7aa7ff);--sec:light-dark(#eef0f2,#26282c);padding:8px 20px 40px}
#wizard *{box-sizing:border-box}
#wizard label{font-size:inherit;font-weight:inherit;margin-bottom:0}
#wizard .fl{font-size:13px;color:var(--mute);margin-bottom:4px;display:block;font-weight:400}
#wizard .cb2,#wizard .tg,#wizard .chk label,#wizard .dv .rm{display:flex;margin-bottom:0}
#wizard .card{background:var(--card)}
#wizard input,#wizard select{width:100%;min-height:42px;font-size:16px}
#wizard input[type=checkbox]{width:auto;min-height:0}
#wizard .tg input{position:absolute;opacity:0;width:0;height:0;min-height:0}
#wizard button{font:inherit;font-size:14px;min-height:0;padding:7px 14px;border-radius:8px;border:1px solid var(--line);background:transparent;color:var(--ink);cursor:pointer}
#wizard button:hover{border-color:var(--ink)}
#wizard button.link,#wizard button.lk{border:0;padding:0;border-radius:0}
#wizard button.link{color:var(--info);font-size:13px}
#wizard button.pri{background:var(--ink);color:var(--card);border-color:transparent;font-weight:500;padding:9px 20px;min-height:42px}
#wizard .opt{background:transparent}
#wizard .actbtn{display:block;width:100%;text-align:left;background:transparent;border:1px solid var(--line);border-radius:8px;padding:10px 14px;font-weight:500}
#wizard .actbtn small{display:block;margin:2px 0 0}
#wizard details{margin-top:0}
#wizard .mrow summary{min-height:0}
#wizard #mathD{margin-top:14px}
#wizard .top{margin-top:4px}
@media(max-width:560px){#wizard .grid{grid-template-columns:.8fr 1fr 1fr;gap:10px 8px}#wizard button.lk{font-size:13px}#wizard .in span{left:8px}#wizard .w .in input,#wizard .in input[type=number]{padding-left:20px;padding-right:6px}#wizard .big.xl{font-size:26px}#wizard .card{padding:16px}}
body[data-layout=wizard] main,body[data-layout=wizard] .ttools,body[data-layout=wizard] .lede,body[data-layout=wizard] header .lock{display:none}
`;
  document.head.appendChild(st);
  var root = document.createElement('div');
  root.id = 'wizard';
  root.className = 'wrap';
  root.innerHTML = `
<div class="top"><div class="prog" id="prog"></div></div>

<div class="pg" id="p1"><div class="card">
<div class="hd"><h2>Your paycheck</h2></div>
<p class="sub">Grab your latest paystub and copy these three lines. This is the bulk of the effort.</p>
<div class="orow"><span></span><label class="tg"><span>Just looking? Fill in an example</span><input type="checkbox" id="exYc" role="switch"><i class="sw"></i></label></div>
<div class="grid">
<div></div><div class="gh">This paycheck</div><div class="gh">So far this year</div>
<div><button class="lk" data-help="hyG">Gross Pay</button></div>
<div class="in"><span>$</span><input type="number" id="yG" placeholder="4,200"></div><div class="in"><span>$</span><input type="number" id="yGy" placeholder="42,000"></div>
<div class="hp" id="hyG" hidden style="grid-column:1/-1;margin:0">What you earned before anything comes out.</div>
<div><button class="lk" data-help="hyP">Pre-tax deductions</button></div>
<div class="in"><span>$</span><input type="number" id="yP" placeholder="450"></div><div class="in"><span>$</span><input type="number" id="yPy" placeholder="4,500"></div>
<div class="hp" id="hyP" hidden style="grid-column:1/-1;margin:0">Set aside before paying taxes, like 401(k) or health insurance.</div>
<div><button class="lk" data-help="hyW">Federal Withholding</button></div>
<div class="in"><span>$</span><input type="number" id="yW" placeholder="520"></div><div class="in"><span>$</span><input type="number" id="yWy" placeholder="5,200"></div>
<div class="hp" id="hyW" hidden style="grid-column:1/-1;margin:0">Taken out to pay federal income tax.</div>
</div>
<div id="yJobs"></div><button class="link" data-addjob="y" style="margin-top:12px">+ Add another job</button>
<hr class="rule2">
<div class="two">
<div><label class="fl" for="yDate">Pay date for this paycheck</label><input type="date" id="yDate" value="2026-10-16"></div>
<div><label class="fl" for="yFreq">How often you're paid</label><select id="yFreq"><option value="26">Every two weeks</option><option value="24">Twice a month</option><option value="12">Monthly</option><option value="52">Weekly</option></select></div>
</div>
<div class="row"><span></span><button class="pri" data-nav="next">Continue</button></div>
</div></div>

<div class="pg" id="p2" style="display:none"><div class="card">
<h2>Is it just you?</h2>
<p class="sub" style="margin-top:4px">This changes how your tax is figured, so we ask before showing any number.</p>
<div class="opt" id="oA"><div class="rad"></div><div><div class="ot">Just me</div><div class="od">I file on my own, with no spouse or kids.</div></div></div>
<div class="opt" id="oB"><div class="rad"></div><div style="flex:1"><div class="ot">It's more than just me</div><div class="od">Check what applies.</div>
<div class="chk" id="chk"><label><input type="checkbox" id="cM"> I'm married</label><label><input type="checkbox" id="cK"> I have kids or support someone else</label></div></div></div>
<div class="row"><span></span><span><button class="link" data-nav="back" style="margin-right:14px">Back</button><button class="pri" id="n2" data-nav="next" disabled>Continue</button></span></div>
</div></div>

<div class="pg" id="p3" style="display:none"><div class="card">
<div class="hd"><h2>Your spouse's paycheck</h2></div>
<p class="sub">Same three lines from their latest paystub.</p>
<div class="orow"><label class="cb2"><input type="checkbox" id="npc"> They don't have a paycheck</label><label class="tg" id="exSl"><span>Just looking? Fill in an example</span><input type="checkbox" id="exSc" role="switch"><i class="sw"></i></label></div>
<div id="spw">
<div class="grid">
<div></div><div class="gh">This paycheck</div><div class="gh">So far this year</div>
<div><button class="lk" data-help="hsG">Gross Pay</button></div>
<div class="in"><span>$</span><input type="number" id="sG" placeholder="4,200"></div><div class="in"><span>$</span><input type="number" id="sGy" placeholder="42,000"></div>
<div class="hp" id="hsG" hidden style="grid-column:1/-1;margin:0">What they earned before anything comes out.</div>
<div><button class="lk" data-help="hsP">Pre-tax deductions</button></div>
<div class="in"><span>$</span><input type="number" id="sP" placeholder="450"></div><div class="in"><span>$</span><input type="number" id="sPy" placeholder="4,500"></div>
<div class="hp" id="hsP" hidden style="grid-column:1/-1;margin:0">Set aside before paying taxes, like 401(k) or health insurance.</div>
<div><button class="lk" data-help="hsW">Federal Withholding</button></div>
<div class="in"><span>$</span><input type="number" id="sW" placeholder="520"></div><div class="in"><span>$</span><input type="number" id="sWy" placeholder="5,200"></div>
<div class="hp" id="hsW" hidden style="grid-column:1/-1;margin:0">Taken out to pay federal income tax.</div>
</div>
<div id="sJobs"></div><button class="link" data-addjob="s" style="margin-top:12px">+ Add another job</button>
<hr class="rule2">
<div class="two">
<div><label class="fl" for="sDate">Pay date for their paycheck</label><input type="date" id="sDate" value="2026-10-16"></div>
<div><label class="fl" for="sFreq">How often they're paid</label><select id="sFreq"><option value="26">Every two weeks</option><option value="24">Twice a month</option><option value="12">Monthly</option><option value="52">Weekly</option></select></div>
</div>
</div>
<div class="row"><span></span><span><button class="link" data-nav="back" style="margin-right:14px">Back</button><button class="pri" data-nav="next">Continue</button></span></div>
</div></div>

<div class="pg" id="pf" style="display:none"><div class="card">
<h2>How do you file?</h2><p class="sub" style="margin-top:4px">Since you're married, you have two choices.</p>
<div id="pfO"></div>
<button class="link" data-help="hF">Not sure which?</button>
<div class="hp" id="hF" hidden>Most married couples file together. It usually works out better. You can change it later.</div>
<div class="row"><button class="link" data-nav="back">Back</button><button class="pri" data-nav="next">Continue</button></div>
</div></div>

<div class="pg" id="pk" style="display:none"><div class="card">
<h2>Kids and others you support</h2>
<p class="sub" style="margin-top:4px">Each one lowers your tax, so this matters.</p>
<div class="two">
<div><label class="fl">Kids 16 or younger</label><input type="number" id="k1" value="1" min="0"></div>
<div><label class="fl">Others you support</label><input type="number" id="k2" value="0" min="0"></div>
</div>
<button class="link hl" data-help="hK">Who counts as someone I support?</button>
<div class="hp" id="hK" hidden>Others you support might be a 17-year-old, an older child, a parent, or a relative.</div>
<div class="row"><button class="link" data-nav="back">Back</button><button class="pri" id="nk" data-nav="next">Continue</button></div>
</div></div>

<div class="pg" id="pq" style="display:none"><div class="card">
<h2>Who covers most of their costs?</h2>
<p class="sub" style="margin:4px 0 8px">Your answer lets us pick the best filing status for you.</p>
<button class="link" data-help="hQ">What counts as costs?</button>
<div class="hp" id="hQ" hidden>Think food, housing, clothes and school. Kids who live with you most of the year count the most.</div>
<div id="pqS" class="hint" style="margin:12px 0"></div>
<div id="pqO"></div>
<div class="res" id="pqR"></div>
<div class="row"><button class="link" data-nav="back">Back</button><button class="pri" id="nq" data-nav="next">Show my estimate</button></div>
</div></div>

<div class="pg" id="pr" style="display:none"><div class="card" id="rBox"></div></div>
<div class="pg" id="px" style="display:none"><div class="card" id="xBox"></div></div>
<div class="pg" id="pa" style="display:none"><div class="card">
<h2>Your full return <span class="tag">Coming soon</span></h2>
<p class="sub" style="margin-top:4px">A deeper look at other income and deductions is on its way. For now, your number counts your paychecks only.</p>
<div class="row"><button class="link" data-go="pr">Back to my number</button></div>
</div></div>

` + (DEV ? `<details class="dev" id="dev"><summary>Developer</summary><div class="dv"><div class="btns"><button id="clr">Clear data</button><button id="rst">Restart flow</button></div><p class="dm">Clear data wipes every answer and what's saved on this device. Restart flow goes back to the first screen and keeps your answers.</p><label class="rm"><input type="checkbox" id="rem"> Remember which sections I've opened</label><p class="dm" id="remn">Saves open and closed sections on this device so you don't re-click them while testing.</p><div id="vault"></div></div></details>` : '');
  var hdr = document.querySelector('header');
  hdr.parentNode.insertBefore(root, hdr.nextSibling);

var $=function(i){return document.getElementById(i)};var on=function(i,e,f){var el=$(i);if(el)el.addEventListener(e,f)};
function v(i){var x=parseFloat($(i).value);return isNaN(x)?0:x}
function M(n){return '$'+Math.round(Math.abs(n)).toLocaleString()}
function R(n){return Math.round(n/5)*5}
function ls(k,val){try{if(val===undefined)return localStorage.getItem(k);if(val===null)localStorage.removeItem(k);else localStorage.setItem(k,val)}catch(e){return null}}
var ORDER=['p1','p2','p3','pf','pk','pq','pr','px','pa'];
var DM={p1:0,p2:1,p3:1,pf:1,pk:1,pq:1,pr:2,pa:2,px:3};
var PL=['Paycheck','Your return','Estimate','Fix it'];
var TG=['p1','p2','pr','px'];
var RATES=[.10,.12,.22,.24,.32,.35,.37];
var A=$('oA'),B=$('oB'),cM=$('cM'),cK=$('cK'),npc=$('npc');
var fil='mfj',kAns='me',split='pay',cur='p1',covered=false,maxStage=0,openSet={},openHelp={},mathOpen=false,remember=DEV&&ls('wio_rem')==='1';
var exOn={y:false,s:false};
var jobs={y:[],s:[]},jobSeq=0;
var JROWS=[['G','Gross Pay'],['P','Pre-tax deductions'],['W','Federal Withholding']];
function jobHTML(p,j){
 var id=j.id,inp=function(i){return '<div class="in"><span>$</span><input type="number" id="'+i+'" placeholder="0"></div>'};
 var a='<div class="grid" data-m="1"><div></div><div class="gh">This paycheck</div><div class="gh">So far this year</div>'+JROWS.map(function(r){return '<div class="jl">'+r[1]+'</div>'+inp(id+r[0])+inp(id+r[0]+'y')}).join('')+'</div><p class="jn" data-m="1">We\'ll assume you\'re paid on the same schedule as above.</p>';
 var b='<div class="grid g2" data-m="0"><div></div><div class="gh">Total for the year</div>'+JROWS.map(function(r){return '<div class="jl">'+r[1]+'</div>'+inp(id+'t'+r[0])}).join('')+'</div><p class="jn" data-m="0">Nothing more is coming from this job, so we count it as it is.</p>';
 return '<div class="job" id="'+id+'w"><div class="jh2"><span class="jt"></span><button class="link" data-rmjob="'+p+','+id+'">Remove</button></div><div class="jseg"><button data-still="'+id+',1">I still work here</button><button data-still="'+id+',0">I stopped working here</button></div>'+a+b+'</div>'}
function jobUI(p){
 jobs[p].forEach(function(j,i){var w=$(j.id+'w');if(!w)return;
  w.querySelector('.jt').textContent=i===0?'Second job':'Job '+(i+2);
  var bs=w.querySelectorAll('.jseg button');bs[0].classList.toggle('on',j.still);bs[1].classList.toggle('on',!j.still);
  w.querySelectorAll('[data-m]').forEach(function(e){e.style.display=(e.dataset.m==='1')===j.still?'':'none'})})}
function addJob(p){var j={id:p+'J'+(++jobSeq),still:true};jobs[p].push(j);$(p+'Jobs').insertAdjacentHTML('beforeend',jobHTML(p,j));jobUI(p)}
function rmJob(p,id){jobs[p]=jobs[p].filter(function(j){return j.id!==id});var w=$(id+'w');if(w)w.remove();jobUI(p)}
function rebuildJobs(d){
 ['y','s'].forEach(function(p){$(p+'Jobs').innerHTML='';jobs[p]=((d&&d[p])||[]).map(function(j){return {id:j.id,still:!!j.still}});
  jobs[p].forEach(function(j){jobSeq=Math.max(jobSeq,parseInt(j.id.split('J')[1],10)||0);$(p+'Jobs').insertAdjacentHTML('beforeend',jobHTML(p,j))});jobUI(p)})}
function persist(){if(remember)ls('wio_ui',JSON.stringify({openSet:openSet,openHelp:openHelp,mathOpen:mathOpen}))}
function applyHelp(){Object.keys(openHelp).forEach(function(k){var el=$(k);if(el)el.hidden=!openHelp[k]})}
function married(){return B.classList.contains('on')&&cM.checked}
function kids(){return B.classList.contains('on')&&cK.checked}
function joint(){return married()&&fil!=='mfs'}
function inc(id){if(id==='p3'||id==='pf')return married();if(id==='pk')return kids();if(id==='pq')return kids()&&!joint();return true}
function step(id,d){var i=ORDER.indexOf(id);do{i+=d}while(i>=0&&i<ORDER.length&&!inc(ORDER[i]));return ORDER[i]||id}
var YR=2026;
var FREQ={'26':'biweekly','24':'semimonthly','12':'monthly','52':'weekly'};
function person(p){
 var fq=FREQ[$(p+'Freq').value]||'biweekly',ds=$(p+'Date').value||$('yDate').value||'2026-10-16',d=new Date(ds+'T00:00:00');
 var left=Tax.paychecksLeft(d,fq),tot=Tax.paychecksInYear(d,fq),n=Math.max(1,tot-left);
 function f(a,b){var c=v(p+a),so=v(p+b)||c*n;
  jobs[p].forEach(function(j){if(j.still){var c2=v(j.id+a);c+=c2;so+=v(j.id+b)||c2*n}else so+=v(j.id+'t'+a)});
  return{so:so,co:c*left,cc:c}}
 return{g:f('G','Gy'),p:f('P','Py'),w:f('W','Wy'),left:left,gross:v(p+'G'),month:d.getMonth(),date:d,fq:fq}}
function sum(o){return o.so+o.co}
function calc(){
 var mar=married(),y=person('y'),hasS=mar&&!npc.checked;
 var s=hasS?person('s'):{g:{so:0,co:0},p:{so:0,co:0},w:{so:0,co:0},left:0,gross:0};
 var gS=y.g.so+s.g.so,gC=y.g.co+s.g.co,pre=sum(y.p)+sum(s.p),wh=sum(y.w)+sum(s.w);
 var k1=v('k1'),k2=v('k2'),kd=kids();
 var count=kd&&(joint()||kAns==='me');
 var status=mar?(fil==='mfs'?'mfs':'mfj'):((kd&&kAns==='me')?'hoh':'single');
 YR=Tax.yearFor(y.date);
 var pr=Tax.project({year:YR,status:status,freq:y.fq,payDate:y.date,left:y.left,
  ytdWages:y.g.so-y.p.so,ytdFit:y.w.so,curWages:Math.max(0,y.g.cc-y.p.cc),curFit:y.w.cc,
  kids:count?k1:0,otherDeps:count?k2:0,spouseWages:hasS?sum(s.g)-sum(s.p):0,spouseFit:hasS?sum(s.w):0});
 var cred=Math.min(pr.before,pr.credits);
 return{y:y,s:s,mar:mar,hasS:hasS,status:status,gS:gS,gC:gC,pre:pre,wh:pr.withheld,ded:pr.deduction,agi:pr.agi,taxable:pr.taxable,tax:pr.before,cred:cred,total:pr.tax,diff:pr.gap,rows:pr.brackets,top:pr.marginal,year:pr.year}}
function ln(x,y){return '<div class="ln"><span>'+x+'</span><span>'+y+'</span></div>'}
function bl(rows,who){return rows.map(function(b,i){return ln((who||'')+(i===0?'The first':i===rows.length-1?'The last':'The next')+' '+M(b.amount)+' is taxed at '+Math.round(b.rate*100)+'%',M(b.tax))}).join('')}
function mrow(label,cells,note,lines,cls,tag){
 var cs=Array.isArray(cells)?cells:[cells],k=label.toLowerCase().replace(/[^a-z]+/g,'-');
 var tone={'Federal Withholding':'good'}[label];cls=[cls,tone].filter(Boolean).join(' ');
 var body=(note?'<p class="n2">'+note+'</p>':'')+(lines||[]).filter(Boolean).join('');
 var cells2=cs.map(function(c){return '<span>'+c+'</span>'}).join('');
 var isT=/tot/.test(cls||'');
 if(!body){
  if(cs.length>1)return '<div class="rw c4row'+(isT?' t':'')+'"><div>'+label+'</div>'+cs.map(function(c){return '<div>'+c+'</div>'}).join('')+'</div>';
  return '<div class="rw'+(isT?' t':'')+'"><div>'+label+'</div><div>'+cs[0]+'</div></div>'}
 return '<details class="mrow'+(cs.length>1?' c4':'')+(cls?' '+cls:'')+'" data-k="'+k+'"'+(openSet[k]?' open':'')+'><summary><span>'+label+(tag?' <small>'+tag+'</small>':'')+'</span>'+cells2+'</summary><div class="more">'+body+'</div></details>'}
function buildup(people,caption,more){
 var rows=people,so=0,st=0;
 var h='<div class="bu"><span class="h"></span><span class="h">So far</span><span class="h">Still coming</span><span class="h">Full year</span>';
 rows.forEach(function(p){so+=p.so;st+=p.st;h+='<span>'+p.who+(p.sub?'<small>'+p.sub+'</small>':'')+'</span><span>'+M(p.so)+'</span><span>'+(p.st?M(p.st):'–')+(p.n?'<small>'+p.n+(p.n===1?' paycheck':' paychecks')+'</small>':'')+'</span><span>'+M(p.so+p.st)+'</span>'});
 if(rows.length>1)h+='<span class="tt">Together</span><span class="tt">'+M(so)+'</span><span class="tt">'+M(st)+'</span><span class="tt">'+M(so+st)+'</span>';
 return h+'</div>'+(caption?'<p class="n2">'+caption+'</p>':'')+(more?'<p class="n2">'+more+'</p>':'')}
function chain(c0,even){
 var T=Tax.YEARS[c0.year],st=T.starts.single,std=T.std.single;
 var yw=sum(c0.y.g)-sum(c0.y.p),sw=sum(c0.s.g)-sum(c0.s.p);
 var aY=Tax.bracketTax(Math.max(0,yw-std),st),aS=Tax.bracketTax(Math.max(0,sw-std),st),alone=aY+aS;
 var p=(yw+sw)>0?yw/(yw+sw):.5,sav=c0.tax-alone,cr=-c0.cred;
 var fin=even?[c0.total/2,c0.total/2]:[aY+sav*p+cr*p,aS+sav*(1-p)+cr*(1-p)];
 return{yw:yw,sw:sw,aY:aY,aS:aS,alone:alone,p:p,sav:sav,cr:cr,fin:fin,std:std,st:st}}
function money(n){return n<0?'<span class="neg">−'+M(n)+'</span>':M(n)}
function mathRows(c){
 var so=Math.max(0,c.y.g.so-c.y.p.so),st=Math.max(0,c.y.g.co-c.y.p.co),A,Bb,C;
 var stName={single:'Single',hoh:'Head of household',mfj:'Married filing jointly',mfs:'Married filing separately'}[c.status];
 var people=[{who:'You',sub:jobs.y.length?'Paychecks from your jobs':'Paychecks from your job',so:so,st:st,n:c.y.left}];
 if(c.hasS)people.push({who:'Your spouse',sub:jobs.s.length?'Paychecks from their jobs':'Paychecks from their job',so:Math.max(0,c.s.g.so-c.s.p.so),st:Math.max(0,c.s.g.co-c.s.p.co),n:c.s.left});
 A=[mrow('Total income',M(c.agi),'',[buildup(people,(c.mar?'':'It should match box 1 of your W-2 next January.'),'An estimate for the full year, from your Gross Pay minus Pre-tax deductions. Tax year '+c.year+'.')]),
  mrow('Standard deduction','−'+M(c.ded),'The amount the IRS lets everyone subtract from income before tax. This amount is for '+stName+'.'),
  mrow('Taxable income',M(c.taxable),'What\'s left to be taxed.',[],'sub')];
 Bb=[mrow('Income tax',M(c.tax),'The tax on your income. Income is taxed in buckets, and each bucket has its own rate.',[bl(c.rows)],'','on '+M(c.taxable))];
 if(c.cred)Bb.push(mrow('Tax credits','−'+M(c.cred),'Money off your tax itself, for kids and people you support.'));
 Bb.push(mrow('Total tax',M(c.total),'Your tax bill for the year. What you owe to the IRS from just your job.',[],'tot'));
 var wp=[{who:'You',so:c.y.w.so,st:c.y.w.co,n:c.y.left}];if(c.hasS)wp.push({who:'Your spouse',so:c.s.w.so,st:c.s.w.co,n:c.s.left});
 C=[mrow('Total tax',M(c.total),'',[],'sub'),
  mrow('Federal Withholding',M(c.wh),'Taken out of paychecks to pay federal income tax.',[buildup(wp,'')]),
  mrow(c.diff>0?'You owe':'You get back',M(R(c.diff)),'',[],'tot')];
 return {A:A,B:Bb,C:C}}
function coupleMath(c0,even){
 var ch=chain(c0,even),std=ch.std,R3=function(a,b,t){return [money(a),money(b),money(t)]};
 var yw=ch.yw,sw=ch.sw,wy=sum(c0.y.w),ws=sum(c0.s.w);
 var peopleLine='You: '+M(c0.y.g.so-c0.y.p.so)+' so far'+(c0.y.left?', plus '+c0.y.left+' more '+(c0.y.left===1?'paycheck':'paychecks'):'')+'. Your spouse: '+M(c0.s.g.so-c0.s.p.so)+' so far'+(c0.s.left?', plus '+c0.s.left+' more '+(c0.s.left===1?'paycheck':'paychecks'):'')+'.';
 var A=[mrow('Total income',[M(yw),M(sw),M(yw+sw)],'An estimate for the full year, from your Gross Pay minus Pre-tax deductions. Tax year '+c0.year+'. '+peopleLine),
  mrow('Standard deduction',['−'+M(std),'−'+M(std),'−'+M(c0.ded)],'The amount the IRS lets everyone subtract from income before tax. You and your spouse each get the Single amount, and together you get the Married filing jointly amount.'),
  mrow('Taxable income',R3(yw-std,sw-std,c0.taxable),'What\'s left to be taxed. A green minus is a standard deduction you don\'t use. It lowers the tax on your partner\'s pay.')];
 var B=[];
 if(even){B.push(mrow('Income tax, filing jointly',['','',M(c0.tax)],'The tax on your combined taxable income when you file together.'));if(c0.cred)B.push(mrow('Tax credits',['','','−'+M(c0.cred)],'Money off your tax itself, for kids and people you support.'))}
 else{
  B.push(mrow('Tax as single filers',[M(ch.aY),M(ch.aS),M(ch.alone)],'What each of you would owe if you were single. Being married is what saves you the difference below.',[bl(Tax.bracketRows(Math.max(0,yw-std),ch.st),'You: '),bl(Tax.bracketRows(Math.max(0,sw-std),ch.st),'Your spouse: ')]));
  B.push(mrow('Joint filing savings',R3(ch.sav*ch.p,ch.sav*(1-ch.p),ch.sav),'Couples get wider tax brackets, and any standard deduction one of you doesn\'t use goes to the other. Shared by how much each of you earns.',[bl(c0.rows,'As a couple: ')]));
  B.push(mrow('Income tax, filing jointly',R3(ch.aY+ch.sav*ch.p,ch.aS+ch.sav*(1-ch.p),c0.tax),'The tax on your combined taxable income when you file together.',[],'sub'));
  if(c0.cred)B.push(mrow('Tax credits',R3(ch.cr*ch.p,ch.cr*(1-ch.p),ch.cr),'Money off your tax itself, for kids and people you support. Shared by how much each of you earns.'))}
 B.push(mrow('Total tax',R3(ch.fin[0],ch.fin[1],c0.total),'Your tax bill for the year. What you owe to the IRS from just your job.',[],'tot'));
 var gy=ch.fin[0]-wy,gs=ch.fin[1]-ws,oc=function(g){return Math.abs(g)<50?'About right':g>0?'<span class="cost">Owe '+M(g)+'</span>':'<span class="ok">Refund '+M(g)+'</span>'};
 var C=[mrow('Total tax',R3(ch.fin[0],ch.fin[1],c0.total),'',[],'sub'),
  mrow('Federal Withholding',[M(wy),M(ws),M(wy+ws)],'Taken out of paychecks to pay federal income tax.'),
  mrow(c0.diff>0?'You owe':'You get back',[oc(gy),oc(gs),M(R(c0.diff))],'',[],'tot')];
 return {A:A,B:B,C:C,ch:ch,gy:gy,gs:gs,wy:wy,ws:ws}}
function sections(S){
 return '<div class="sec" style="border-color:var(--ok)"><div class="sh">1. What gets taxed</div>'+S.A.join('')+'</div>'+
 '<div class="sec" style="border-color:var(--owe)"><div class="sh">2. What that costs</div>'+S.B.join('')+'</div>'+
 '<div class="sec" style="border-color:var(--info)"><div class="sh">3. Where that leaves you</div>'+S.C.join('')+'</div>'}
function render(){
 var box=$('rBox'),open=mathOpen;
 var c=calc(),amt=R(c.diff),owe=c.diff>0,even=Math.abs(c.diff)<50;
 covered=c.diff<50;
 var h,why='';
 if(!covered){h="From your paychecks alone, you'll likely owe about "+M(amt)+" in April."}
 else{h="Your paychecks are on track.";why=even?"You'll likely break even in April.":"You'll likely get about "+M(amt)+" back in April."}
 var m='<details id="mathD"'+(open?' open':'')+'><summary>Show me the math</summary>';
 m+=sections(mathRows(c));
 var cp=(c.hasS&&joint())?coupleMath(c,split==='even'):null;
 if(cp){
  var ch=cp.ch,sy=ch.fin[0],ss=ch.fin[1],gy=cp.gy,gs=cp.gs,ev=split==='even';
  var op=function(i){return openHelp[i]?'':' hidden'};
  var state=function(g){return Math.abs(g)<50?'About right':g>0?'Owe '+M(g):'Refund '+M(g)};
  var cell=function(g){return '<span class="r '+(g>=50?'cost':g<=-50?'ok':'')+'">'+state(g)+'</span>'};
  var lowerIsSpouse=ch.sw<ch.yw,close=Math.abs(ch.yw-ch.sw)<0.1*Math.max(ch.yw,ch.sw,1);
  var note=close?'You earn about the same, so this comes out close to splitting by pay.':'Even looks simple, but '+(lowerIsSpouse?'your spouse would':'you would')+' cover as much as '+(lowerIsSpouse?'you':'your spouse')+' on much less pay. That\'s why we split by pay.';
  var title=owe&&!even?'Who owes what?':(!owe&&!even)?'Who gets the refund?':'Who\'s covering what?';
  m+='<div style="margin-top:14px"><button class="actbtn" data-help="covP">'+title+'<small>Who owes what, and how to even it out</small></button></div>'+
   '<div id="covP"'+op('covP')+'>'+
   '<div class="sp"><p class="n2" style="margin:0"><b style="font-weight:500">'+(ev?'We split your tax evenly between you.':'We split your tax by what each of you earns.')+'</b></p><div class="seg sm"><button data-split="pay" class="'+(!ev?'on':'')+'">Split by pay <em>Recommended</em></button><button data-split="even" class="'+(ev?'on':'')+'">Split evenly</button></div></div>'+
   (ev?'<p class="n2">'+note+'</p>':'')+
   '<div class="cg"><span></span><span class="h">You</span><span class="h">Your spouse</span><span class="h">Together</span>'+
   '<span class="k">Share of the tax</span><span>'+money(sy)+'</span><span>'+money(ss)+'</span><span>'+money(c.total)+'</span>'+
   '<span class="k">Federal Withholding</span><span>'+M(cp.wy)+'</span><span>'+M(cp.ws)+'</span><span>'+M(cp.wy+cp.ws)+'</span>'+
   '<span class="k r">Where that leaves you</span>'+cell(gy)+cell(gs)+cell(gy+gs)+'</div>'+
   '<div style="margin-top:8px"><button class="link" data-help="fullP">See each person\'s full math</button></div>'+
   '<div id="fullP"'+op('fullP')+' style="margin-top:6px"><div class="rw c4row"><div></div><div class="gh">You</div><div class="gh">Your spouse</div><div class="gh">Together</div></div>'+sections(cp)+'</div></div>'}
 m+='</details>';
 var tail;
 if(!covered){
  tail='<div class="cav2" style="margin-top:14px"><button class="mini" data-go="pa">Does this hold up with my other income?</button><button class="pri mini" data-go="px">How to fix it</button></div>'}
 else{
  tail='<div class="cav2"><span>Only your paychecks are counted.</span><button class="mini" data-go="pa">Check other income and deductions</button></div>'}
 box.innerHTML='<p class="big xl '+(covered?'ok':'cost alone')+'">'+h+'</p>'+(why?'<p class="why xl">'+why+'</p>':'')+m+tail}
function renderFix(){
 var c=calc(),gap=c.diff,box=$('xBox'),h,b='';
 var late=c.y.month>=9||c.y.left<1;
 h='<h2>Here\'s how to close the gap</h2><p class="sub" style="margin-top:4px">About '+M(R(gap))+' is left to cover. This is the simplest way.</p>';
 if(late)b='<div class="rw" style="display:block"><b style="font-weight:500">Make a one-time payment to the IRS of about '+M(R(gap))+' to break even.</b><small style="margin-top:6px">Pay online at IRS Direct Pay and choose Estimated Tax for tax year '+c.year+'.</small></div>';
 else{var e=Math.ceil(gap/c.y.left/5)*5;b='<div class="rw" style="display:block"><b style="font-weight:500">Have about '+M(e)+' more taken out of each of your next '+c.y.left+' paychecks.</b><small style="margin-top:6px">On a new W-4, put it in step 4(c), Extra withholding. Your payroll team applies it from the next paycheck.</small></div>'}
 if(c.hasS){var yg=sum(c.y.g),sg=sum(c.s.g),gy=gap*yg/(yg+sg||1);b+='<div class="sec" style="border-color:var(--mute)"><div class="sh">Cover the gap, split by pay</div><div class="rw"><div>You</div><div>'+M(R(gy))+'</div></div><div class="rw"><div>Your spouse</div><div>'+M(R(gap-gy))+'</div></div></div>'}
 box.innerHTML=h+b+'<div class="row"><button class="link" data-go="pr">Back to my number</button></div>'}
function buildFiling(){
 var o=[['mfj','Together (Recommended)','One return for both of you.'],['mfs','Separately','Each of you files your own return.']];
 $('pfO').innerHTML=o.map(function(x){return '<div class="opt'+(fil===x[0]?' on':'')+'" data-fil="'+x[0]+'"><div class="rad"></div><div><div class="ot">'+x[1]+'</div><div class="od">'+x[2]+'</div></div></div>'}).join('')}
function buildQ(){
 var mar=married(),k1=v('k1'),k2=v('k2'),sp=mar?'spouse':'partner';
 var elseOn=kAns==='pending'||kAns==='shared'||kAns==='else';
 $('pqS').textContent=k1+(k1===1?' kid':' kids')+' 16 or younger, '+k2+(k2===1?' other person':' other people')+' you support';
 function op(key,on,t,d,cls){return '<div class="opt'+(on?' on':'')+(cls?' '+cls:'')+'" data-q="'+key+'"><div class="rad"></div><div><div class="ot">'+t+'</div><div class="od">'+d+'</div></div></div>'}
 var html=op('me',kAns==='me','Mostly me','I pay more than half of what they cost.')+
  op('pend',elseOn,'Something else','We split it, or someone else pays most.');
 if(elseOn)html+='<div class="sub2"><p>Which is closer?</p>'+op('shared',kAns==='shared','We split it','You and a partner or spouse each cover part.')+op('else',kAns==='else','Someone else pays most','They live mostly with someone else.')+'</div>';
 html+=op('unsure',kAns==='unsure',"I'm not sure","We'll leave them out for now.",'quiet');
 $('pqO').innerHTML=html;
 $('nq').disabled=kAns==='pending';
 var t;
 if(kAns==='pending')t='<span class="hint">Pick the one that\'s closer to continue.</span>';
 else if(kAns==='unsure')t='<b>We\'ll leave them out for now and file you on your own.</b> Your number stays on the cautious side. You can come back and change this any time.';
 else if(kAns==='else')t='<b>We won\'t count them.</b> Whoever covers most of their costs usually claims them. You can add them back if that changes.';
 else if(!mar&&kAns==='me')t='<b>Best for you: head of household.</b> It has a bigger deduction than filing on your own, and we count your kids for credits.';
 else if(mar&&kAns==='me')t='<b>You file separately, and we count them.</b> Only one of you can claim each child, so your spouse shouldn\'t count them too.';
 else if(kAns==='shared')t='<b>We\'ll leave them out for now'+(mar?'':' and file you on your own')+'.</b> Your number stays on the cautious side. Only one of you can claim each child, so you can come back and change this once you\'ve agreed who will.';
 $('pqR').innerHTML=t}
function exUI(p){$(p==='y'?'exYc':'exSc').checked=exOn[p]}
function ex(p){var e=p==='y'?[4200,42000,450,4500,520,5200]:[3000,30000,300,3000,260,2600],k=['G','Gy','P','Py','W','Wy'];k.forEach(function(x,i){$(p+x).value=e[i]});exOn[p]=true;exUI(p)}
function exClear(p){['G','Gy','P','Py','W','Wy'].forEach(function(x){$(p+x).value=''});exOn[p]=false;exUI(p)}
function show(id){
 if(id==='px'&&calc().diff<50)id='pr';
 cur=id;document.querySelectorAll('.pg').forEach(function(p){p.style.display=p.id===id?'block':'none'});
 maxStage=Math.max(maxStage,DM[id]);
 if(id==='pf')buildFiling();if(id==='pq')buildQ();
 if(id==='pk')$('nk').textContent=(!married()&&kids()||married()&&fil==='mfs')?'Continue':'Show my estimate';
 if(id==='pr')render();else if(id!=='pa')covered=false;
 if(id==='px')renderFix();
 var pl=(covered&&(id==='pr'||id==='pa'))?PL.slice(0,3):PL,now=DM[id];
 $('prog').innerHTML=pl.map(function(n,i){
  var c='pg1'+(i<=now?' on':(i<=maxStage?' seen':''))+(i>maxStage?' lk2':'');
  return '<div class="'+c+'" role="button" tabindex="'+(i>maxStage?-1:0)+'" data-go="'+TG[i]+'"'+(i===now?' aria-current="step"':'')+'><i></i>'+n+'</div>'}).join('')}
function upd(){
 var ok=A.classList.contains('on')||(B.classList.contains('on')&&(cM.checked||cK.checked));
 $('n2').disabled=!ok}
function clearAll(){
 ['yG','yGy','yP','yPy','yW','yWy','sG','sGy','sP','sPy','sW','sWy'].forEach(function(i){$(i).value=''});
 $('yDate').value='2026-10-16';$('sDate').value='2026-10-16';$('yFreq').selectedIndex=0;$('sFreq').selectedIndex=0;$('k1').value=1;$('k2').value=0;
 cM.checked=false;cK.checked=false;npc.checked=false;$('spw').classList.remove('off');$('exSl').style.visibility='visible';A.classList.remove('on');B.classList.remove('on');
 exOn.y=false;exOn.s=false;exUI('y');exUI('s');
 fil='mfj';kAns='me';split='pay';covered=false;maxStage=0;openSet={};openHelp={};mathOpen=false;ls('wio_ui',null);ls('wio_ans',null);rebuildJobs(null);
 document.querySelectorAll('.card details').forEach(function(d){d.open=false});
 document.querySelectorAll('.hp').forEach(function(h){h.hidden=true});
 upd();show('p1');$('prog').scrollIntoView({block:'center'})}
function restartFlow(){show('p1');$('prog').scrollIntoView({block:'center'})}
A.addEventListener('click',function(){A.classList.add('on');B.classList.remove('on');upd()});
B.addEventListener('click',function(){B.classList.add('on');A.classList.remove('on');upd()});
cM.addEventListener('change',upd);cK.addEventListener('change',upd);
npc.addEventListener('change',function(){$('spw').classList.toggle('off',npc.checked);$('exSl').style.visibility=npc.checked?'hidden':'visible'});
$('exYc').addEventListener('change',function(){if(this.checked)ex('y');else exClear('y')});
$('exSc').addEventListener('change',function(){if(this.checked)ex('s');else exClear('s')});
$('chk').addEventListener('click',function(e){e.stopPropagation()});
on('clr','click',clearAll);
on('rst','click',restartFlow);
on('rem','change',function(){
 remember=$('rem').checked;ls('wio_rem',remember?'1':'0');
 if(remember)persist();else ls('wio_ui',null)});
document.getElementById('wizard').addEventListener('toggle',function(e){var d=e.target;
 if(d.classList&&d.classList.contains('mrow'))openSet[d.dataset.k]=d.open;
 else if(d.id==='mathD')mathOpen=d.open;
 else return;
 persist()},true);
document.getElementById('wizard').addEventListener('keydown',function(e){
 var t=e.target;if((e.key==='Enter'||e.key===' ')&&t.classList&&t.classList.contains('pg1')&&!t.classList.contains('lk2')){e.preventDefault();show(t.dataset.go)}});
document.getElementById('wizard').addEventListener('click',function(e){
 var t=e.target.closest('[data-go],[data-nav],[data-split],[data-fil],[data-q],[data-help],[data-addjob],[data-rmjob],[data-still]');if(!t)return;
 if(t.dataset.help){var el=$(t.dataset.help);if(el){el.hidden=!el.hidden;openHelp[t.dataset.help]=!el.hidden;persist()}}
 else if(t.dataset.addjob)addJob(t.dataset.addjob);
 else if(t.dataset.rmjob){var rj=t.dataset.rmjob.split(',');rmJob(rj[0],rj[1])}
 else if(t.dataset.still){var sj=t.dataset.still.split(',');['y','s'].forEach(function(pp){jobs[pp].forEach(function(j){if(j.id===sj[0])j.still=sj[1]==='1'})});jobUI('y');jobUI('s')}
 else if(t.dataset.go)show(t.dataset.go);
 else if(t.dataset.split){split=t.dataset.split;render()}
 else if(t.dataset.fil){fil=t.dataset.fil;buildFiling()}
 else if(t.dataset.q){var q=t.dataset.q;kAns=(q==='pend')?((kAns==='shared'||kAns==='else')?kAns:'pending'):q;buildQ()}
 else if(t.dataset.nav==='back')show(cur==='px'?'pr':step(cur,-1));
 else if(t.dataset.nav==='next'){
  if(cur==='p1'&&!v('yG')&&!v('yGy'))ex('y');
  if(cur==='p3'&&!npc.checked&&!v('sG')&&!v('sGy'))ex('s');
  show(step(cur,1))}
});
if($('rem'))$('rem').checked=remember;
exUI('y');exUI('s');
if(remember){try{var sv=JSON.parse(ls('wio_ui')||'{}');openSet=sv.openSet||{};openHelp=sv.openHelp||{};mathOpen=!!sv.mathOpen;applyHelp()}catch(e){}}
// Remember answers on this device so a refresh doesn't wipe them.
var SAVE='wio_ans';
function snapAns(){
 var f={};document.querySelectorAll('#wizard input,#wizard select').forEach(function(e){if(!e.id||e.id==='rem'||e.closest('#vault'))return;f[e.id]=e.type==='checkbox'?e.checked:e.value});
 return {f:f,a:A.classList.contains('on'),b:B.classList.contains('on'),fil:fil,kAns:kAns,split:split,cur:cur,maxStage:maxStage,ex:exOn,jobs:JSON.parse(JSON.stringify(jobs))}}
function saveAns(){ls(SAVE,JSON.stringify(snapAns()))}
function applyAns(d){
 rebuildJobs(d.jobs);
 Object.keys(d.f).forEach(function(id){var e=$(id);if(!e)return;if(e.type==='checkbox')e.checked=d.f[id];else e.value=d.f[id]});
 A.classList.toggle('on',d.a);B.classList.toggle('on',d.b);fil=d.fil;kAns=d.kAns;split=d.split;maxStage=d.maxStage||0;exOn=d.ex||exOn;
 $('spw').classList.toggle('off',npc.checked);$('exSl').style.visibility=npc.checked?'hidden':'visible';exUI('y');exUI('s');upd();
 return d.cur}
function loadAns(){
 try{var d=JSON.parse(ls(SAVE)||'null');if(!d)return false;return applyAns(d)}catch(e){return false}}
var back=loadAns();
show(back&&ORDER.indexOf(back)>=0&&inc(back)?back:'p1');
['input','change','click'].forEach(function(ev){$('wizard').addEventListener(ev,function(){setTimeout(saveAns,0)})});

// Saved profiles (dev panel only). Kept in this browser's local storage. Nothing is in the code or sent anywhere.
if(DEV&&$('vault')){(function(){
 var VK='wio_profiles',V=$('vault'),msg='',data=load();
 function load(){try{var d=JSON.parse(ls(VK)||'null');return d&&d.people?d:{people:[]}}catch(e){return {people:[]}}}
 function store(m){ls(VK,JSON.stringify(data));msg=m||'';draw()}
 function esc(t){return String(t).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
 function person(n){var k=n.trim().toLowerCase();for(var i=0;i<data.people.length;i++)if(data.people[i].name.toLowerCase()===k)return data.people[i];var p={name:n.trim(),profiles:[]};data.people.push(p);return p}
 function ago(t){return new Date(t).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}
 function draw(){
  var h='<details><summary>Saved profiles</summary><div class="vb"><p class="dm">Saved only in this browser, never on the site. Export a backup to keep them or move them to another device.</p>';
  h+='<div class="btns" style="margin-top:8px"><input type="text" id="vpn" placeholder="Person" list="vpl" autocomplete="off"><datalist id="vpl">'+data.people.map(function(p){return '<option value="'+esc(p.name)+'">'}).join('')+'</datalist><input type="text" id="vlb" placeholder="Label, e.g. 2026 paycheck" autocomplete="off"><button id="vsv">Save current numbers</button></div>';
  h+=data.people.length?data.people.map(function(p,pi){return '<details class="vp" open><summary>'+esc(p.name)+' <span class="dm">'+p.profiles.length+'</span></summary>'+p.profiles.map(function(r,ri){return '<div class="vr"><span>'+esc(r.label)+' <span class="dm">'+ago(r.ts)+'</span></span><span class="btns"><button data-vo="'+pi+','+ri+'">Open</button><button data-vu="'+pi+','+ri+'">Update</button><button data-vd="'+pi+','+ri+'">Delete</button></span></div>'}).join('')+'</details>'}).join(''):'<p class="dm">Nothing saved yet. Fill in the wizard, then save it under a person.</p>';
  h+='<div class="btns" style="margin-top:10px"><button id="vex">Export backup</button><label class="vf">Import backup<input type="file" id="vim" accept=".json,application/json" hidden></label></div>';
  h+=(msg?'<p class="dm" role="status" style="color:var(--ink)">'+esc(msg)+'</p>':'')+'</div></details>';
  var was=V.querySelector('details');var wasOpen=!was||was.open;V.innerHTML=h;V.querySelector('details').open=wasOpen}
 V.addEventListener('click',function(e){
  var t=e.target;if(!t.closest)return;
  if(t.id==='vsv'){
   var n=$('vpn').value.trim(),l=$('vlb').value.trim();if(!n||!l){msg='Add a person and a label.';draw();return}
   var pr=person(n),ex=null;pr.profiles.forEach(function(x){if(x.label.toLowerCase()===l.toLowerCase())ex=x});
   if(ex){if(!confirm('"'+ex.label+'" for '+pr.name+' already exists. Replace it with the current numbers?'))return;ex.snap=snapAns();ex.ts=Date.now();store('Updated "'+ex.label+'" for '+pr.name+'.')}
   else{pr.profiles.push({id:Date.now().toString(36),label:l,ts:Date.now(),snap:snapAns()});store('Saved "'+l+'" under '+n+'.')}}
  else if(t.dataset&&t.dataset.vu){var qu=t.dataset.vu.split(','),pu=data.people[qu[0]],ru=pu.profiles[qu[1]];
   if(!confirm('Replace "'+ru.label+'" for '+pu.name+' with the numbers currently in the wizard?'))return;ru.snap=snapAns();ru.ts=Date.now();store('Updated "'+ru.label+'" for '+pu.name+'.')}
  else if(t.dataset&&t.dataset.vo){var q=t.dataset.vo.split(','),r=data.people[q[0]].profiles[q[1]];
   applyAns(r.snap);maxStage=Math.max(maxStage,2);saveAns();show(inc('pr')?'pr':'p1');msg='Opened "'+r.label+'". Change numbers, then press Update on it, or Save to replace it.';draw();$('vpn').value=data.people[q[0]].name;$('vlb').value=r.label;$('prog').scrollIntoView({block:'center'})}
  else if(t.dataset&&t.dataset.vd){var q2=t.dataset.vd.split(','),pp=data.people[q2[0]],rr=pp.profiles[q2[1]];
   if(!confirm('Delete "'+rr.label+'" for '+pp.name+'?'))return;pp.profiles.splice(q2[1],1);if(!pp.profiles.length)data.people.splice(q2[0],1);store('Deleted.')}
  else if(t.id==='vex'){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,1)],{type:'application/json'}));a.download='will-i-owe-profiles-'+new Date().toISOString().slice(0,10)+'.json';document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},500);msg='Backup downloaded.';draw()}});
 V.addEventListener('keydown',function(e){if(e.key==='Enter'&&e.target.tagName==='INPUT'&&$('vsv'))$('vsv').click()});
 V.addEventListener('change',function(e){
  if(e.target.id!=='vim'||!e.target.files[0])return;
  e.target.files[0].text().then(function(txt){var d;try{d=JSON.parse(txt);if(!d.people)throw 0}catch(x){msg='That file is not a backup from this app.';draw();return}
   var n=0;d.people.forEach(function(p){var mine=person(p.name);p.profiles.forEach(function(q){if(!mine.profiles.some(function(m){return m.id===q.id})){mine.profiles.push(q);n++}})});
   data.people=data.people.filter(function(p){return p.profiles.length});store('Imported '+n+' new profile'+(n===1?'':'s')+'.')})});
 draw()})()}
})();
