import os,re
os.chdir(os.path.join(os.path.dirname(__file__), '..'))
def form(fn):
    s=open(f'_forms/{fn}').read()
    s=re.sub(r'<!--.*?-->\n','',s)
    h=re.search(r'data-height="(\d+)"',s).group(1)
    return s.replace('height:100%',f'height:{h}px')
NAV=[('/','Home'),('/listings','Search Listings'),('/listings#rentals','Rentals'),('/buy','Buy'),('/sell','Sell'),('/blog','Blog'),('/contact','Contact')]
# Runs before the Google tag: moves the email and token out of the address bar so they never reach Analytics.
PRE={'alerts':'<script>window.SS_ALERT_QS=location.search;history.replaceState(null,"",location.pathname);</script>\n',
     'preferences':'<script>window.SS_PREF_QS=location.search;history.replaceState(null,"",location.pathname);</script>\n'}
OG={'listings':'search'}
def page(slug,title,desc,body,active=None,script='',index=True,canon=True,og_tags=True):
    img=f"https://stephenswanton.realtor/assets/social/{OG.get(slug,'default')}.jpg"
    og=(f'<meta property="og:type" content="website">\n<meta property="og:site_name" content="Stephen Swanton, Coldwell Banker St. Croix Realty">\n'
        f'<meta property="og:title" content="{title}">\n<meta property="og:description" content="{desc}">\n'
        + (f'<meta property="og:url" content="https://stephenswanton.realtor/{slug}">\n' if canon else '')
        + f'<meta property="og:image" content="{img}">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta name="twitter:card" content="summary_large_image">') if og_tags else ''
    nav=''.join(f'<li><a href="{h}"{" aria-current=\"page\"" if t==active else ""}>{t}</a></li>' for h,t in NAV)
    return f'''<!doctype html>
<html lang="en">
<head>
{PRE.get(slug,'')}<!-- Google tag (Analytics) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-52KQYMPZRH"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){{dataLayer.push(arguments);}}gtag('js',new Date());gtag('config','G-52KQYMPZRH');</script>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
{f'<link rel="canonical" href="https://stephenswanton.realtor/{slug}">' if canon else ''}
{'' if index else '<meta name="robots" content="noindex">'}
{og}
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" href="/favicon.png" sizes="192x192">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="stylesheet" href="/assets/site.css">
{'<link rel="preload" href="/assets/listings.js" as="script">'+chr(10)+'<link rel="preconnect" href="https://cdn.resize.sparkplatform.com">'+chr(10) if 'listings.js' in script else ''}</head>
<body>
<header class="site"><div class="wrap">
  <div class="logo-zone"><a href="/"><img src="/cb-logo-white.png" width="1198" height="112" alt="Coldwell Banker St. Croix Realty"></a></div>
  <button class="menu-btn" type="button" aria-expanded="false" aria-controls="site-nav"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>Menu</button>
  <nav class="main" id="site-nav" aria-label="Main"><ul>{nav}</ul></nav>
</div></header>
{body}
<footer class="site"><div class="wrap">
  <div class="row"><div>Stephen Swanton, REALTOR&reg; | Coldwell Banker St. Croix Realty | 5030 Anchor Way STE 12, Christiansted, VI 00820 | <a href="tel:+13402774771">(340) 277-4771</a></div>
  <div><a href="/privacy">Privacy Policy</a> &nbsp;|&nbsp; <a href="/terms">Terms</a> &nbsp;|&nbsp; Equal Housing Opportunity</div></div>
  <p>&copy;2026 Coldwell Banker. All Rights Reserved. Coldwell Banker and the Coldwell Banker logos are trademarks of Coldwell Banker Real Estate LLC. The Coldwell Banker&reg; System is comprised of company owned offices which are owned by a subsidiary of Anywhere Advisors LLC and franchised offices which are independently owned and operated. The Coldwell Banker System fully supports the principles of the Fair Housing Act and the Equal Opportunity Act.</p>
</div></footer>
<script src="/assets/menu.js" defer></script>
{script}
</body>
</html>
'''
JS='<script src="/assets/listings.js"></script>'
pages={}
pages['listings']=page('listings','St. Croix Homes, Land and Condos for Sale | Stephen Swanton','Search every St. Croix, USVI home, condo, land and commercial listing on the MLS, updated throughout the day, with Stephen Swanton of Coldwell Banker St. Croix Realty.',f'''
<div class="page-head" role="region" aria-label="Introduction"><div class="wrap"><div class="eyebrow">St. Croix MLS search</div><h1>St.&nbsp;Croix property for sale and rent</h1><p>Every St. Croix listing on the MLS, updated throughout the day. Stephen can show you any property here, whichever brokerage has it listed.</p></div></div>
<main>
<section class="block" id="featured-block" style="padding-bottom:28px"><div class="wrap">
  <h2>Stephen's listings</h2><p class="sub">Properties Stephen currently represents on St.&nbsp;Croix. Scroll sideways to see them all.</p>
  <div class="lrow-wrap"><div class="lrow" id="featured"></div></div>
</div></section>
<section class="block" style="padding-top:0"><div class="wrap">
  <h2 id="search">Search St.&nbsp;Croix</h2><p class="sub">Search by address, estate, condo complex or MLS number, then narrow by area, type and price.</p>
  <div class="tabs" role="tablist"><button role="tab" data-mode="sale" aria-selected="true">For sale</button><button role="tab" data-mode="rent" aria-selected="false">Long-term rentals</button></div>
  <form class="filters" id="filters" role="search" onsubmit="return false">
    <div class="kw"><label for="kw-text">Search</label><div class="kw-box"><span class="kw-chips" id="kw-chips"></span><input type="search" id="kw-text" placeholder="Address, estate, complex or MLS #" autocomplete="off" maxlength="60" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="kw-list"></div><ul class="kw-list" id="kw-list" role="listbox" hidden></ul></div><input type="hidden" name="q"><input type="hidden" name="qk">
    <input type="hidden" name="area"><label>Area<select id="area-add" aria-describedby="multi-hint"><option value="">Add an area</option><option value="east-end">East End</option><option value="north-shore">North Shore</option><option value="mid-island">Mid Island</option><option value="west-end">West End</option><option value="christiansted">Christiansted</option><option value="frederiksted">Frederiksted</option><optgroup label="By quarter"><option value="east-end-a">East End A</option><option value="east-end-b">East End B</option><option value="northside-a">Northside A</option><option value="northside-b">Northside B</option><option value="queen">Queen Quarter</option><option value="king">King Quarter</option><option value="prince">Prince Quarter</option><option value="company">Company Quarter</option><option value="west-end-quarter">West End Quarter</option></optgroup></select></label>
    <input type="hidden" name="type"><label>Property type<select id="type-add" aria-describedby="multi-hint"><option value="">Add a property type</option><option value="A1">Homes</option><option value="B1">Condos</option><option value="C1">Land</option><option value="D1">Commercial</option></select></label>
    <label>Min price<select name="min"></select></label>
    <label>Max price<select name="max"></select></label>
    <label>Bedrooms<select name="beds"><option value="">Any</option><option value="1">1+</option><option value="2">2+</option><option value="3">3+</option><option value="4">4+</option><option value="5">5+</option></select></label>
    <label>Bathrooms<select name="baths"><option value="">Any</option><option value="1">1+</option><option value="2">2+</option><option value="3">3+</option><option value="4">4+</option></select></label>
    <label class="chk"><input type="checkbox" name="waterfront" value="1"> Waterfront only</label>
    <label class="pets" hidden><input type="checkbox" name="pets" value="1"> Pets considered</label>
    <label>Sort<select name="sort"><option value="newest">Newest</option><option value="price-desc">Price, high to low</option><option value="price-asc">Price, low to high</option></select></label>
    <p class="multi-hint" id="multi-hint">Pick as many areas and property types as you like. Each one shows in the search box, where you can remove it.</p>
  </form>
  <div class="count-row"><div class="count" id="count"></div><button class="btn btn-primary save-btn" type="button" id="save-open"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg> Get new listings like this</button></div>
  <div class="lgrid" id="results"></div>
  <div class="more" id="more" hidden><button class="btn btn-outline" type="button">Show more</button></div>
  <div class="disclaimer" id="disclaimer"></div>
</div></section>
</main>
<dialog class="save-dlg" id="save-dlg" aria-labelledby="save-title">
  <form id="save-form" novalidate>
    <button class="x" type="button" data-close aria-label="Close">&times;</button>
    <div class="step-form">
      <div class="eyebrow">Listing alerts</div>
      <h2 id="save-title">Get new listings like this</h2>
      <p class="crit"><span id="save-crit"></span> <button type="button" class="linkish" id="save-edit">Change search</button></p>
      <div class="row2"><label>First name<input name="firstName" autocomplete="given-name" required maxlength="40"></label><label>Last name<input name="lastName" autocomplete="family-name" maxlength="60"></label></div>
      <label>Email<input name="email" type="email" autocomplete="email" required maxlength="200"></label>
      <label><span>Phone <span class="opt">(optional)</span></span><input name="phone" type="tel" autocomplete="tel" maxlength="24"></label>
      <fieldset><legend>How often?</legend>
        <label class="radio"><input type="radio" name="freq" value="asap" checked><span><b>As soon as listed</b>Best when good properties go fast</span></label>
        <label class="radio"><input type="radio" name="freq" value="daily"><span><b>Daily</b>One email at 7 AM when there is something new</span></label>
        <label class="radio"><input type="radio" name="freq" value="weekly"><span><b>Weekly</b>One roundup on Friday mornings</span></label>
      </fieldset>
      <label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
      <label class="check"><input type="checkbox" name="consent" required><span>Email me new St.&nbsp;Croix listings that match this search. I can change or stop these alerts anytime. <a href="/privacy" target="_blank">Privacy Policy</a></span></label>
      <p class="err" id="save-err" role="alert" hidden></p>
      <button class="btn btn-primary" type="submit">Save search</button>
      <p class="fine">Up to 5 saved searches per email address. Your information goes only to Stephen.</p>
    </div>
    <div class="step-done" hidden>
      <div class="eyebrow">Search saved</div>
      <h2>You're all set</h2>
      <p>Check your inbox for a confirmation with the newest listings that match. Stephen will email you <span id="save-when"></span>.</p>
      <button class="btn btn-outline" type="button" data-close>Back to the search</button>
    </div>
  </form>
</dialog>''','Search Listings',JS+'<script>SSListings.featured(document.getElementById("featured"),25);SSListings.search();</script>')
pages['listing']=page('listing','St. Croix Listing | Stephen Swanton','St. Croix, USVI property details from the MLS, presented by Stephen Swanton, Coldwell Banker St. Croix Realty.','<main><section class="block"><div class="wrap" id="listing"><div class="gallery"><div class="main"></div></div></div></section></main>',None,JS+'<script>SSListings.detail();</script>',canon=False)
pages['alerts']=page('alerts','Your Saved Searches | Stephen Swanton','Manage your St. Croix listing alerts from Stephen Swanton.','''
<div class="page-head" role="region" aria-label="Introduction"><div class="wrap"><div class="eyebrow">Listing alerts</div><h1>Your saved searches</h1><p>Change how often you hear about new St.&nbsp;Croix listings, or stop an alert.</p></div></div>
<main><section class="block"><div class="wrap" style="max-width:860px" id="alerts"><div class="empty">Loading your searches&hellip;</div></div></section></main>''',None,JS+'<script>SSListings.manage();</script>',index=False,canon=False)
# Email preferences, opened from the "Choose what you hear from me" link in the email footer (?c={{contact.id}}).
PREF_OPTS=[('market','Market reports for St.&nbsp;Croix and your area','Sales and price trends, including updates for your condo complex or neighborhood.'),
 ('listings','My new listings','Properties I am representing as they come on the market, and any price improvements.'),
 ('owner','Owner updates and your home&rsquo;s value','A yearly value estimate and practical notes for St.&nbsp;Croix property owners.'),
 ('personal','Personal notes and community events','Holiday notes and island events, a few times a year.')]
