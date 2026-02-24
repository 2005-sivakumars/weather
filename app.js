const $ = (sel, parent = document) => parent.querySelector(sel);
const $$ = (sel, parent = document) => [...parent.querySelectorAll(sel)];

const state = {
  unit: localStorage.getItem("unit") || "c", // 'c' or 'f'
  place: localStorage.getItem("place") || "San Francisco",
  lastResult: null
};

const el = {
  input: $("#search-input"),
  searchBtn: $("#search-btn"),
  geoBtn: $("#geo-btn"),
  unitC: $("#unit-c"),
  unitF: $("#unit-f"),
  currentIcon: $("#current-icon"),
  currentTemp: $("#current-temp"),
  currentUnit: $("#current-unit"),
  currentDesc: $("#current-desc"),
  locationName: $("#location-name"),
  localTime: $("#local-time"),
  feelsLike: $("#feels-like"),
  humidity: $("#humidity"),
  wind: $("#wind"),
  forecast: $("#forecast"),
  currentCard: $("#current-card"),
  sunrise: $("#sunrise"),
  sunset: $("#sunset"),
  precip: $("#precip"),
  uv: $("#uv"),
  hourlyCanvas: $("#hourly-canvas"),
  suggest: $("#suggest"),
};

const wmo = {
  0: { t: "Clear", i: "☀️" },
  1: { t: "Mainly clear", i: "🌤️" },
  2: { t: "Partly cloudy", i: "⛅" },
  3: { t: "Overcast", i: "☁️" },
  45: { t: "Fog", i: "🌫️" },
  48: { t: "Depositing rime fog", i: "🌫️" },
  51: { t: "Light drizzle", i: "🌦️" },
  53: { t: "Drizzle", i: "🌦️" },
  55: { t: "Dense drizzle", i: "🌦️" },
  56: { t: "Freezing drizzle", i: "🌧️" },
  57: { t: "Heavy freezing drizzle", i: "🌧️" },
  61: { t: "Light rain", i: "🌧️" },
  63: { t: "Rain", i: "🌧️" },
  65: { t: "Heavy rain", i: "🌧️" },
  66: { t: "Freezing rain", i: "🌧️" },
  67: { t: "Heavy freezing rain", i: "🌧️" },
  71: { t: "Light snow", i: "❄️" },
  73: { t: "Snow", i: "❄️" },
  75: { t: "Heavy snow", i: "❄️" },
  77: { t: "Snow grains", i: "🌨️" },
  80: { t: "Rain showers", i: "🌦️" },
  81: { t: "Heavy rain showers", i: "🌧️" },
  82: { t: "Violent rain showers", i: "⛈️" },
  85: { t: "Snow showers", i: "🌨️" },
  86: { t: "Heavy snow showers", i: "🌨️" },
  95: { t: "Thunderstorm", i: "⛈️" },
  96: { t: "Thunderstorm with hail", i: "⛈️" },
  99: { t: "Thunderstorm with hail", i: "⛈️" },
};

function setUnit(u){
  state.unit = u;
  localStorage.setItem("unit", u);
  el.unitC.classList.toggle("active", u === "c");
  el.unitF.classList.toggle("active", u === "f");
  el.currentUnit.textContent = u === "c" ? "°C" : "°F";
  if(state.lastResult){
    render(state.lastResult);
  }
}

async function geocode(name){
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.searchParams.set("name", name);
  url.searchParams.set("count", "1");
  url.searchParams.set("language", "en");
  url.searchParams.set("format", "json");
  const res = await fetch(url);
  if(!res.ok) throw new Error("Geocoding failed");
  const data = await res.json();
  if(!data.results || !data.results.length) throw new Error("City not found");
  const r = data.results[0];
  return {
    name: `${r.name}${r.admin1 ? ", "+r.admin1 : ""}${r.country ? ", "+r.country : ""}`,
    lat: r.latitude,
    lon: r.longitude,
    timezone: r.timezone
  };
}

async function weather(lat, lon, timezone){
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", lat);
  url.searchParams.set("longitude", lon);
  url.searchParams.set("current", [
    "temperature_2m",
    "apparent_temperature",
    "relative_humidity_2m",
    "is_day",
    "weather_code",
    "wind_speed_10m",
    "wind_direction_10m"
  ].join(","));
  url.searchParams.set("daily", [
    "weather_code",
    "temperature_2m_max",
    "temperature_2m_min",
    "sunrise",
    "sunset",
    "precipitation_probability_max",
    "uv_index_max"
  ].join(","));
  url.searchParams.set("hourly", [
    "temperature_2m"
  ].join(","));
  url.searchParams.set("timezone", timezone || "auto");
  url.searchParams.set("temperature_unit", state.unit === "c" ? "celsius" : "fahrenheit");
  url.searchParams.set("wind_speed_unit", state.unit === "c" ? "kmh" : "mph");
  const res = await fetch(url);
  if(!res.ok) throw new Error("Weather request failed");
  return await res.json();
}

