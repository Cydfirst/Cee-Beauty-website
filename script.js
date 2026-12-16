const WHATSAPP_NUMBER = "2349167632465";
function openWhatsApp(message) {
  const url = "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(message);
  window.location.assign(url);
}
document.querySelectorAll("[data-whatsapp]").forEach((link) => link.addEventListener("click", (event) => {
  event.preventDefault();
  openWhatsApp("Hello Cee Beauty Aesthetics! I'd like to ask about your services and appointment availability.");
}));
document.querySelectorAll("[data-service]").forEach((link) => link.addEventListener("click", (event) => {
  event.preventDefault();
  const service = link.dataset.service || "";
  window.location.assign("services.html?service=" + encodeURIComponent(service) + "#booking");
}));
const menuToggle = document.getElementById("menuToggle");
const navMenu = document.getElementById("navMenu");
menuToggle.addEventListener("click", () => {
  const isOpen = navMenu.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(isOpen));
  menuToggle.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
  menuToggle.textContent = isOpen ? "CLOSE ×" : "MENU ☰";
});
navMenu.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => {
  navMenu.classList.remove("open");
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.textContent = "MENU ☰";
}));
document.querySelectorAll(".service-accordion").forEach((item) => item.addEventListener("toggle", () => {
  const action = item.querySelector(".accordion-action");
  if (action) action.innerHTML = item.open ? 'Hide services <b>−</b>' : 'View services <b>＋</b>';
}));
const yearElement = document.getElementById("year"); if (yearElement) yearElement.textContent = new Date().getFullYear();
try { const count = JSON.parse(localStorage.getItem("ceeBeautyCart") || "[]").reduce((n,x)=>n+(Number(x.qty)||1),0); document.querySelectorAll(".header-bag-count").forEach(el=>el.textContent=count); } catch {}


