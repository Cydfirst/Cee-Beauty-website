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
const serviceOptions = {
  "Lash Extension Services": ["Lash Extension (Classic)", "Lash Extension (Hybrid)", "Lash Extension (Volume)", "Lash Extension (Mega Volume)", "Lash refill", "Lash removal", "Cluster lashes (Hybrid)", "Cluster lashes (Standard Volume)", "Cluster lashes (Heavy Volume)"],
  "Brow Services": ["Brow tint", "Nanoshading / Microshading", "Nano-blading / Nanostrokes", "Microblading", "Microblading removal"],
  "Waxing Services": ["Bikini line", "Chin waxing", "Eyebrow waxing", "Brazilian Wax", "Underarm wax", "Lower belly wax", "Tummy wax", "Lower back wax", "Bum wax", "Hollywood wax", "Full arm wax", "Half arm wax", "Full leg wax", "Half leg wax", "Full body wax (with Brazilian)", "Full body wax (without Brazilian)", "Facial wax", "Nose wax"],
  "Massage Services": ["Swedish massage", "Deep tissue massage", "Sports massage", "Pre-natal massage", "Feet massage", "Full body massage", "Relaxation massage", "VIP Massage"],
  "Manicure, Pedicure & Nail Extensions": ["Basic Pedicure", "Basic Manicure", "Acrylic nails", "Gel extensions", "Polygel nails", "BIAB / Builder gel", "Gel-X extensions", "Press-on nail application", "Regular nail polish", "Gel polish", "French tips", "Ombré nails", "Chrome nails", "Custom nail art", "Rhinestones and embellishments", "Acrylic refill", "Gel refill", "Nail repair", "Acrylic removal", "Gel polish removal", "Nail reshaping"],
  "Skin & Removal Services": ["Skin tag removal", "Mole removal", "Spots removal"],
  "Makeup Services": ["Bridal makeup", "Home service makeup", "Makeup (studio walk-in)"]
};
let ceeServiceContent={};
const bookingDate = document.getElementById("bookingDate");
const bookingServiceOptions = document.getElementById("bookingServiceOptions");
const bookingType = document.getElementById("bookingType");
const homeAddressWrap = document.getElementById("homeAddressWrap");
const bookingAddress = document.getElementById("bookingAddress");
if (bookingServiceOptions) {
  const escService=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  bookingServiceOptions.innerHTML = Object.keys(serviceOptions).map(category=>{const rows=ceeServiceRows.filter(r=>r.category===category);const groups=[...new Set(rows.map(r=>r.group||'Other treatments'))];return `<section class="booking-service-group" data-category="${escService(category)}"><h4>${escService(category)}</h4>${groups.map(g=>`<div class="cee-service-subgroup">${groups.length>1?`<h5>${escService(g)}</h5>`:''}${rows.filter(r=>(r.group||'Other treatments')===g).map(r=>`<label class="booking-service-option"><input type="checkbox" name="services" value="${escService(r.name)}" data-rate-key="${r.key}"><span>${escService(r.name)}</span><strong data-service-rate="${r.key}">${r.price===null?'Enquire on WhatsApp':'₦'+r.price.toLocaleString('en-NG')}</strong></label>`).join('')}</div>`).join('')}</section>`}).join('');
  fetch('/api/experience',{cache:'no-store'}).then(r=>r.ok?r.json():{}).then(c=>{ceeServiceContent=c.content||{};for(const row of ceeServiceRows){const el=bookingServiceOptions.querySelector(`[data-service-rate="${row.key}"]`),rate=ceeServiceRate(row,ceeServiceContent);if(el)el.textContent=rate===null?'Enquire on WhatsApp':'₦'+rate.toLocaleString('en-NG');}document.dispatchEvent(new Event('cee-service-prices-ready'));}).catch(()=>{});
  const requestedService = new URLSearchParams(location.search).get("service");
  if (requestedService) {
    const boxes = [...bookingServiceOptions.querySelectorAll('input[name="services"]')];
    const match = boxes.find(box => box.value.toLowerCase() === requestedService.toLowerCase()) || boxes.find(box => box.value.toLowerCase().includes(requestedService.toLowerCase()));
    if (match) match.checked = true;
  }
}
function updateAppointmentType() {
  const selected = [...document.querySelectorAll('input[name="services"]:checked')].map(x => x.value);
  const massageSelected = selected.some(x => /massage/i.test(x));
  if (bookingType) {
    if (massageSelected) { bookingType.value = "Home service"; bookingType.disabled = true; }
    else { bookingType.disabled = false; }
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
  if (!selected.length) { alert("Please select at least one service."); return; }
  const massageSelected = selected.some(x => /massage/i.test(x));
  const appointmentType = massageSelected ? "Home service" : String(data.get("appointmentType") || "");
  if (!appointmentType) { alert("Please choose walk-in/studio or home service."); return; }
  const address = String(data.get("address") || "").trim();
  if (appointmentType === "Home service" && !address) { alert("Please enter your home service address."); return; }
  // Save the request before offering the WhatsApp handoff.
  const submitButton = bookingForm.querySelector('button[type="submit"]');
  if (submitButton) { submitButton.disabled = true; submitButton.textContent = "Saving appointment…"; }
  const appointmentPayload = {name:String(data.get("name")),phone:String(data.get("phone")),date,time:String(data.get("time")).replace(/\s*(am|pm)/i, "").replace(/^0?(\d{1,2}):(\d{2})$/, (_,h,m)=>{let hour=Number(h);const ap=String(data.get("time")).toLowerCase().includes("pm");if(hour===12)hour=ap?12:0;else if(ap)hour+=12;return String(hour).padStart(2,"0")+":"+m;}),services:selected,appointment_type:appointmentType,address,notes:String(data.get("notes")||"")};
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
    data.get("notes") ? "Additional notes: " + data.get("notes") : ""
  ].filter(Boolean).join("\n");
  window.ceeTrack?.("generate_lead",{lead_source:"appointment_request"});
  const whatsappUrl = "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(message);
  const result=document.createElement('div');result.className='cee-premium-card';result.setAttribute('role','status');const title=document.createElement('h3');title.textContent='Appointment request received';const detail=document.createElement('p');detail.textContent='Reference: '+saved.reference+'. Your request is pending confirmation. Continue on WhatsApp to discuss availability and your deposit.';const link=document.createElement('a');link.className='button button-pink';link.href=whatsappUrl;link.textContent='Continue on WhatsApp';result.append(title,detail,link);bookingForm.replaceWith(result);result.scrollIntoView({block:'center'});
});

// Apply owner-managed homepage content when settings have been saved in The Cee Shop.
if (document.getElementById("homeHeroTitle")) fetch("/api/settings", {cache:"no-store"}).then(r=>r.ok?r.json():{}).then(settings=>{ if(settings.home_title) document.getElementById("homeHeroTitle").textContent=settings.home_title; if(settings.home_subtitle) document.getElementById("homeHeroSubtitle").textContent=settings.home_subtitle; if(settings.home_image) document.getElementById("homeHeroImage").src=settings.home_image; }).catch(()=>{});

document.querySelectorAll(".nav-shop-expand").forEach(button=>button.addEventListener("click",event=>{event.stopPropagation();const submenu=button.parentElement.querySelector(".nav-shop-submenu");const expanded=button.getAttribute("aria-expanded")!=="true";button.setAttribute("aria-expanded",String(expanded));submenu.hidden=!expanded;}));