function toLocalTimeStr(iso, tz){
  try{
    const dt = new Date(iso);
    return dt.toLocaleString(undefined, { hour:'2-digit', minute:'2-digit', weekday:'short', timeZone: tz });
  }catch{ return "—" }
}

function dayName(iso, tz){
  try{ return new Date(iso).toLocaleDateString(undefined, { weekday:'short', timeZone: tz }); }
  catch{ return "—" }
}

function render(data){
  state.lastResult = data;
  const cur = data.current;
  const daily = data.daily;
  const tz = data.timezone;
  const code = cur.weather_code;
  const meta = wmo[code] || { t:"—", i:"❔" };

  el.currentIcon.textContent = meta.i;
  el.currentTemp.textContent = Math.round(cur.temperature_2m);
  el.currentDesc.textContent = meta.t;
  el.localTime.textContent = toLocalTimeStr(data.current.time, tz);
  el.feelsLike.textContent = Math.round(cur.apparent_temperature) + (state.unit === "c" ? "°C" : "°F");
  el.humidity.textContent = cur.relative_humidity_2m + "%";
  el.wind.textContent = Math.round(cur.wind_speed_10m) + (state.unit === "c" ? " km/h" : " mph");
  themeFor(code, cur.is_day);
  el.currentIcon.classList.remove("bounce");
  requestAnimationFrame(()=> el.currentIcon.classList.add("bounce"));

  if(daily.sunrise && daily.sunrise[0]){
    el.sunrise.textContent = toLocalTimeStr(daily.sunrise[0], tz).split(", ").pop();
  }
  if(daily.sunset && daily.sunset[0]){
    el.sunset.textContent = toLocalTimeStr(daily.sunset[0], tz).split(", ").pop();
  }
  if(daily.precipitation_probability_max && daily.precipitation_probability_max[0] != null){
    el.precip.textContent = daily.precipitation_probability_max[0] + "%";
  }
  if(daily.uv_index_max && daily.uv_index_max[0] != null){
    el.uv.textContent = daily.uv_index_max[0];
  }
  drawHourly(data);

  // Forecast
  el.forecast.innerHTML = "";
  for(let i=0;i<Math.min(5, daily.time.length); i++){
    const t = $("#forecast-item").content.firstElementChild.cloneNode(true);
    const dCode = daily.weather_code[i];
    const dMeta = wmo[dCode] || { t:"—", i:"❔" };
    $(".day-name", t).textContent = dayName(daily.time[i], tz);
    $(".day-icon", t).textContent = dMeta.i;
    $(".day-desc", t).textContent = dMeta.t;
    $(".tmax", t).textContent = Math.round(daily.temperature_2m_max[i]) + (state.unit === "c" ? "°" : "°");
    $(".tmin", t).textContent = Math.round(daily.temperature_2m_min[i]) + (state.unit === "c" ? "°" : "°");
    el.forecast.appendChild(t);
  }
}

function setLoading(on){
  el.currentCard.classList.toggle("shimmer", on);
  if(on){
    el.currentDesc.textContent = "Loading…";
  }
}

async function searchAndRender(name){
  try{
    setLoading(true);
    const g = await geocode(name);
    const w = await weather(g.lat, g.lon, g.timezone);
    el.locationName.textContent = g.name;
    render(w);
    state.place = g.name;
    localStorage.setItem("place", state.place);
  }catch(err){
    showError(err.message || "Something went wrong");
  }finally{
    setLoading(false);
  }
}

function showError(msg){
  el.currentDesc.textContent = msg;
}

async function useGeolocation(){
  if(!navigator.geolocation){
    showError("Geolocation not supported");
    return;
  }
  setLoading(true);
  navigator.geolocation.getCurrentPosition(async pos=>{
    try{
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      const w = await weather(lat, lon);
      el.locationName.textContent = "My location";
      render(w);
    }catch(e){
      showError("Failed to fetch weather");
    }finally{
      setLoading(false);
    }
  }, err=>{
    setLoading(false);
    showError("Location access denied");
  }, { enableHighAccuracy:false, timeout:8000 });
}

function themeFor(code, isDay){
  const root = document.documentElement;
  const palettes = {
    clear: ["#22d3ee","#f59e0b"],
    clouds: ["#60a5fa","#a78bfa"],
    rain: ["#38bdf8","#0ea5e9"],
    storm: ["#8b5cf6","#0ea5e9"],
    snow: ["#bae6fd","#a5b4fc"],
    night: ["#0ea5e9","#1f2937"]
  };
  let k = "clear";
  if([2,3,45,48].includes(code)) k = "clouds";
  if([51,53,55,61,63,65,66,67,80,81,82].includes(code)) k = "rain";
  if([95,96,99].includes(code)) k = "storm";
  if([71,73,75,77,85,86].includes(code)) k = "snow";
  if(!isDay) k = "night";
  const [g1,g2] = palettes[k];
  root.style.setProperty("--g1", g1);
  root.style.setProperty("--g2", g2);
}