// Free appointment-request flow: the client sends their preferred details to Cee Beauty on WhatsApp.
const serviceOptions = Object.create(null);
let ceeCatalogReady=false;
let ceeServiceContent={};
const bookingDate = document.getElementById("bookingDate");
const bookingServiceOptions = document.getElementById("bookingServiceOptions");
const bookingType = document.getElementById("bookingType");
const homeAddressWrap = document.getElementById("homeAddressWrap");
const bookingAddress = document.getElementById("bookingAddress");
if (bookingServiceOptions) {
 const escService=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const next=document.getElementById('ceeBookNext');next.disabled=true;
 bookingServiceOptions.innerHTML='<p role="status">Loading current services…</p>';
 fetch('/api/services',{cache:'no-store'}).then(async r=>{if(!r.ok)throw Error();return r.json()}).then(c=>{
  ceeServiceRows.splice(0,ceeServiceRows.length,...c.treatments);ceeServiceContent={};
  for(const k of Object.keys(serviceOptions))delete serviceOptions[k];
  for(const cat of c.categories)serviceOptions[cat.name]=c.treatments.filter(r=>r.categoryId===cat.id);
  const grid=document.getElementById('serviceCategoryGrid');
  if(grid)grid.innerHTML=c.categories.map(cat=>`<article class="service-category-card">${cat.image?`<img alt="${escService(cat.name)}" class="cee-service-photo" src="${escService(cat.image)}" loading="lazy">`:''}<h3>${escService(cat.name)}</h3><p>${escService(cat.intro)}</p><a class="text-link" href="/services/${encodeURIComponent(cat.id)}">Treatment guide &amp; prices →</a><button class="text-link category-select" data-category="${escService(cat.name)}" type="button">Explore &amp; book →</button></article>`).join('');
  bookingServiceOptions.innerHTML=Object.keys(serviceOptions).map(cat=>{const rows=serviceOptions[cat],groups=[...new Set(rows.map(r=>r.group||'Other treatments'))];return `<section class="booking-service-group" data-category="${escService(cat)}"><h4>${escService(cat)}</h4>${groups.map(g=>`<div class="cee-service-subgroup">${groups.length>1?`<h5>${escService(g)}</h5>`:''}${rows.filter(r=>(r.group||'Other treatments')===g).map(r=>`<label class="booking-service-option"><input type="checkbox" name="services" value="${escService(r.name)}" data-rate-key="${escService(r.key)}"><span>${escService(r.name)}${r.description?`<small class="cee-treatment-note">${escService(r.description)}</small>`:''}</span><strong>${r.price===null?'Enquire on WhatsApp':'₦'+r.price.toLocaleString('en-NG')}</strong></label>`).join('')}</div>`).join('')}</section>`}).join('');
  const query=new URLSearchParams(location.search),requested=query.get('service');
  if(requested){const boxes=[...bookingServiceOptions.querySelectorAll('input[name="services"]')];const match=boxes.find(b=>b.value.toLowerCase()===requested.toLowerCase())||boxes.find(b=>b.value.toLowerCase().includes(requested.toLowerCase()));if(match)match.checked=true;}
  ceeCatalogReady=true;next.disabled=false; updateAppointmentType();
  document.dispatchEvent(new CustomEvent('cee-service-catalog-ready',{detail:{category:c.categories.find(x=>x.id===query.get('category'))?.name||'All'}}));
 }).catch(()=>{bookingServiceOptions.innerHTML='<p role="alert">The current service menu could not load. Refresh the page or contact us on WhatsApp.</p>';});
 bookingServiceOptions.addEventListener('change',updateAppointmentType);
}
function selectedModes(names){const rows=ceeServiceRows.filter(r=>names.includes(r.name));return {home:rows.some(r=>r.mode==='home'||/massage/i.test(r.name)),studio:rows.some(r=>r.mode==='studio')};}
function updateAppointmentType() {
  const selected = [...document.querySelectorAll('input[name="services"]:checked')].map(x => x.value);
  const modes=selectedModes(selected); const massageSelected=modes.home;
  if (bookingType) {
    if (massageSelected) { bookingType.value = "Home service"; bookingType.disabled = true; }
    else if(modes.studio){ bookingType.value="Walk-in / Studio";bookingType.disabled=true; } else { bookingType.disabled = false; }
  }
  if (homeAddressWrap) homeAddressWrap.hidden = !(massageSelected || bookingType?.value === "Home service");
  if (bookingAddress) bookingAddress.required = !homeAddressWrap.hidden;
}
document.querySelectorAll('input[name="services"]').forEach(input => input.addEventListener("change", updateAppointmentType));
if (bookingType) bookingType.addEventListener("change", updateAppointmentType);
if (bookingServiceOptions) updateAppointmentType();
if (bookingDate) {
  const today = new Date();
  const localToday = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  bookingDate.min = localToday;
  bookingDate.addEventListener("change", () => {
    if (bookingDate.value && new Date(bookingDate.value + "T12:00:00").getDay() === 0) {
      alert("The studio is closed on Sundays. Please choose Monday to Saturday.");
      bookingDate.value = "";
    }
  });
}
const bookingForm = document.getElementById("bookingForm");
if (bookingForm) bookingForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = new FormData(bookingForm);
  const date = String(data.get("date"));
  if (new Date(date + "T12:00:00").getDay() === 0) { alert("The studio is closed on Sundays. Please choose Monday to Saturday."); return; }
  const selected = data.getAll("services");
  if (!ceeCatalogReady) { alert("Services are still loading. Please refresh if needed."); return; }
  if (!selected.length) { alert("Please select at least one service."); return; }
  const modes=selectedModes(selected); const massageSelected=modes.home;
  if(modes.home&&modes.studio){alert("Please request home-only and studio-only treatments separately.");return;}
  const appointmentType = modes.home ? "Home service" : modes.studio ? "Walk-in / Studio" : String(data.get("appointmentType") || "");
  if (!appointmentType) { alert("Please choose walk-in/studio or home service."); return; }
  const address = String(data.get("address") || "").trim();
  if (appointmentType === "Home service" && !address) { alert("Please enter your home service address."); return; }
  // Save the request before offering the WhatsApp handoff.
  const submitButton = bookingForm.querySelector('button[type="submit"]');
  if (submitButton) { submitButton.disabled = true; submitButton.textContent = "Saving appointment…"; }
  const appointmentPayload = {name:String(data.get("name")),phone:String(data.get("phone")),date,time:String(data.get("time")).replace(/\s*(am|pm)/i, "").replace(/^0?(\d{1,2}):(\d{2})$/, (_,h,m)=>{let hour=Number(h);const ap=String(data.get("time")).toLowerCase().includes("pm");if(hour===12)hour=ap?12:0;else if(ap)hour+=12;return String(hour).padStart(2,"0")+":"+m;}),services:selected,appointment_type:appointmentType,address,source:String(data.get("source")||""),notes:String(data.get("notes")||"")};
  let saved;
  try {
    const response=await fetch("/api/appointments",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(appointmentPayload)});
    saved=await response.json();if(!response.ok||!saved.ok)throw Error(saved.error||"Could not save your request.");
  }catch(err){alert(err.message||"Could not save your request. Please try again or contact us.");window.dispatchEvent(new Event('cee-availability-refresh'));if(submitButton){submitButton.disabled=false;submitButton.textContent="Request appointment via WhatsApp";}return;}

  const message = [
    "Hello Cee Beauty Aesthetics! I'd like to request an appointment.",
    "Appointment reference: " + saved.reference,
    "Name: " + data.get("name"), "Phone: " + data.get("phone"),
    "Selected services: " + selected.join(", "),
    "Appointment type: " + appointmentType,
    appointmentType === "Home service" ? "Home service address: " + address : "",
    "Preferred date: " + date, "Preferred start time: " + data.get("time"),
    ...selected.map(n=>{const r=ceeServiceRows.find(x=>x.name===n),p=r?ceeServiceRate(r,ceeServiceContent):null;return n+": "+(p===null?"Confirm rate":"₦"+p.toLocaleString("en-NG"));}),
    data.get("source") ? "How I heard about Cee Beauty: " + data.get("source") : "",
    data.get("notes") ? "Additional notes: " + data.get("notes") : ""
  ].filter(Boolean).join("\n");
  window.ceeTrack?.("generate_lead",{lead_source:"appointment_request"});
  const whatsappUrl = "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(message);
  const result=document.createElement('div');result.className='cee-premium-card';result.setAttribute('role','status');const title=document.createElement('h3');title.textContent='Appointment request received';const detail=document.createElement('p');detail.textContent='Reference: '+saved.reference+'. Your request is pending confirmation. Continue on WhatsApp to discuss availability and your deposit.';const link=document.createElement('a');link.className='button button-pink';link.href=whatsappUrl;link.textContent='Continue on WhatsApp';result.append(title,detail,link);bookingForm.replaceWith(result);result.scrollIntoView({block:'center'});
});

// Apply owner-managed homepage content when settings have been saved in The Cee Shop.
if (document.getElementById("homeHeroTitle")) fetch("/api/settings", {cache:"no-store"}).then(r=>r.ok?r.json():{}).then(settings=>{ if(settings.home_title) document.getElementById("homeHeroTitle").textContent=settings.home_title; if(settings.home_subtitle) document.getElementById("homeHeroSubtitle").textContent=settings.home_subtitle; if(settings.home_image) document.getElementById("homeHeroImage").src=settings.home_image; }).catch(()=>{});

document.querySelectorAll(".nav-shop-expand").forEach(button=>button.addEventListener("click",event=>{event.stopPropagation();const submenu=button.parentElement.querySelector(".nav-shop-submenu");const expanded=button.getAttribute("aria-expanded")!=="true";button.setAttribute("aria-expanded",String(expanded));submenu.hidden=!expanded;}));