PREF_HTML=''.join(f'<label class="pref-opt"><input type="checkbox" name="pref" value="{k}"><span><b>{t}</b><small>{d}</small></span></label>' for k,t,d in PREF_OPTS)
PREF_JS=r"""<script>(function(){var box=document.getElementById("prefs"),f=document.getElementById("pref-form"),msg=document.getElementById("pref-msg"),c=new URLSearchParams(window.SS_PREF_QS||"").get("c")||"";
function note(t,err){msg.innerHTML=t?'<div class="notice'+(err?' err':'')+'">'+t+'</div>':"";}
function sync(){var some=f.mode.value==="some";f.querySelectorAll('input[name=pref]').forEach(function(i){i.disabled=!some;});f.querySelector(".pref-list").classList.toggle("off",!some);}
function fail(t){box.innerHTML='<div class="empty">'+t+'</div>';}
if(!c){fail('Please use the &ldquo;Choose what you hear from me&rdquo; link at the bottom of any of my emails, or call or text me at <a href="tel:+13402774771">(340)&nbsp;277-4771</a>.');return;}
fetch("/api/preferences?c="+encodeURIComponent(c)).then(function(r){return r.json();}).then(function(d){
 if(!d.ok){fail(d.error||"Something went wrong.");return;}
 if(d.blocked){fail((d.firstName?d.firstName+", y":"Y")+'ou are currently unsubscribed from my emails, so nothing is being sent. If you would like to hear from me again, call or text me at <a href="tel:+13402774771">(340)&nbsp;277-4771</a>.');return;}
 document.getElementById("pref-who").textContent=(d.firstName?d.firstName+", these":"These")+" settings are for "+d.email+".";
 f.mode.value=d.mode;f.querySelectorAll('input[name=pref]').forEach(function(i){i.checked=d.prefs.indexOf(i.value)>-1;});
 f.hidden=false;box.querySelector(".empty").remove();sync();
}).catch(function(){fail("Something went wrong loading your settings. Please try again.");});
f.addEventListener("change",function(e){if(e.target.name==="mode")sync();note("");});
f.addEventListener("submit",function(e){e.preventDefault();var btn=f.querySelector("button");
 var prefs=[].slice.call(f.querySelectorAll('input[name=pref]:checked')).map(function(i){return i.value;});
 if(f.mode.value==="some"&&!prefs.length){note("Please pick at least one, so I know what is useful to you.",1);return;}
 btn.disabled=true;btn.textContent="Saving…";
 fetch("/api/preferences",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({c:c,mode:f.mode.value,prefs:prefs})}).then(function(r){return r.json();}).then(function(d){
  if(d.ok){note("Thank you. Your choices are saved, and you can change them anytime from the link in my emails.");if(window.gtag)gtag("event","email_preferences_saved",{pref_mode:d.mode});}else note(d.error||"Something went wrong.",1);
 }).catch(function(){note("Something went wrong saving your choices. Please try again.",1);}).then(function(){btn.disabled=false;btn.textContent="Save my choices";});
});})();</script>"""
pages['preferences']=page('preferences','Email Preferences | Stephen Swanton','Choose which emails you receive from Stephen Swanton, Coldwell Banker St. Croix Realty.',f'''
<div class="page-head" role="region" aria-label="Introduction"><div class="wrap"><div class="eyebrow">Email preferences</div><h1>Choose what you hear from me</h1><p>I would rather send you less than lose touch. Pick what is useful to you, and change it anytime from the link at the bottom of my emails.</p></div></div>
<main><section class="block"><div class="wrap" style="max-width:760px" id="prefs">
<div class="empty">Loading your settings&hellip;</div>
<form id="pref-form" class="pref-form" hidden>
<p class="sub" id="pref-who"></p>
<label class="pref-mode"><input type="radio" name="mode" value="all"><span><b>Everything I send</b><small>Market reports, new listings, owner updates and the occasional personal note.</small></span></label>
<label class="pref-mode"><input type="radio" name="mode" value="some"><span><b>Only what I pick</b><small>Choose one or more:</small></span></label>
<div class="pref-list">{PREF_HTML}</div>
<div id="pref-msg"></div>
<button type="submit" class="btn btn-primary">Save my choices</button>
<p class="sub pref-fine">Emails about a purchase, sale or property I am handling for you always come through. Listing alerts from a saved search on this site are managed from the link in those alert emails.</p>
</form>
</div></section></main>''',None,PREF_JS,index=False,canon=False)
# Tells Google Analytics when an embedded HighLevel form is submitted (generate_lead key event).
# On preview sites it also reports which messages the form sends, so the submit signal can be confirmed.
def leadjs(kind):
    return '<script>(function(){var sent=0,dbg=!/stephenswanton\\.realtor$/.test(location.hostname);addEventListener("message",function(e){if(e.origin!=="https://api.leadconnectorhq.com")return;var d=e.data;if(typeof d==="string"){if(d.indexOf("[iFrameSizer]")===0)return;try{d=JSON.parse(d)}catch(x){}}var t=Array.isArray(d)?String(d[0]):(d&&d.type)?String(d.type):String(d).slice(0,40);if(dbg)gtag("event","ghl_form_message",{msg_type:t,lead_type:"%s"});if(!sent&&t!=="fetch-sticky-contacts"&&/sticky|submit|success|thank/i.test(t)){sent=1;gtag("event","generate_lead",{lead_type:"%s"});}});})();</script>' % (kind,kind)