function drawHourly(data){
  const c = el.hourlyCanvas;
  if(!c) return;
  const ctx = c.getContext("2d");
  const times = data.hourly.time;
  const temps = data.hourly.temperature_2m;
  const now = new Date(data.current.time);
  let startIdx = times.findIndex(t => new Date(t) >= now);
  if(startIdx < 0) startIdx = 0;
  const sliceT = temps.slice(startIdx, startIdx+12);
  const w = c.width, h = c.height, pad = 28;
  ctx.clearRect(0,0,w,h);
  if(!sliceT.length) return;
  const min = Math.min(...sliceT);
  const max = Math.max(...sliceT);
  const xStep = (w - pad*2) / (sliceT.length - 1 || 1);
  const y = v => h - pad - ((v - min)/(max - min || 1))*(h - pad*2);
  ctx.strokeStyle = "rgba(255,255,255,.8)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  sliceT.forEach((v,i)=>{
    const x = pad + i*xStep;
    const yy = y(v);
    if(i===0) ctx.moveTo(x,yy); else ctx.lineTo(x,yy);
  });
  ctx.stroke();
  const grd = ctx.createLinearGradient(0, pad, 0, h - pad);
  grd.addColorStop(0, "rgba(255,255,255,.35)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grd;
  ctx.lineTo(w - pad, h - pad);
  ctx.lineTo(pad, h - pad);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.9)";
  ctx.font = "12px Inter, system-ui, sans-serif";
  sliceT.forEach((v,i)=>{
    const x = pad + i*xStep;
    const yy = y(v);
    ctx.beginPath();
    ctx.arc(x, yy, 3, 0, Math.PI*2);
    ctx.fill();
  });
}

function debounce(fn, ms){
  let t;
  return (...args)=>{
    clearTimeout(t);
    t = setTimeout(()=>fn(...args), ms);
  };
}

async function suggest(q){
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.searchParams.set("name", q);
  url.searchParams.set("count", "5");
  url.searchParams.set("language", "en");
  url.searchParams.set("format", "json");
  const res = await fetch(url);
  if(!res.ok) return [];
  const data = await res.json();
  return (data.results || []).map(r=>({
    name: `${r.name}${r.admin1 ? ", "+r.admin1 : ""}${r.country ? ", "+r.country : ""}`,
    lat: r.latitude, lon: r.longitude, timezone: r.timezone
  }));
}

function renderSuggest(items){
  const box = el.suggest;
  box.innerHTML = "";
  if(!items.length){ box.classList.remove("open"); return; }
  items.forEach((it, idx)=>{
    const div = document.createElement("div");
    div.className = "suggest-item" + (idx===0 ? " active":"");
    div.setAttribute("role","option");
    div.textContent = it.name;
    div.addEventListener("click", ()=>{
      el.input.value = it.name;
      box.classList.remove("open");
      searchAndRender(it.name);
    });
    box.appendChild(div);
  });
  box.classList.add("open");
}

function wireEvents(){
  el.searchBtn.addEventListener("click", ()=>{
    const name = el.input.value.trim();
    if(name) searchAndRender(name);
  });
  el.input.addEventListener("keydown", (e)=>{
    if(e.key === "Enter"){
      const name = el.input.value.trim();
      if(name) searchAndRender(name);
      el.suggest.classList.remove("open");
    } else if(e.key === "ArrowDown" || e.key === "ArrowUp"){
      const items = $$(".suggest-item", el.suggest);
      if(!items.length) return;
      let idx = items.findIndex(n => n.classList.contains("active"));
      if(e.key === "ArrowDown") idx = Math.min(idx+1, items.length-1);
      if(e.key === "ArrowUp") idx = Math.max(idx-1, 0);
      items.forEach(n=>n.classList.remove("active"));
      items[idx].classList.add("active");
      e.preventDefault();
    } else if(e.key === "Tab"){
      el.suggest.classList.remove("open");
    }
  });
  el.input.addEventListener("input", debounce(async ()=>{
    const q = el.input.value.trim();
    if(q.length < 2){ el.suggest.classList.remove("open"); return; }
    const items = await suggest(q);
    renderSuggest(items);
  }, 300));
  el.geoBtn.addEventListener("click", useGeolocation);
  el.unitC.addEventListener("click", ()=> setUnit("c"));
  el.unitF.addEventListener("click", ()=> setUnit("f"));
}

function init(){
  wireEvents();
  setUnit(state.unit);
  if(state.place){
    el.input.value = state.place;
    searchAndRender(state.place);
  }else{
    searchAndRender("San Francisco");
  }
}

init();