def formpage(slug,title,desc,eyebrow,h1,lead,fn,active):
    return page(slug,title,desc,f'''
<div class="page-head" role="region" aria-label="Introduction"><div class="wrap"><div class="eyebrow">{eyebrow}</div><h1>{h1}</h1><p>{lead}</p></div></div>
<main><section class="block"><div class="wrap" style="max-width:860px">
{form(fn)}
<p class="sub" style="margin-top:18px">Prefer to talk? Call or text Stephen at <a href="tel:+13402774771">(340) 277-4771</a>.</p>
</div></section></main>''',active,leadjs({'buy':'buyer','sell':'seller','contact':'contact'}[slug]))
WF_HEAD=lambda t,h,n: f'''<h2 id="{t}" class="wf-h">{h}</h2>\n<div class="lgrid" data-wf="{n}"><p class="empty">See every waterfront listing in the <a href="/listings?waterfront=1&amp;type={n}#search">property search</a>.</p></div>\n<p class="wf-more"><a class="btn btn-outline" href="/listings?waterfront=1&amp;type={n}#search">See all waterfront {h.split(" ")[1].replace("land","land listings")}</a></p>'''
pages['waterfront']=page('waterfront','St. Croix Waterfront Homes, Condos and Land for Sale, USVI | Stephen Swanton','See waterfront homes, condos and land for sale on St. Croix, USVI, updated from the MLS, with answers on the public shoreline, easements, permits, flood zones and condo assessments.',f'''
<style>.wf-h{{margin:44px 0 18px}}.wf-h:first-of-type{{margin-top:0}}.wf-more{{margin:20px 0 0}}.wf-jump{{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}}.wf-jump a{{color:var(--white);border:1px solid var(--tide);padding:9px 16px;text-decoration:none}}.wf-jump a:hover{{background:var(--white);color:var(--cb-blue)}}.wf-qa{{max-width:760px}}.wf-qa h3{{font-size:1.25rem;font-weight:400;color:var(--cb-blue);margin:26px 0 6px}}.wf-qa p{{margin-bottom:12px}}.wf-qa .btn{{margin:4px 6px 6px 0}}</style>
<div class="page-head" role="region" aria-label="Introduction"><div class="wrap"><h1>St.&nbsp;Croix waterfront property for sale</h1><p>Waterfront homes, condos and land in the U.S. Virgin Islands, from the MLS. Stephen can show you any property here, whichever brokerage has it listed.</p><div class="wf-jump"><a href="#homes">Homes</a><a href="#condos">Condos</a><a href="#land">Land</a><a href="#questions">Common questions</a></div></div></div>
<main><section class="block"><div class="wrap">
{WF_HEAD('homes','Waterfront homes','A1')}
{WF_HEAD('condos','Waterfront condos','B1')}
{WF_HEAD('land','Waterfront land','C1')}
<div class="disclaimer" data-wf-disclaimer><p>Listing data provided by the St. Croix Board of REALTORS&reg; Multiple Listing Service. Information is deemed reliable but is not guaranteed.</p></div>
</div></section>
<section class="block" style="padding-top:0"><div class="wrap wf-qa">
<h2 id="questions">Before you buy waterfront on St.&nbsp;Croix</h2>
<h3>Are the beaches on St.&nbsp;Croix private?</h3><p>No. Under the Open Shorelines Act, the public can use the shoreline from the low tide line inland 50 feet, to the vegetation line, or to a natural barrier, whichever is shortest.</p>
<h3>What about access and easements?</h3><p>The public&rsquo;s right is to the shoreline itself. Reaching it across private land is a separate question, and it comes down to easements. Have your Attorney check the title for one, and ask about any path or drive people already use to reach the water.</p>
<h3>What permits do I need to build on the waterfront?</h3><p>Inland, you generally need a building permit from DPNR. On the waterfront, you also go through Coastal Zone Management (CZM).</p>
<h3>Is waterfront property in a flood zone?</h3><p>Some is and some isn&rsquo;t. A home up on a cliff can be very different from one at beach level. Some waterfront is also in the Coastal Barrier Resources System, where federal flood insurance generally isn&rsquo;t available for new construction.</p>
<h3>What should I check on a waterfront condo?</h3><p>Read the association&rsquo;s budget and ask whether any special assessments are planned before you make an offer.</p>
<p style="margin-top:26px">There is more in my guide, <a href="/blog/what-to-know-buying-waterfront-st-croix">What should I know before buying waterfront property on St.&nbsp;Croix?</a></p>
<p>I have been part of 42 waterfront closings on St.&nbsp;Croix since I was licensed in 2018, individually and as part of a team, more than $31&nbsp;million in sales.</p>
<p><a class="btn btn-primary" href="/listings?waterfront=1#search">Search all waterfront listings</a> <a class="btn btn-outline" href="tel:+13402774771">Call or text (340) 277-4771</a></p>
<p style="font-size:.85rem;color:var(--smoky)">General information, not legal advice. Statute: 12&nbsp;V.I.C. &sect;&sect;&nbsp;401 to 403. Equal Housing Opportunity.</p>
</div></section></main>''','Search Listings')
pages['buy']=formpage('buy','Buy a Home or Land on St. Croix | Stephen Swanton','Tell Stephen Swanton what you are looking for on St. Croix, USVI: homes, condos, land, waterfront and commercial property.','Buying on St. Croix','Tell me what you are looking for','Share what matters to you, from property type and areas of the island to price range and timing, and Stephen will follow up personally within one business day.','buyer-inquiry.html','Buy')
pages['sell']=formpage('sell','Sell Your St. Croix Property | Stephen Swanton','Thinking of selling a home, condo, land or commercial property on St. Croix, USVI? Request a consultation with Stephen Swanton, Coldwell Banker St. Croix Realty.','Selling on St. Croix','Thinking about selling?','Tell Stephen about your property and your timing. He will prepare a pricing review based on current St.&nbsp;Croix market data and follow up personally within one business day.','seller-inquiry.html','Sell')
pages['contact']=formpage('contact','Contact Stephen Swanton | St. Croix Real Estate','Contact Stephen Swanton, REALTOR, Coldwell Banker St. Croix Realty, 5030 Anchor Way STE 12, Christiansted, VI. Call or text (340) 277-4771.','Contact','Let\'s talk','Questions about St.&nbsp;Croix real estate, a listing, or property management? Send a note and Stephen will reply within one business day.','contact.html','Contact')
for k,v in list(pages.items()):
    v=re.sub(r'<option>(\d+)</option>',lambda m:f'<option value="{m.group(1)}">${int(m.group(1)):,}</option>',v)
    pages[k]=v
for k,v in pages.items():
    v=re.sub(r'\n\n+','\n',v)
    open(f'{k}.html','w').write(v)
print(list(pages))
