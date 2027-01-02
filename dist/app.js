const moveInSelections = new Map();
const state = {
  datasets: {},
  activeRegion: "세종",
  activeTab: "summary",
  tabScrollPositions: new Map(),
  rows: [],
  filtered: [],
  realTransactions: [],
  unitAreas: [],
  floorplans: {},
  sejongKbPrices: null,
  brokerMap: {},
  basket: [],
  contacts: [],
  selectedCustomerKey: "",
  sort: "priceAsc",
  floors: new Set(["저층", "중층", "고층"]),
  selectedComplexes: new Set(),
  selectedTypes: new Set(),
  workReadError: false,
  listingLimit: 24,
  signage: {
    screen: "overview",
    selectedComplexes: new Set(),
  },
};

const labels = {
  all: "전체",
};

const activeRegions = ["세종", "세종외", "6생활권외2"];

const regionLabels = {
  세종: {
    selector: "세종 6생활권",
    eyebrow: "세종 6생활권(산울동·해밀동) 호가 데이터",
    signage: "세종 6생활권 주요 단지 최신 등록 매물 기준",
    footer: "세종 6생활권 매물 정보",
  },
  세종외: {
    selector: "세종외",
    eyebrow: "세종 6생활권 외 조사 매물",
    signage: "세종 6생활권 외 주요 단지 최신 등록 매물 기준",
    footer: "세종외 매물 정보",
  },
  "6생활권외2": {
    selector: "6생활권외2",
    eyebrow: "세종 6생활권 외 월세 조사 매물",
    signage: "세종 6생활권 외 월세 매물 기준",
    footer: "6생활권외2 매물 정보",
  },
};

const el = {
  region: document.querySelector("#regionFilter"),
  date: document.querySelector("#dateFilter"),
  mainToolbar: document.querySelector("#mainToolbar"),
  complexButton: document.querySelector("#complexFilterButton"),
  complexMenu: document.querySelector("#complexFilterMenu"),
  deal: document.querySelector("#dealFilter"),
  pyeong: document.querySelector("#pyeongFilter"),
  typeButton: document.querySelector("#typeFilterButton"),
  typeMenu: document.querySelector("#typeFilterMenu"),
  search: document.querySelector("#searchInput"),
  topbar: document.querySelector(".topbar"),
  regionEyebrow: document.querySelector("#regionEyebrow"),
  sourceDate: document.querySelector("#sourceDate"),
  sourceCount: document.querySelector("#sourceCount"),
  kpiMinLabel: document.querySelector("#kpiMinLabel"),
  kpiAvgLabel: document.querySelector("#kpiAvgLabel"),
  kpiCount: document.querySelector("#kpiCount"),
  kpiMin: document.querySelector("#kpiMin"),
  kpiAvg: document.querySelector("#kpiAvg"),
  kpiPyeong: document.querySelector("#kpiPyeong"),
  trendAvgLabel: document.querySelector("#trendAvgLabel"),
  trendMinLabel: document.querySelector("#trendMinLabel"),
  trendChart: document.querySelector("#trendChart"),
  convertedDepositNote: document.querySelector("#convertedDepositNote"),
  realTransactionBody: document.querySelector("#realTransactionBody"),
  realTransactionNote: document.querySelector("#realTransactionNote"),
  complexBars: document.querySelector("#complexBars"),
  pyeongCards: document.querySelector("#pyeongCards"),
  listingGrid: document.querySelector("#listingGrid"),
  basketList: document.querySelector("#basketList"),
  contactList: document.querySelector("#contactList"),
  customerName: document.querySelector("#customerNameInput"),
  customerPhone: document.querySelector("#customerPhoneInput"),
  clearBasket: document.querySelector("#clearBasket"),
  clearContacts: document.querySelector("#clearContacts"),
  exportContacts: document.querySelector("#exportContacts"),
  exportCustomerDoc: document.querySelector("#exportCustomerDoc"),
  weeklySummaryBody: document.querySelector("#weeklySummaryBody"),
  areaInventoryBody: document.querySelector("#areaInventoryBody"),
  areaPriceBody: document.querySelector("#areaPriceBody"),
  tabButtons: document.querySelectorAll(".tab-button"),
  unitLookupTabButton: document.querySelector("#unitLookupTabButton"),
  summaryTab: document.querySelector("#summaryTab"),
  briefingTab: document.querySelector("#briefingTab"),
  unitLookupTab: document.querySelector("#unitLookupTab"),
  signageTab: document.querySelector("#signageTab"),
  signageScreenButtons: document.querySelector("#signageScreenButtons"),
  signageDeal: document.querySelector("#signageDeal"),
  signagePyeong: document.querySelector("#signagePyeong"),
  signageComplexOptions: document.querySelector("#signageComplexOptions"),
  signageComplexNote: document.querySelector("#signageComplexNote"),
  clearSignageComplexes: document.querySelector("#clearSignageComplexes"),
  downloadSignage: document.querySelector("#downloadSignage"),
  signageSaveStatus: document.querySelector("#signageSaveStatus"),
  signageCanvas: document.querySelector("#signageCanvas"),
  unitComplex: document.querySelector("#unitComplexSelect"),
  unitBuilding: document.querySelector("#unitBuildingInput"),
  unitNumber: document.querySelector("#unitNumberInput"),
  unitBuildingOptions: document.querySelector("#unitBuildingOptions"),
  unitNumberOptions: document.querySelector("#unitNumberOptions"),
  unitBuildingHint: document.querySelector("#unitBuildingHint"),
  unitNumberHint: document.querySelector("#unitNumberHint"),
  unitLookupButton: document.querySelector("#unitLookupButton"),
  unitLookupResult: document.querySelector("#unitLookupResult"),
  sortButtons: document.querySelectorAll(".sort-button"),
  floorButtons: document.querySelectorAll(".filter-button"),
  floorplanModal: document.querySelector("#floorplanModal"),
  floorplanComplex: document.querySelector("#floorplanComplex"),
  floorplanTitle: document.querySelector("#floorplanTitle"),
  floorplanMeta: document.querySelector("#floorplanMeta"),
  floorplanImages: document.querySelector("#floorplanImages"),
};

init();

async function init() {
  const [sejong, sejongOther, sejongOther2, floorplans, unitAreas, sejongKbPrices] = await Promise.all([
    loadDataset("./data/listings.json", "세종"),
    loadDataset("./data/listings-sejong-other.json", "세종외", { optional: true }),
    loadDataset("./data/listings-sejong-other2.json", "6생활권외2", { optional: true }),
    loadFloorplans(),
    loadUnitAreas(),
    loadSejongKbPrices(),
  ]);
  state.datasets.세종 = sejong;
  if (sejongOther) state.datasets.세종외 = sejongOther;
  if (sejongOther2) state.datasets["6생활권외2"] = sejongOther2;
  state.floorplans = floorplans;
  state.unitAreas = unitAreas;
  state.sejongKbPrices = sejongKbPrices;
  loadSavedWork();
  snapshotSavedBrokers();

  fillRegionFilter();
  activateRegion("세종", { render: false });
  fillUnitLookup();
  fillSignageControls();
  bindEvents();
  applyFilters();
  bindAreaPriceHeader();
  await bindPersonalSurvey();
}

// Only the standalone local copy embeds the private survey.
async function dataResponse(src, options) {
  const local = window.sanulLocalData?.[src];
  if (local) return { ok: true, json: async () => local };
  return fetch(src, options);
}

function applyPersonalSurvey(data) {
  const { meta, rows, brokerMap, realTransactions, kb } = data;
  const check = (ok) => { if (!ok) throw new Error("세종 6생활권 조사 파일의 형식이나 건수를 확인해 주세요."); };
  check(data.format === "sanul-6-v2" && /^\d{4}-\d\d-\d\d$/.test(meta.surveyDay) &&
    kb.checkedDate === meta.surveyDay && Array.isArray(rows) && Array.isArray(realTransactions));
  const names = new Set(state.unitAreas.map(u => u.complex));
  const isDeal = r => names.has(r.complex) && r.surveyDate === meta.week && ["매매","전세","월세"].includes(r.dealType);
  const seen = new Set();
  const validId = id => typeof id === "string" && /^\d{8,15}$/.test(id);
  const byId = new Map();
  for (const row of rows) {
    const id = listingGroupId(row);
    check(isDeal(row) && validId(id) && !byId.has(id) && Number.isInteger(row.price) && row.price > 0);
    check(row.dealType !== "월세" || (Number.isInteger(row.monthlyRent) && row.monthlyRent > 0 &&
      row.convertedDeposit === row.price + row.monthlyRent * 200));
    const info = kb.complexes[row.complex];
    check(info.kbId === state.sejongKbPrices?.complexes?.[row.complex]?.kbId &&
      Object.hasOwn(info.pricesByType, row.supplyArea));
    const links = brokerMap[id].flatMap(broker => {
      check(typeof broker.brokerName === "string" && broker.brokerName.trim());
      return broker.individualListings.map((entry,i) => {
        check(validId(entry.listingId) && broker.individualListingIds[i] === entry.listingId && !seen.has(entry.listingId));
        seen.add(entry.listingId);
        return entry.listingId;
      });
    });
    check(links.length === row.brokerCount && links.includes(id) && (!row.representativeListingId || links.includes(row.representativeListingId)));
    byId.set(id, normalizeRow({ ...row, region: "세종" }));
  }
  check(seen.size === meta.ads && byId.size === Object.keys(brokerMap).length && names.size === 7);
  for (const name of names) {
    const counts = meta.complexes[name];
    check(rows.filter(r => r.complex === name).length === counts.asking && counts.asking > 0 &&
      realTransactions.filter(r => r.complex === name).length === counts.real && counts.real > 0 &&
      Object.keys(kb.complexes[name].pricesByType).length === counts.kbTypes);
  }
  check(realTransactions.every(r => isDeal(r) && /^\d{4}-\d\d-\d\d$/.test(r.contractDate) &&
    r.contractDate <= meta.surveyDay && Number.isFinite(r.exclusiveArea) && Number.isInteger(r.floor) &&
    Number.isFinite(realTransactionChartPrice(normalizeRealTransaction(r))) && Array.isArray(r.typeCandidates)));
  const archive = data.history || [];
  check(archive.every(row => names.has(row.complex) && parseKoreanWeek(row.surveyDate) < parseKoreanWeek(meta.week)));
  const previous = new Set(archive.map(row => row.surveyDate));
  const older = state.datasets.세종.rows.filter(r => !previous.has(r.surveyDate) && parseKoreanWeek(r.surveyDate) < parseKoreanWeek(meta.week));
  older.push(...archive.map(row => normalizeRow({...row, region:"세종"})));
  const all = older.concat([...byId.values()]);
  const next = {
    rows: all, listingHistory: buildListingHistory(all),
    realTransactions: realTransactions.map(r => normalizeRealTransaction({ ...r, region: "세종" })),
    brokerMap: normalizeBrokerMap(brokerMap), meta: { ...meta, personal: true },
  };
  for (const row of byId.values()) refreshReviewedRow(row, next.brokerMap[listingGroupId(row)]);
  state.datasets.세종 = next;
  state.sejongKbPrices = kb;
  moveInSelections.clear();
  activateRegion("세종");
  fillUnitLookup();
  surveyStatus();
}

async function openSejongSurvey(key) {
  const response = await fetch("./data/survey-v2.bin", { cache: "no-store", credentials: "omit" });
  if (!response.ok) throw new Error("조사 자료를 내려받지 못했습니다.");
  const bytes = new Uint8Array(await response.arrayBuffer());
  const header = bytes.slice(0, 8);
  if (new TextDecoder().decode(header) !== "Sanul6v2") throw new Error("조사 파일 형식을 확인하세요.");
  let decrypted;
  try {
    decrypted = await crypto.subtle.decrypt({
      name: "AES-GCM", iv: bytes.slice(8, 20), additionalData: header, tagLength: 128,
    }, key, bytes.subarray(20));
  } catch {
    throw new Error("개인 열쇠가 맞지 않거나 조사 파일이 손상됐습니다.");
  }
  const stream = new Blob([decrypted]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).json();
}

function storedSurveyKey(action, key) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("sanul-hoga-survey", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("keys");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction("keys", action === "get" ? "readonly" : "readwrite");
      const keys = transaction.objectStore("keys");
      // IndexedDB can store the non-extractable CryptoKey without storing the key file bytes.
      const request = action === "get" ? keys.get("sejong") : action === "put" ? keys.put(key, "sejong") : keys.delete("sejong");
      transaction.oncomplete = () => {
        db.close();
        resolve(request.result);
      };
      transaction.onabort = () => {
        db.close();
        reject(transaction.error);
      };
    };
  });
}

async function loadDayReviews(day) {
  try {
    return await restoreReviews(day);
  } catch {
    alert("이 브라우저에서 이전에 저장한 확인값을 읽지 못했습니다. 원본만 표시합니다. 새로 저장하면 이 날짜의 기존 확인값이 대체됩니다.");
    return {};
  }
}

async function bindPersonalSurvey() {
  el.listingGrid.addEventListener("click", saveReviewedOffer);
  const open = document.querySelector("#openSurvey");
  const file = document.querySelector("#surveyFile");
  const status = document.querySelector("#surveyStatus");
  const exportButton = document.createElement("button");
  exportButton.type = "button";
  exportButton.textContent = "확인값 내보내기";
  exportButton.title = "이 브라우저에서 직접 확인한 내역을 암호화해 내려받습니다.";
  exportButton.hidden = true;
  exportButton.id = "exportReviews";
  open.after(exportButton);
  exportButton.onclick = () => {
    const day = state.datasets.세종.meta.surveyDay;
    const stored = localStorage.getItem(reviewStorageName(day));
    if (!privateReviewKey || !stored || !Object.keys(reviewValues).length) return;
    downloadBlob(new Blob([Uint8Array.from(atob(stored), c => c.charCodeAt(0))],
      {type:"application/octet-stream"}), "reviews-" + day + ".bin");
  };
  if (window.sanulLocalData?.survey) {
    open.hidden = true;
    reviewValues = await loadDayReviews(window.sanulLocalData.survey.meta.surveyDay);
    applyPersonalSurvey(window.sanulLocalData.survey);
    return;
  }
  let savedKey = false;
  function offerRegistration(message) {
    open.textContent = "열쇠 등록";
    open.disabled = false;
    open.onclick = () => file.click();
    if (message) status.textContent = message;
  }
  async function unlock(key) {
    const data = await openSejongSurvey(key);
    privateReviewKey = key;
    try {
      reviewValues = await loadDayReviews(data.meta.surveyDay);
      applyPersonalSurvey(data);
    } catch (error) {
      privateReviewKey = undefined;
      reviewValues = {};
      throw error;
    }
    open.textContent = "자료 잠그기";
    open.onclick = async () => {
      open.disabled = true;
      try {
        if (savedKey) await storedSurveyKey("delete");
        location.reload();
      } catch {
        open.disabled = false;
        alert("이 브라우저에서 저장한 열쇠를 지우지 못했습니다.");
      }
    };
  }
  file.onchange = async () => {
    const source = file.files[0];
    if (!source) return;
    open.disabled = true;
    open.textContent = "확인 중…";
    try {
      if (source.size !== 32) throw new Error("세종6생활권.key 파일을 선택하세요.");
      const key = await crypto.subtle.importKey("raw", await source.arrayBuffer(), "AES-GCM", false, ["decrypt", "encrypt"]);
      await unlock(key);
      try {
        await storedSurveyKey("put", key);
        savedKey = true;
      } catch {
        status.textContent += " · 이 브라우저에서 열쇠를 저장하지 못했습니다.";
      }
    } catch (error) {
      offerRegistration();
      alert("개인 자료를 열 수 없습니다. " + error.message);
    } finally {
      file.value = "";
      open.disabled = false;
    }
  };

  const key = await storedSurveyKey("get").catch(() => null);
  if (!key) {
    offerRegistration();
    return;
  }
  savedKey = true;
  status.textContent = "최신 조사 자료를 여는 중입니다.";
  try {
    await unlock(key);
    open.disabled = false;
  } catch {
    offerRegistration("최신 조사를 자동으로 열 수 없습니다. 새로고침하거나 열쇠를 다시 등록하세요.");
  }
}

function bindAreaPriceHeader() {
  const table = el.areaPriceBody.closest("table");
  const header = table.tHead;
  const tabs = document.querySelector(".view-tabs");
  let frame = 0;

  const update = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (el.summaryTab.hidden) return;
      const bounds = table.getBoundingClientRect();
      const controlsBottom = Math.max(tabs.getBoundingClientRect().bottom, el.mainToolbar.getBoundingClientRect().bottom);
      const offset = Math.max(0, Math.min(controlsBottom - bounds.top, bounds.height - header.offsetHeight));
      header.style.setProperty("--area-header-offset", `${offset}px`);
    });
  };

  // Keep the header in the table's horizontal scroll container.
  const observer = new ResizeObserver(update);
  [table, header, tabs, el.mainToolbar].forEach((element) => observer.observe(element));
  window.addEventListener("scroll", update, { passive: true });
  update();
}

async function loadDataset(src, region, options = {}) {
  try {
    const response = await dataResponse(src, { cache: "no-store" });
    if (!response.ok) {
      if (options.optional) return null;
      throw new Error(`${region} 데이터를 불러오지 못했습니다.`);
    }
    const payload = await response.json();
    const matchesRegion = (row) => !options.complexPrefix || String(row.complex || "").startsWith(options.complexPrefix);
    const rows = (payload.rows || [])
        .map((row) => normalizeRow({ ...row, region }))
        .filter((row) => row.complex && matchesRegion(row));
    return {
      rows,
      listingHistory: buildListingHistory(rows),
      realTransactions: (payload.realTransactions || [])
        .map((row) => normalizeRealTransaction({ ...row, region }))
        .filter((row) => row.complex && matchesRegion(row)),
      brokerMap: normalizeBrokerMap(payload.brokerMap || {}),
      meta: payload.meta || {},
    };
  } catch (error) {
    if (options.optional) return null;
    throw error;
  }
}

function fillRegionFilter() {
  if (!el.region) return;
  el.region.innerHTML = activeRegions.filter((region) => state.datasets[region])
    .map((region) => `<option value="${escapeHtml(region)}">${escapeHtml(regionLabels[region]?.selector || region)}</option>`)
    .join("");
  el.region.value = state.activeRegion;
}

function activateRegion(region, options = {}) {
  const dataset = state.datasets[region];
  if (!dataset || !activeRegions.includes(region)) return;

  state.activeRegion = region;
  state.rows = dataset.rows;
  state.realTransactions = dataset.realTransactions;
  state.brokerMap = dataset.brokerMap;
  state.filtered = [];
  state.selectedComplexes.clear();
  state.selectedTypes.clear();
  state.floors = new Set(["저층", "중층", "고층"]);
  if (el.search) el.search.value = "";
  resetAdvancedFilters();
  if (el.region) el.region.value = region;

  fillFilters();
  updateRegionUi();
  fillSignageControls();
  if (options.render !== false) applyFilters();
}

function updateRegionUi() {
  const isSejong = state.activeRegion === "세종";
  document.querySelector(".survey-tools").hidden = !isSejong;
  if (el.regionEyebrow) {
    el.regionEyebrow.textContent = regionLabels[state.activeRegion]?.eyebrow || `${state.activeRegion} 호가 데이터`;
  }
  if (el.unitLookupTabButton) el.unitLookupTabButton.hidden = !isSejong;
  if (!isSejong && el.unitLookupTab && !el.unitLookupTab.hidden) switchTab("summary");
}

async function loadSejongKbPrices() {
  try {
    const response = await dataResponse("./data/kb-sejong.json", { cache: "no-store" });
    if (!response.ok) return null;
    const snapshot = await response.json();
    return snapshot.checkedDate && snapshot.complexes ? snapshot : null;
  } catch {
    return null;
  }
}

async function loadFloorplans() {
  try {
    const response = await dataResponse("./data/floorplans.json");
    if (!response.ok) return {};
    const payload = await response.json();
    return payload.plans || {};
  } catch {
    return {};
  }
}

async function loadUnitAreas() {
  try {
    const response = await dataResponse("./data/unit_areas.json");
    if (!response.ok) return [];
    const payload = await response.json();
    return (payload.rows || []).map(normalizeUnitArea).filter((row) => row.complex && row.building && row.unit);
  } catch {
    return [];
  }
}

function normalizeRow(row) {
  return {
    ...row,
    price: toNumber(row.price),
    monthlyRent: toNumber(row.monthlyRent),
    convertedDeposit: toNumber(row.convertedDeposit),
    pyeong: toNumber(row.pyeong),
    exclusiveArea: toNumber(row.exclusiveArea),
    brokerCount: toNumber(row.brokerCount),
    pricePerPyeong: toNumber(row.pricePerPyeong),
    representativeListingId: normalizeListingId(row.representativeListingId),
  };
}

function normalizeRealTransaction(row) {
  const monthlyRent = toNumber(row.monthlyRent);
  const deposit = toNumber(row.deposit);
  const convertedDeposit =
    row.dealType === "월세" && Number.isFinite(deposit) && Number.isFinite(monthlyRent)
      ? deposit + monthlyRent * 200
      : null;
  return {
    ...row,
    salePrice: toNumber(row.salePrice),
    deposit,
    monthlyRent,
    convertedDeposit,
    pyeong: toNumber(row.pyeong),
    exclusiveArea: toNumber(row.exclusiveArea),
    floor: toNumber(row.floor),
  };
}

function normalizeUnitArea(row) {
  return {
    ...row,
    complex: String(row.complex || "").trim(),
    building: normalizeBuilding(row.building),
    unit: normalizeUnitNumber(row.unit),
    floor: toNumber(row.floor),
    exclusiveArea: toNumber(row.exclusiveArea),
    pyeong: toNumber(row.pyeong),
  };
}

function normalizeListingId(value) {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function toNumber(value) {
  if (value === null || value === undefined || value === "" || value === "-") return null;
  const number = Number(String(value).replaceAll(",", ""));
  return Number.isFinite(number) ? number : null;
}

function isMonthlyMode() {
  return el.deal?.value === "월세";
}

function analysisPrice(row) {
  if (row.dealType === "월세") return row.convertedDeposit;
  return row.price;
}

function analysisPriceForDeal(row, dealType) {
  if (dealType === "월세" && Number.isFinite(row.convertedDeposit)) return row.convertedDeposit;
  return row.price;
}

function analysisPyeongPrice(row) {
  const price = analysisPrice(row);
  if (!Number.isFinite(price) || !Number.isFinite(row.pyeong) || row.pyeong <= 0) return null;
  return price / row.pyeong;
}

function analysisValues(rows) {
  if (new Set(rows.map((row) => row.dealType)).size > 1) return [];
  return rows.map(analysisPrice).filter(Number.isFinite);
}

function analysisPyeongValues(rows) {
  if (new Set(rows.map((row) => row.dealType)).size > 1) return [];
  return rows.map(analysisPyeongPrice).filter(Number.isFinite);
}

function fillFilters() {
  const dates = unique("surveyDate");
  const latestDate = dates[0] || labels.all;
  const deals = unique("dealType");

  setOptions(el.date, dates, latestDate);
  setOptions(el.deal, deals, deals.includes("매매") ? "매매" : deals.length === 1 ? deals[0] : labels.all);
  setOptions(el.pyeong, getAvailablePyeongGroups(), labels.all);
  renderMultiSelect("complex", unique("complex"));
  renderMultiSelect("type", getAvailableTypes());
  setOptions(document.querySelector("#directionFilter"), unique("direction"), labels.all);
}

function fillUnitLookup() {
  if (!el.unitComplex) return;
  const complexes = [...new Set(state.unitAreas.map((row) => row.complex).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ko"));
  el.unitComplex.innerHTML = complexes.length
    ? complexes.map((name) => `<option value="${escapeHtml(name)}">${escapeHtml(shortName(name))}</option>`).join("")
    : `<option value="">자료 없음</option>`;
  renderUnitPickers();
  renderUnitLookupEmpty();
}

function renderUnitPickers() {
  renderUnitBuildingOptions();
  renderUnitNumberOptions();
}

function getSelectedUnitRows() {
  const complex = el.unitComplex?.value || "";
  return state.unitAreas.filter((row) => row.complex === complex);
}

function renderUnitBuildingOptions() {
  if (!el.unitBuildingOptions) return;
  const rows = getSelectedUnitRows();
  const selected = normalizeBuilding(el.unitBuilding?.value || "");
  const buildings = [...new Set(rows.map((row) => row.building).filter(Boolean))].sort(compareBuilding);

  if (el.unitBuildingHint) {
    el.unitBuildingHint.textContent = buildings.length ? `${buildings.length.toLocaleString("ko-KR")}개 동` : "동 자료 없음";
  }

  el.unitBuildingOptions.innerHTML = buildings.length
    ? buildings
        .map(
          (building) => `
            <button class="unit-option-button ${building === selected ? "active" : ""}" type="button" data-unit-building="${escapeHtml(building)}">
              ${escapeHtml(building)}
            </button>
          `,
        )
        .join("")
    : `<div class="unit-picker-empty">선택한 단지의 동 자료가 없습니다.</div>`;
}

function renderUnitNumberOptions() {
  if (!el.unitNumberOptions) return;
  const building = normalizeBuilding(el.unitBuilding?.value || "");
  const selectedUnit = normalizeUnitNumber(el.unitNumber?.value || "");
  const units = [...new Set(getSelectedUnitRows().filter((row) => row.building === building).map((row) => row.unit).filter(Boolean))].sort(
    compareUnitNumber,
  );

  if (el.unitNumberHint) {
    el.unitNumberHint.textContent = building && units.length ? `${units.length.toLocaleString("ko-KR")}개 호수` : "동을 먼저 선택";
  }

  if (!building) {
    el.unitNumberOptions.innerHTML = `<div class="unit-picker-empty">동을 선택하면 해당 동의 호수를 보여드립니다.</div>`;
    return;
  }

  el.unitNumberOptions.innerHTML = units.length
    ? units
        .map(
          (unit) => `
            <button class="unit-option-button ${unit === selectedUnit ? "active" : ""}" type="button" data-unit-number="${escapeHtml(unit)}">
              ${escapeHtml(unit)}호
            </button>
          `,
        )
        .join("")
    : `<div class="unit-picker-empty">해당 동의 호수 자료가 없습니다.</div>`;
}

function setUnitBuilding(building) {
  if (el.unitBuilding) el.unitBuilding.value = String(building || "").replace(/동$/, "");
  if (el.unitNumber) el.unitNumber.value = "";
  renderUnitPickers();
  renderUnitLookupEmpty();
}

function setUnitNumber(unit) {
  if (el.unitNumber) el.unitNumber.value = normalizeUnitNumber(unit);
  renderUnitPickers();
  lookupUnitArea();
}

function renderUnitLookupEmpty() {
  if (!el.unitLookupResult) return;
  el.unitLookupResult.innerHTML = `<div class="empty compact">단지와 동, 호수를 입력하면 타입 정보를 보여드립니다.</div>`;
}

function lookupUnitArea() {
  if (!el.unitLookupResult) return;
  const complex = el.unitComplex?.value || "";
  const building = normalizeBuilding(el.unitBuilding?.value || "");
  const unit = normalizeUnitNumber(el.unitNumber?.value || "");

  if (!complex || !building || !unit) {
    el.unitLookupResult.innerHTML = `<div class="empty compact">단지, 동, 호수를 모두 입력해주세요.</div>`;
    return;
  }

  const match = state.unitAreas.find((row) => row.complex === complex && row.building === building && row.unit === unit);
  if (!match) {
    el.unitLookupResult.innerHTML = `
      <div class="empty compact">
        일치하는 자료가 없습니다. 동은 ${escapeHtml(building)}, 호수는 ${escapeHtml(unit)} 형식으로 다시 확인해주세요.
      </div>
    `;
    return;
  }

  el.unitLookupResult.innerHTML = renderUnitLookupResult(match);
}

function renderUnitLookupResult(row) {
  return `
    <article class="unit-result-card">
      <div>
        <span>단지</span>
        <strong>${escapeHtml(shortName(row.complex))}</strong>
      </div>
      <div>
        <span>동·호수</span>
        <strong>${escapeHtml(row.building)} ${escapeHtml(row.unit)}호</strong>
      </div>
      <div>
        <span>타입</span>
        <strong>${escapeHtml(row.typeName || row.supplyArea || "-")}</strong>
      </div>
      <div>
        <span>공급면적</span>
        <strong>${escapeHtml(row.supplyArea || "-")}㎡</strong>
      </div>
      <div>
        <span>전용면적</span>
        <strong>${formatPlainNumber(row.exclusiveArea)}㎡</strong>
      </div>
      <div>
        <span>평수</span>
        <strong>${formatPlainNumber(row.pyeong)}평</strong>
      </div>
    </article>
    ${renderUnitFloorplan(row)}
    ${renderUnitRealTransactions(row)}
  `;
}

function getUnitFloorplan(row) {
  const key = getFloorplanKey({ complex: row.complex, supplyArea: row.typeName || row.supplyArea });
  return state.floorplans[key] || null;
}

function renderUnitFloorplan(row) {
  const plan = getUnitFloorplan(row);
  if (!plan) {
    return `
      <section class="unit-detail-section">
        <h3>도면</h3>
        <div class="empty compact">해당 타입의 도면 자료가 아직 없습니다.</div>
      </section>
    `;
  }

  return `
    <section class="unit-detail-section">
      <div class="unit-section-head">
        <div>
          <h3>도면</h3>
          <p class="panel-note">${escapeHtml(plan.type)} · ${escapeHtml(plan.structure || "도면 정보")}</p>
        </div>
        <div class="unit-plan-meta">
          ${plan.householdCount ? `<span>${escapeHtml(plan.householdCount)}</span>` : ""}
          ${plan.roomsBaths ? `<span>방/욕실 ${escapeHtml(plan.roomsBaths)}</span>` : ""}
        </div>
      </div>
      <div class="unit-floorplan-grid ${plan.images.length > 1 ? "duplex" : ""}">
        ${plan.images
          .map(
            (src, index) => `
              <figure>
                ${plan.images.length > 1 ? `<figcaption>${escapeHtml(plan.imageLabels?.[index] || `${index + 1}F`)}</figcaption>` : ""}
                <img src="${escapeHtml(src)}" alt="${escapeHtml(plan.type)} 도면 ${index + 1}" />
              </figure>
            `,
          )
          .join("")}
      </div>
    </section>
  `;
}

function getUnitRealTransactions(row) {
  const typeName = String(row.typeName || "").trim();
  const exclusiveArea = Number(row.exclusiveArea);
  const pyeong = Number(row.pyeong);
  return groupRealTransactionRows(state.realTransactions)
    .filter((group) => group.sourceRows.some((item) => {
      if (item.complex !== row.complex) return false;
      if (item.typeCandidates) return item.typeCandidates.includes(typeName);
      const sameType = typeName && item.supplyArea === typeName;
      const sameExclusive = Number.isFinite(exclusiveArea) && Number.isFinite(item.exclusiveArea) && Math.abs(item.exclusiveArea - exclusiveArea) < 0.5;
      const samePyeong = Number.isFinite(pyeong) && Number.isFinite(item.pyeong) && Math.round(item.pyeong) === Math.round(pyeong);
      return sameType || (sameExclusive && samePyeong);
    }))
    .sort((a, b) => String(b.contractDate || "").localeCompare(String(a.contractDate || "")))
    .slice(0, 15);
}

function renderUnitRealTransactions(row) {
  const rows = getUnitRealTransactions(row);
  return `
    <section class="unit-detail-section">
      <div class="unit-section-head">
        <div>
          <h3>최근 실거래</h3>
          <p class="panel-note">${state.datasets.세종.meta.personal ? "국토교통부 · 같은 단지의 공급 타입 후보 · 최근 " + rows.length + "건" : "같은 단지 · 타입 후보 또는 유사 전용면적 · 최근 " + rows.length + "개 조건 묶음"}</p>
        </div>
      </div>
      <div class="table-scroll">
        <table class="summary-table real-transaction-table unit-real-table">
          <thead>
            <tr>
              <th>계약일</th>
              <th>거래</th>
              <th>타입/평형</th>
              <th>층</th>
              <th>실거래금액</th>
            </tr>
          </thead>
          <tbody>
            ${
              rows.length
                ? rows
                    .map(
                      (item) => `
                        <tr>
                          <td>${escapeHtml(formatContractDate(item.contractDate))}</td>
                          <td>${escapeHtml(item.dealType || "-")}</td>
                          <td>${renderRealTransactionArea(item)}</td>
                          <td>${Number.isFinite(item.floor) ? `${item.floor}층` : "-"}</td>
                          <td>${escapeHtml(formatRealTransactionPrice(item))}</td>
                        </tr>
                      `,
                    )
                    .join("")
                : `<tr><td colspan="5" class="empty-cell">해당 타입의 실거래 자료가 아직 없습니다.</td></tr>`
            }
          </tbody>
        </table>
      </div>
    </section>
  `;
}

function unique(key) {
  return [...new Set(state.rows.map((row) => row[key]).filter(Boolean))].sort(compareKoreanDate);
}

function compareKoreanDate(a, b) {
  const dateA = parseKoreanWeek(a);
  const dateB = parseKoreanWeek(b);
  if (dateA !== dateB) return dateB - dateA;
  return String(a).localeCompare(String(b), "ko");
}

function parseKoreanWeek(value) {
  const match = String(value).match(/(\d+)년\s*(\d+)월\s*(\d+)주차/);
  if (!match) return 0;
  const [, yy, month, week] = match.map(Number);
  return (2000 + yy) * 10000 + month * 100 + week;
}

function setOptions(select, values, selected) {
  select.innerHTML = "";
  const all = document.createElement("option");
  all.value = labels.all;
  all.textContent = labels.all;
  select.append(all);

  values.forEach((value) => {
    const optionValue = typeof value === "object" ? value.value : value;
    const optionLabel = typeof value === "object" ? value.label : value;
    const option = document.createElement("option");
    option.value = optionValue;
    option.textContent = optionLabel;
    select.append(option);
  });

  select.value = selected;
}

function refreshDateOptions() {
  const dates = unique("surveyDate");
  const selected = el.date.value;
  const counts = getDateOptionCounts();
  setOptions(
    el.date,
    dates.map((date) => ({
      value: date,
      label: `${date} (${(counts.get(date) || 0).toLocaleString("ko-KR")}건)`,
    })),
    dates.includes(selected) || selected === labels.all ? selected : dates[0] || labels.all,
  );
  const allOption = el.date.querySelector(`option[value="${labels.all}"]`);
  if (allOption) {
    const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
    allOption.textContent = `${labels.all} (${total.toLocaleString("ko-KR")}건)`;
  }
}

function getDateOptionCounts() {
  return state.rows.reduce((counts, row) => {
    if (row.surveyDate && matchesListingFilters(row, { ignoreDate: true })) {
      counts.set(row.surveyDate, (counts.get(row.surveyDate) || 0) + 1);
    }
    return counts;
  }, new Map());
}

function renderMultiSelect(name, values) {
  const button = getMultiButton(name);
  const menu = getMultiMenu(name);
  const selected = getMultiSelected(name);
  if (!button || !menu) return;

  const optionValues = values.map((value) => String(typeof value === "object" ? value.value : value));
  [...selected].forEach((value) => {
    if (!optionValues.includes(value)) selected.delete(value);
  });

  const selectedLabels = values
    .filter((value) => selected.has(String(typeof value === "object" ? value.value : value)))
    .map((value) => String(typeof value === "object" ? value.label : value));
  button.textContent = getMultiSelectButtonLabel(selectedLabels);

  menu.innerHTML = [
    `<button type="button" class="multi-option all${selected.size ? "" : " active"}" data-multi-value="${escapeHtml(labels.all)}">
      <span class="multi-check">${selected.size ? "" : "✓"}</span><span>${escapeHtml(labels.all)}</span>
    </button>`,
    ...values.map((value) => {
      const optionValue = String(typeof value === "object" ? value.value : value);
      const optionLabel = String(typeof value === "object" ? value.label : value);
      const active = selected.has(optionValue);
      return `<button type="button" class="multi-option${active ? " active" : ""}" data-multi-value="${escapeHtml(optionValue)}">
        <span class="multi-check">${active ? "✓" : ""}</span><span>${escapeHtml(optionLabel)}</span>
      </button>`;
    }),
  ].join("");
}

function getMultiSelectButtonLabel(selectedLabels) {
  if (!selectedLabels.length) return labels.all;
  if (selectedLabels.length === 1) return selectedLabels[0];
  return `${selectedLabels.length.toLocaleString("ko-KR")}개 선택`;
}

function bindEvents() {
  el.tabButtons.forEach((button) => {
    button.addEventListener("click", () => switchTab(button.dataset.tab));
  });

  el.region?.addEventListener("change", () => activateRegion(el.region.value));

  [el.date, el.deal].forEach((control) => {
    control.addEventListener("input", () => {
      refreshPyeongOptions();
      refreshTypeOptions();
      applyFilters();
    });
  });

  bindMultiSelect("complex");
  bindMultiSelect("type");

  el.pyeong.addEventListener("input", () => {
    refreshTypeOptions();
    applyFilters();
  });

  el.unitComplex?.addEventListener("change", () => {
    if (el.unitBuilding) el.unitBuilding.value = "";
    if (el.unitNumber) el.unitNumber.value = "";
    renderUnitPickers();
    renderUnitLookupEmpty();
  });

  [el.unitBuilding, el.unitNumber].forEach((control) => {
    control?.addEventListener("input", () => {
      renderUnitPickers();
      renderUnitLookupEmpty();
    });
    control?.addEventListener("keydown", (event) => {
      if (event.key === "Enter") lookupUnitArea();
    });
  });
  el.unitLookupButton?.addEventListener("click", lookupUnitArea);
  el.unitBuildingOptions?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-unit-building]");
    if (!button) return;
    setUnitBuilding(button.dataset.unitBuilding || "");
  });
  el.unitNumberOptions?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-unit-number]");
    if (!button) return;
    setUnitNumber(button.dataset.unitNumber || "");
  });

  [el.search].forEach((control) => {
    control.addEventListener("input", applyFilters);
  });
  document.querySelectorAll("#advancedFilters input, #advancedFilters select").forEach((control) => control.addEventListener("input", applyFilters));
  document.querySelector("#resetAdvanced")?.addEventListener("click", () => { resetAdvancedFilters(); applyFilters(); });
  document.querySelector("#showMoreListings")?.addEventListener("click", () => { state.listingLimit += 24; renderListings(); });

  el.sortButtons.forEach((button) => {
    button.addEventListener("click", () => {
      state.sort = button.dataset.sort;
      state.listingLimit = 24;
      el.sortButtons.forEach((item) => item.classList.toggle("active", item === button));
      renderListings();
    });
  });

  el.floorButtons.forEach((button) => {
    button.addEventListener("click", () => {
      toggleFloorFilter(button.dataset.floor);
      applyFilters();
    });
  });

  el.trendChart?.addEventListener("click", (event) => {
    const dot = event.target.closest("[data-real-tooltip]");
    if (!dot) {
      hideTrendTooltip();
      return;
    }
    showTrendTooltip(dot.dataset.realTooltip, event);
  });

  el.listingGrid.addEventListener("click", (event) => {
    const kbButton = event.target.closest("[data-kb-price]");
    if (kbButton) {
      const open = kbButton.getAttribute("aria-expanded") !== "true";
      closeListingKbPrices();
      kbButton.setAttribute("aria-expanded", String(open));
      return;
    }
    const moveInOption = event.target.closest("[data-move-in-option]");
    if (moveInOption) {
      selectListingMoveIn(moveInOption.dataset.moveInRow, Number(moveInOption.dataset.moveInOption));
      return;
    }
    const planButton = event.target.closest("[data-plan-key]");
    if (planButton) {
      openFloorplan(planButton.dataset.planKey, planButton.dataset.listingKey);
      return;
    }

    const basketButton = event.target.closest("[data-add-basket]");
    if (basketButton) {
      addBasketItem(basketButton.dataset.addBasket);
    }
  });

  el.basketList?.addEventListener("click", (event) => {
    const removeButton = event.target.closest("[data-remove-basket]");
    if (removeButton) {
      removeBasketItem(removeButton.dataset.removeBasket);
      return;
    }

    const saveButton = event.target.closest("[data-save-contact]");
    if (saveButton) {
      addContactDraft(saveButton.dataset.saveContact);
    }
  });
  [el.customerName, el.customerPhone].forEach((input) => input?.addEventListener("input", renderWorkLists));

  el.contactList?.addEventListener("click", (event) => {
    const customerButton = event.target.closest("[data-select-customer]");
    if (customerButton) {
      state.selectedCustomerKey = customerButton.dataset.selectCustomer;
      renderWorkLists();
      return;
    }

    const removeButton = event.target.closest("[data-remove-contact]");
    if (removeButton) removeContactItem(removeButton.dataset.removeContact);
  });

  el.contactList?.addEventListener("input", (event) => {
    const select = event.target.closest("[data-contact-broker]");
    if (select) updateContactBroker(select.dataset.contactBroker, select.value);
    const field = event.target.closest("[data-contact-field]");
    if (field) {
      const item = state.contacts.find((contact) => contact.contactId === field.dataset.contactId);
      if (item && ["status", "memo"].includes(field.dataset.contactField)) {
        item[field.dataset.contactField] = field.value;
        saveWork();
      }
    }
  });

  el.contactList?.addEventListener("change", (event) => {
    const input = event.target.closest("[data-customer-key]");
    if (input) updateContactCustomer(input.dataset.customerKey, input.dataset.customerField, input.value);
  });

  el.contactList?.addEventListener("dragstart", (event) => {
    const item = event.target.closest("[data-contact-id]");
    if (!item || !event.target.closest("[data-drag-contact]")) return;
    event.dataTransfer.setData("text/plain", item.dataset.contactId);
    event.dataTransfer.effectAllowed = "move";
    item.classList.add("dragging");
  });

  el.contactList?.addEventListener("dragover", (event) => {
    const item = event.target.closest("[data-contact-id]");
    if (!item) return;
    event.preventDefault();
    item.classList.add("drag-over");
  });

  el.contactList?.addEventListener("dragleave", (event) => {
    const item = event.target.closest("[data-contact-id]");
    if (item) item.classList.remove("drag-over");
  });

  el.contactList?.addEventListener("drop", (event) => {
    const target = event.target.closest("[data-contact-id]");
    const sourceId = event.dataTransfer.getData("text/plain");
    if (!target || !sourceId) return;
    event.preventDefault();
    reorderContactItem(sourceId, target.dataset.contactId);
  });

  el.contactList?.addEventListener("dragend", () => {
    document.querySelectorAll(".work-item.dragging, .work-item.drag-over").forEach((item) => {
      item.classList.remove("dragging", "drag-over");
    });
  });

  el.clearBasket?.addEventListener("click", () => {
    if (state.basket.length && !confirm("물건 리스트를 비울까요? 고객 연락 리스트는 유지됩니다.")) return;
    state.basket = [];
    saveWork();
    renderWorkLists();
  });

  el.clearContacts?.addEventListener("click", () => {
    clearActiveContactGroup();
  });

  el.exportContacts?.addEventListener("click", exportContacts);
  el.exportCustomerDoc?.addEventListener("click", exportCustomerDocx);
  document.querySelector("#backupWork")?.addEventListener("click", backupWork);
  document.querySelector("#restoreWork")?.addEventListener("click", () => document.querySelector("#restoreWorkFile").click());
  document.querySelector("#restoreWorkFile")?.addEventListener("change", restoreWorkFile);

  el.signageScreenButtons?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-signage-screen]");
    if (!button) return;
    state.signage.screen = button.dataset.signageScreen;
    el.signageScreenButtons.querySelectorAll("button").forEach((item) => item.classList.toggle("active", item === button));
    renderSignage();
  });
  [el.signageDeal, el.signagePyeong].forEach((control) => control?.addEventListener("change", renderSignage));
  el.signageComplexOptions?.addEventListener("change", (event) => {
    const input = event.target.closest("[data-signage-complex]");
    if (!input) return;
    if (input.checked) {
      if (!window.HogaSignage && state.signage.selectedComplexes.size >= 4) {
        input.checked = false;
        if (el.signageSaveStatus) el.signageSaveStatus.textContent = "사이니지에는 단지를 최대 4개까지 표시할 수 있습니다.";
      } else {
        state.signage.selectedComplexes.add(input.value);
      }
    } else {
      state.signage.selectedComplexes.delete(input.value);
    }
    renderSignageComplexOptions();
    renderSignage();
  });
  el.clearSignageComplexes?.addEventListener("click", () => {
    state.signage.selectedComplexes.clear();
    renderSignageComplexOptions();
    renderSignage();
  });
  el.downloadSignage?.addEventListener("click", downloadSignagePng);
  document.querySelector("#signagePage")?.addEventListener("change", (event) => {
    state.signage.page = Number(event.target.value);
    renderSignage();
  });
  document.querySelectorAll("[data-signage-step]").forEach((button) => button.addEventListener("click", () => {
    state.signage.page = (state.signage.page || 0) + Number(button.dataset.signageStep);
    renderSignage();
  }));
  document.querySelector("#downloadSignageAll")?.addEventListener("click", () => downloadSignageStudio(true));
  if (window.lucide) window.lucide.createIcons();

  document.querySelectorAll("[data-close-floorplan]").forEach((button) => {
    button.addEventListener("click", closeFloorplan);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !el.floorplanModal.hidden) closeFloorplan();
    if (event.key === "Escape") closeMultiSelectMenus();
    if (event.key === "Escape") closeListingKbPrices();
  });

  document.addEventListener("click", (event) => {
    if (!event.target.closest(".multi-select")) closeMultiSelectMenus();
    if (!event.target.closest(".listing-kb-price")) closeListingKbPrices();
  });
}

function bindMultiSelect(name) {
  const button = getMultiButton(name);
  const menu = getMultiMenu(name);
  if (!button || !menu) return;

  button.addEventListener("click", (event) => {
    event.stopPropagation();
    const nextOpen = menu.hidden;
    closeMultiSelectMenus();
    menu.hidden = !nextOpen;
    button.setAttribute("aria-expanded", String(nextOpen));
  });

  menu.addEventListener("click", (event) => {
    event.stopPropagation();
    const option = event.target.closest("[data-multi-value]");
    if (!option) return;

    const value = option.dataset.multiValue;
    const selected = getMultiSelected(name);
    if (value === labels.all) {
      selected.clear();
    } else if (selected.has(value)) {
      selected.delete(value);
    } else {
      selected.add(value);
    }

    if (name === "complex") {
      refreshPyeongOptions();
      refreshTypeOptions();
    }

    if (name === "type") {
      renderMultiSelect("type", getAvailableTypes());
    }

    applyFilters();
  });
}

function closeMultiSelectMenus() {
  [
    [el.complexButton, el.complexMenu],
    [el.typeButton, el.typeMenu],
  ].forEach(([button, menu]) => {
    if (!button || !menu) return;
    menu.hidden = true;
    button.setAttribute("aria-expanded", "false");
  });
}

function getMultiSelected(name) {
  return name === "complex" ? state.selectedComplexes : state.selectedTypes;
}

function getMultiButton(name) {
  return name === "complex" ? el.complexButton : el.typeButton;
}

function getMultiMenu(name) {
  return name === "complex" ? el.complexMenu : el.typeMenu;
}

function refreshPyeongOptions() {
  const selected = el.pyeong.value;
  const values = getAvailablePyeongGroups();
  const nextValue = selected === labels.all || values.includes(selected) ? selected : labels.all;
  setOptions(el.pyeong, values, nextValue);
}

function refreshTypeOptions() {
  const values = getAvailableTypes();
  const optionValues = values.map((option) => option.value);
  [...state.selectedTypes].forEach((value) => {
    if (!optionValues.includes(value)) state.selectedTypes.delete(value);
  });
  renderMultiSelect("type", values);
}

function clearFilter(name) {
  if (name === "complex") {
    state.selectedComplexes.clear();
    refreshPyeongOptions();
    refreshTypeOptions();
  }

  if (name === "type") {
    state.selectedTypes.clear();
    refreshTypeOptions();
  }

  applyFilters();
}

function getAvailablePyeongGroups() {
  const rows = state.rows.filter((row) => {
    const matchesDate = el.date.value === labels.all || row.surveyDate === el.date.value;
    const matchesComplex = matchesSelectedComplex(row);
    const matchesDeal = el.deal.value === labels.all || row.dealType === el.deal.value;
    return matchesDate && matchesComplex && matchesDeal && row.pyeongGroup;
  });

  return [...new Set(rows.map((row) => row.pyeongGroup))].sort((a, b) => groupOrder(a) - groupOrder(b));
}

function getAvailableTypes() {
  const rows = state.rows.filter((row) => {
    const matchesDate = el.date.value === labels.all || row.surveyDate === el.date.value;
    const matchesComplex = matchesSelectedComplex(row);
    const matchesDeal = el.deal.value === labels.all || row.dealType === el.deal.value;
    const matchesPyeong = el.pyeong.value === labels.all || row.pyeongGroup === el.pyeong.value;
    return matchesDate && matchesComplex && matchesDeal && matchesPyeong && row.supplyArea;
  });

  const map = new Map();
  const multipleComplexes = new Set(rows.map((row) => row.complex)).size > 1;
  rows.forEach((row) => {
    const value = typeIdentity(row);
    if (!map.has(value)) {
      map.set(value, {
        value,
        label: `${multipleComplexes ? `${shortName(row.complex)} · ` : ""}${formatTypeLabel(row)}`,
        typeName: String(row.supplyArea),
        pyeong: row.pyeong,
        exclusiveArea: row.exclusiveArea,
      });
    }
  });

  return [...map.values()].sort(compareTypeOptions);
}

function matchesSelectedComplex(row) {
  return !state.selectedComplexes.size || state.selectedComplexes.has(row.complex);
}

function matchesSelectedType(row) {
  return !state.selectedTypes.size || state.selectedTypes.has(typeIdentity(row)) ||
    row.typeCandidates?.some(supplyArea => state.selectedTypes.has(typeIdentity({ ...row, supplyArea })));
}

function typeIdentity(row) {
  return JSON.stringify([row.region || state.activeRegion, row.complex, String(row.supplyArea)]);
}

function matchesListingFilters(row, { ignoreDate = false, ignoreDeal = false } = {}) {
  const query = el.search.value.trim().toLowerCase();
  const matchesDate = ignoreDate || el.date.value === labels.all || row.surveyDate === el.date.value;
  const matchesComplex = matchesSelectedComplex(row);
  const matchesDeal = ignoreDeal || el.deal.value === labels.all || row.dealType === el.deal.value;
  const matchesPyeong = el.pyeong.value === labels.all || row.pyeongGroup === el.pyeong.value;
  const matchesType = matchesSelectedType(row);
  const haystack = [row.complex, row.supplyArea, row.building, row.floor, row.features, row.moveIn, row.direction, row.representativeListingId,
    row.listingGroupId, row.historyId, query && row.listingGroupId ? getBrokerOptions(row).flatMap(b => [b.brokerName,...b.individualListingIds]).join(" ") : ""]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return matchesDate && matchesComplex && matchesDeal && matchesPyeong && matchesType && haystack.includes(query) && matchesFloor(row) && matchesAdvancedFilters(row);
}

function matchesFloor(row) {
  return state.floors.size === 3 || state.floors.has(row.floorGroup);
}

function applyFilters() {
  state.listingLimit = 24;
  const min = toNumber(document.querySelector("#priceMin")?.value);
  const max = toNumber(document.querySelector("#priceMax")?.value);
  const error = document.querySelector("#filterError");
  if (error) error.textContent = min !== null && max !== null && min > max ? "최소 금액이 최대 금액보다 큽니다." : "";
  state.filtered = state.rows.filter((row) => matchesListingFilters(row));
  render();
}

function render() {
  refreshDateOptions();
  renderMultiSelect("complex", unique("complex"));
  renderMultiSelect("type", getAvailableTypes());
  const dates = [...new Set(state.filtered.map((row) => row.surveyDate).filter(Boolean))];
  el.sourceDate.textContent = dates.length === 1 ? dates[0] : "선택 조건 기준";
  el.sourceCount.textContent = `${state.filtered.length.toLocaleString("ko-KR")}건`;
  updateHeroImage();
  renderKpis();
  renderOverview();
  renderTrendChart();
  renderRealTransactions();
  renderComplexBars();
  renderPyeongCards();
  renderListings();
  renderWorkLists();
}

function switchTab(tabName) {
  if (tabName === "unitLookup" && state.activeRegion !== "세종") tabName = "summary";
  if (tabName === state.activeTab) return;
  const currentScroll = window.scrollY;
  const headerEnd = el.topbar.getBoundingClientRect().bottom + currentScroll;
  const nextScroll = state.tabScrollPositions.get(tabName) ?? Math.min(currentScroll, headerEnd);
  state.tabScrollPositions.set(state.activeTab, currentScroll);
  state.activeTab = tabName;
  el.tabButtons.forEach((button) => button.classList.toggle("active", button.dataset.tab === tabName));
  el.summaryTab.hidden = tabName !== "summary";
  el.briefingTab.hidden = tabName !== "briefing";
  if (el.unitLookupTab) el.unitLookupTab.hidden = tabName !== "unitLookup";
  if (el.signageTab) el.signageTab.hidden = tabName !== "signage";
  if (el.mainToolbar) el.mainToolbar.hidden = tabName === "unitLookup" || tabName === "signage";
  if (tabName === "signage") renderSignage();
  window.scrollTo({ top: nextScroll, behavior: "instant" });
}

function updateHeroImage() {
  if (state.activeRegion !== "세종") {
    el.topbar.style.removeProperty("--hero-image");
    return;
  }
  const selectedComplex = [...state.selectedComplexes].join(" ");
  const query = el.search.value.trim();
  const shouldShowComplex5 =
    selectedComplex.includes("산울5단지") ||
    selectedComplex.includes("파밀리에더파크") ||
    query.includes("5단지") ||
    query.includes("파밀리에더파크");

  if (shouldShowComplex5) {
    el.topbar.style.setProperty("--hero-image", 'url("./assets/complex-5.png")');
  } else {
    el.topbar.style.removeProperty("--hero-image");
  }
}

function renderKpis() {
  const monthlyMode = isMonthlyMode();
  const prices = analysisValues(state.filtered);
  const pyeongPrices = analysisPyeongValues(state.filtered);

  el.kpiCount.textContent = `${state.filtered.length.toLocaleString("ko-KR")}건`;
  el.kpiMinLabel.textContent = monthlyMode ? "최저 환산가" : "최저 호가";
  el.kpiAvgLabel.textContent = monthlyMode ? "평균 환산가" : "평균 호가";
  el.trendAvgLabel.textContent = monthlyMode ? "평균 환산가" : "평균 호가";
  el.trendMinLabel.textContent = monthlyMode ? "최저 환산가" : "최저 호가";
  el.convertedDepositNote.hidden = !monthlyMode;
  el.kpiMin.textContent = prices.length ? formatPrice(Math.min(...prices)) : "-";
  el.kpiAvg.textContent = prices.length ? formatPrice(avg(prices)) : "-";
  el.kpiPyeong.textContent = pyeongPrices.length ? Math.round(avg(pyeongPrices)).toLocaleString("ko-KR") : "-";
  const breakdown = document.querySelector("#dealPriceBreakdown");
  const mixed = el.deal.value === labels.all;
  document.querySelector("#priceKpis").hidden = mixed;
  breakdown.hidden = !mixed;
  if (mixed) {
    breakdown.innerHTML = `<table class="summary-table"><thead><tr><th>거래</th><th>매물 수</th><th>최저 (만원)</th><th>평균 (만원)</th></tr></thead><tbody>${["매매", "전세", "월세"].map((deal) => {
      const rows = state.filtered.filter((row) => row.dealType === deal);
      const values = analysisValues(rows);
      return `<tr><td>${deal === "월세" ? "월세 · 환산보증금" : deal}</td><td>${rows.length}건</td><td>${values.length ? formatPrice(Math.min(...values)) : "-"}</td><td>${values.length ? formatPrice(avg(values)) : "-"}</td></tr>`;
    }).join("")}</tbody></table>`;
    el.convertedDepositNote.hidden = !state.filtered.some((row) => row.dealType === "월세");
  }
}

function renderOverview() {
  renderWeeklySummary();
  renderAreaInventory();
  renderAreaPriceRange();
}

function renderWeeklySummary() {
  const grouped = groupBy(getSummaryRows({ ignoreDate: true, ignoreDeal: true }), "surveyDate")
    .map(([date, rows]) => {
      return {
        date,
        counts: countDeals(rows),
      };
    })
    .sort((a, b) => parseKoreanWeek(b.date) - parseKoreanWeek(a.date));

  if (!grouped.length) {
    el.weeklySummaryBody.innerHTML = `<tr><td colspan="4" class="empty-cell">조건에 맞는 주차별 데이터가 없습니다.</td></tr>`;
    return;
  }

  el.weeklySummaryBody.innerHTML = grouped
    .map(
      (item) => `
        <tr>
          <td>${escapeHtml(item.date)}</td>
          <td>${formatCount(item.counts["매매"])}</td>
          <td>${formatCount(item.counts["월세"])}</td>
          <td>${formatCount(item.counts["전세"])}</td>
        </tr>
      `,
    )
    .join("");
}

function renderAreaInventory() {
  const grouped = groupBy(getSummaryRows({ ignoreDeal: true }), areaKey)
    .map(([key, rows]) => {
      const sample = rows[0] || {};
      return {
        key,
        pyeong: sample.pyeong,
        supplyArea: sample.supplyArea,
        exclusiveArea: sample.exclusiveArea,
        counts: countDeals(rows),
      };
    })
    .sort(compareAreaItems);

  el.areaInventoryBody.innerHTML = grouped.length
    ? grouped
        .map(
          (item) => `
            <tr>
              <td>${formatPlainNumber(item.pyeong)}</td>
              <td>${escapeHtml(item.supplyArea ?? "-")}</td>
              <td>${formatPlainNumber(item.exclusiveArea)}</td>
              <td>${formatCount(item.counts["매매"])}</td>
              <td>${formatCount(item.counts["월세"])}</td>
              <td>${formatCount(item.counts["전세"])}</td>
            </tr>
          `,
        )
        .join("")
    : `<tr><td colspan="6" class="empty-cell">조건에 맞는 면적별 데이터가 없습니다.</td></tr>`;
}

function renderAreaPriceRange() {
  const snapshot = state.sejongKbPrices;
  const complex = state.selectedComplexes.values().next().value;
  const kbComplex = snapshot?.complexes[complex];
  const showKb = Boolean(kbComplex && state.activeRegion === "세종" && state.selectedComplexes.size === 1 && el.deal.value !== "월세");
  document.querySelectorAll("[data-area-kb-column]").forEach((header) => { header.hidden = !showKb; });
  const note = document.querySelector("#areaKbNote");
  note.hidden = !showKb;
  if (showKb) {
    const source = note.querySelector("a");
    source.hidden = !kbComplex.kbId;
    if (kbComplex.kbId) source.href = `https://kbland.kr/se/c/${kbComplex.kbId}`;
    note.querySelector("span").hidden = Boolean(kbComplex.kbId);
    note.querySelector("time").textContent = snapshot.checkedDate;
  }

  const grouped = groupBy(getSummaryRows(), (row) => `${areaKey(row)}|${row.dealType}`)
    .map(([key, rows]) => {
      const prices = analysisValues(rows);
      const pricePerPyeong = analysisPyeongValues(rows);
      const sample = rows[0] || {};
      return {
        key,
        dealType: sample.dealType,
        pyeong: sample.pyeong,
        supplyArea: sample.supplyArea,
        exclusiveArea: sample.exclusiveArea,
        count: rows.length,
        minPrice: prices.length ? Math.min(...prices) : null,
        maxPrice: prices.length ? Math.max(...prices) : null,
        avgPricePerPyeong: pricePerPyeong.length ? avg(pricePerPyeong) : null,
      };
    })
    .filter((item) => Number.isFinite(item.minPrice))
    .sort(compareAreaItems);

  if (!grouped.length) {
    el.areaPriceBody.innerHTML = `<tr><td colspan="${showKb ? 9 : 8}" class="empty-cell">조건에 맞는 타입별 호가 데이터가 없습니다.</td></tr>`;
    return;
  }

  el.areaPriceBody.innerHTML = grouped
    .map(
      (item) => `
        <tr>
          <td>${formatPlainNumber(item.pyeong)}</td>
          <td>${escapeHtml(item.supplyArea ?? "-")}</td>
          <td>${formatPlainNumber(item.exclusiveArea)}</td>
          <td>${escapeHtml(item.dealType === "월세" ? "월세(환산)" : item.dealType)}</td>
          <td>${formatPrice(item.minPrice)}</td>
          <td>${formatPrice(item.maxPrice)}</td>
          ${showKb ? renderAreaKbCell(item, kbComplex.pricesByType) : ""}
          <td>${formatPlainNumber(item.avgPricePerPyeong)}</td>
          <td>${item.count.toLocaleString("ko-KR")}</td>
        </tr>
      `,
    )
    .join("");
}

function getKbTypePrices(item, pricesByType) {
  const type = String(item.supplyArea ?? "").trim().toUpperCase();
  return pricesByType?.[type];
}

function getKbDealPrice(dealType, prices) {
  if (dealType === "매매") return prices?.sale;
  if (dealType === "전세") return prices?.lease;
  return null;
}

function renderAreaKbCell(item, pricesByType) {
  if (item.dealType === "월세") return "<td>-</td>";
  const prices = getKbTypePrices(item, pricesByType);
  const price = getKbDealPrice(item.dealType, prices);
  return `<td>${Number.isFinite(price) ? formatPrice(price) : prices ? "시세 없음" : "미확인"}</td>`;
}

function renderTrendChart() {
  const trendRows = getTrendRows();
  document.querySelector("#trendTitle").textContent = el.deal.value === labels.all ? "주차별 거래 현황" : "주차별 호가 변동 추이";
  document.querySelector("#trendLegend").hidden = el.deal.value === labels.all;
  if (el.deal.value === labels.all) {
    const weeks = groupBy(trendRows, "surveyDate").sort(([a], [b]) => parseKoreanWeek(b) - parseKoreanWeek(a));
    el.trendChart.innerHTML = `<table class="summary-table"><caption>거래별 주차 현황 · 금액 단위 만원</caption><thead><tr><th>조사 주차</th><th>거래</th><th>매물 수</th><th>최저</th><th>평균</th></tr></thead><tbody>${weeks.flatMap(([week, rows]) => ["매매", "전세", "월세"].map((deal) => {
      const items = rows.filter((row) => row.dealType === deal);
      if (!items.length) return "";
      const values = analysisValues(items);
      return `<tr><td>${escapeHtml(week)}</td><td>${deal === "월세" ? "월세(환산)" : deal}</td><td>${items.length}건</td><td>${values.length ? formatPrice(Math.min(...values)) : "-"}</td><td>${values.length ? formatPrice(avg(values)) : "-"}</td></tr>`;
    })).join("")}</tbody></table>`;
    return;
  }
  const grouped = groupBy(trendRows, "surveyDate")
    .map(([date, rows]) => {
      const prices = analysisValues(rows);
      return {
        date,
        count: rows.length,
        avgPrice: prices.length ? avg(prices) : null,
        minPrice: prices.length ? Math.min(...prices) : null,
      };
    })
    .filter((item) => Number.isFinite(item.avgPrice) && Number.isFinite(item.minPrice))
    .sort((a, b) => parseKoreanWeek(a.date) - parseKoreanWeek(b.date));

  if (grouped.length < 2) {
    el.trendChart.innerHTML = `<div class="empty">추이를 보려면 2개 이상 주차의 데이터가 필요합니다.</div>`;
    return;
  }

  const height = 300;
  const width = Math.max(980, 84 + 24 + (grouped.length - 1) * 92);
  const pad = { top: 22, right: 24, bottom: 58, left: 84 };
  const chartW = width - pad.left - pad.right;
  const chartH = height - pad.top - pad.bottom;
  const weekIndex = new Map(grouped.map((item, index) => [item.date, index]));
  const realPoints = getDisplayRealTransactions()
    .map((row) => ({
      row,
      week: getContractWeek(row.contractDate),
      price: realTransactionChartPrice(row),
    }))
    .filter((item) => Number.isFinite(item.price) && weekIndex.has(item.week));
  const realPointGroups = groupBy(realPoints, "week");
  const prices = grouped.flatMap((item) => [item.avgPrice, item.minPrice]).concat(realPoints.map((item) => item.price));
  const minPrice = Math.min(...prices) * 0.96;
  const maxPrice = Math.max(...prices) * 1.04;
  const maxCount = Math.max(...grouped.map((item) => item.count), 1);
  const step = chartW / Math.max(grouped.length - 1, 1);
  const barW = Math.min(44, step * 0.46);

  const x = (index) => pad.left + index * step;
  const yPrice = (value) => pad.top + ((maxPrice - value) / (maxPrice - minPrice || 1)) * chartH;
  const yCount = (value) => pad.top + chartH - (value / maxCount) * (chartH * 0.34);
  const avgPoints = grouped.map((item, index) => `${x(index)},${yPrice(item.avgPrice)}`).join(" ");
  const minPoints = grouped.map((item, index) => `${x(index)},${yPrice(item.minPrice)}`).join(" ");
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => maxPrice - (maxPrice - minPrice) * ratio);
  const lastIndex = grouped.length - 1;
  const lastItem = grouped[lastIndex];

  el.trendChart.innerHTML = `
    <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="주차별 평균 호가와 최저 호가 추이">
      ${ticks
        .map((tick) => {
          const y = yPrice(tick);
          return `
            <line class="grid-line" x1="${pad.left}" y1="${y}" x2="${width - pad.right}" y2="${y}"></line>
            <text class="trend-label" x="${pad.left - 12}" y="${y + 4}" text-anchor="end">${formatPrice(tick)}</text>
          `;
        })
        .join("")}
      <line class="axis-line" x1="${pad.left}" y1="${pad.top + chartH}" x2="${width - pad.right}" y2="${pad.top + chartH}"></line>
      ${grouped
        .map((item, index) => {
          const barHeight = pad.top + chartH - yCount(item.count);
          return `
            <rect class="volume-bar" x="${x(index) - barW / 2}" y="${yCount(item.count)}" width="${barW}" height="${barHeight}" rx="4"></rect>
            <text class="trend-label" x="${x(index)}" y="${height - 28}" text-anchor="middle">${escapeHtml(shortWeek(item.date))}</text>
            <text class="trend-label" x="${x(index)}" y="${height - 10}" text-anchor="middle">${item.count.toLocaleString("ko-KR")}건</text>
          `;
        })
        .join("")}
      <polyline class="trend-line-min" points="${minPoints}"></polyline>
      <polyline class="trend-line-avg" points="${avgPoints}"></polyline>
      ${grouped
        .map(
          (item, index) => `
            <circle class="trend-dot-min" cx="${x(index)}" cy="${yPrice(item.minPrice)}" r="4"></circle>
            <circle class="trend-dot-avg" cx="${x(index)}" cy="${yPrice(item.avgPrice)}" r="5"></circle>
            <text class="trend-value" x="${x(index)}" y="${yPrice(item.avgPrice) - 10}" text-anchor="middle">${formatPrice(item.avgPrice)}</text>
          `,
        )
        .join("")}
      ${realPointGroups
        .flatMap(([week, points]) =>
          points.map((point, pointIndex) => {
            const baseX = x(weekIndex.get(week));
            const offset = (pointIndex - (points.length - 1) / 2) * 8;
            return `<circle class="trend-dot-real" cx="${baseX + offset}" cy="${yPrice(point.price)}" r="5" data-real-tooltip="${escapeHtml(formatRealTransactionTooltip(point.row))}"></circle>`;
          }),
        )
        .join("")}
      <text class="trend-value trend-value-min" x="${x(lastIndex)}" y="${yPrice(lastItem.minPrice) + 18}" text-anchor="end">${formatPrice(lastItem.minPrice)}</text>
    </svg>
    <div class="trend-tooltip" hidden></div>
  `;
  el.trendChart.scrollLeft = el.trendChart.scrollWidth;
}

function showTrendTooltip(text, event) {
  const tooltip = el.trendChart?.querySelector(".trend-tooltip");
  if (!tooltip) return;
  const rect = el.trendChart.getBoundingClientRect();
  tooltip.textContent = text || "-";
  tooltip.style.left = `${event.clientX - rect.left + el.trendChart.scrollLeft + 12}px`;
  tooltip.style.top = `${Math.max(8, event.clientY - rect.top - 32)}px`;
  tooltip.hidden = false;
}

function hideTrendTooltip() {
  const tooltip = el.trendChart?.querySelector(".trend-tooltip");
  if (tooltip) tooltip.hidden = true;
}

function getTrendRows() {
  return state.rows.filter((row) => matchesListingFilters(row, { ignoreDate: true }));
}

function renderRealTransactions() {
  if (!el.realTransactionBody) return;

  const rows = getDisplayRealTransactions()
    .sort((a, b) => String(b.contractDate || "").localeCompare(String(a.contractDate || "")))
    .slice(0, 15);

  if (el.realTransactionNote) {
    el.realTransactionNote.textContent = rows.length
      ? `단지·거래·평형·타입 기준 최근 ${rows.length.toLocaleString("ko-KR")}개 조건 묶음 · 원본 ${rows.reduce((sum, row) => sum + row.sourceRows.length, 0)}행 · 만원`
      : "현재 선택 조건에 맞는 실거래가 없습니다.";
  }

  const survey = state.datasets[state.activeRegion]?.meta;
  if (el.realTransactionNote && survey?.personal) {
    el.realTransactionNote.textContent = "국토교통부 · " + survey.surveyDay +
      " 조회 · 최근 3년 계약일 기준 · 해제 제외 · 공급 타입은 전용면적·층 기준 후보 · 만원";
  }
  el.realTransactionBody.innerHTML = rows.length
    ? rows
        .map(
          (row) => `
            <tr>
              <td>${escapeHtml(formatContractDate(row.contractDate))}</td>
              <td>${escapeHtml(shortName(row.complex))}</td>
              <td>${escapeHtml(row.dealType || "-")}</td>
              <td>${renderRealTransactionArea(row)}</td>
              <td>${Number.isFinite(row.floor) ? `${row.floor}층` : "-"}</td>
              <td>${escapeHtml(formatRealTransactionPrice(row))}</td>
            </tr>
          `,
        )
        .join("")
    : `<tr><td colspan="6" class="empty-cell">현재 선택 조건에 맞는 실거래 데이터가 없습니다.</td></tr>`;
}

function getFilteredRealTransactions({ ignoreDate = false } = {}) {
  return state.realTransactions.filter((row) => {
    const matchesDate = ignoreDate || el.date.value === labels.all || row.surveyDate === el.date.value;
    const matchesComplex = matchesSelectedComplex(row);
    const matchesDeal = el.deal.value === labels.all || row.dealType === el.deal.value;
    const matchesPyeong = el.pyeong.value === labels.all || getReportPyeongGroup(row) === el.pyeong.value ||
      row.pyeongCandidates?.some(pyeong => getReportPyeongGroup({ pyeong }) === el.pyeong.value);
    const matchesType = matchesSelectedType(row);
    return matchesDate && matchesComplex && matchesDeal && matchesPyeong && matchesType;
  });
}

function groupRealTransactionRows(rows) {
  const groups = new Map();
  rows.forEach((row, index) => {
    const valid = row.complex && /^\d{4}-\d{2}-\d{2}$/.test(row.contractDate || "")
      && Number.isFinite(row.exclusiveArea) && Number.isFinite(row.floor)
      && Number.isFinite(realTransactionChartPrice(row));
    // This is a display group, not a unique transaction identifier.
    const key = valid && !row.typeCandidates ? JSON.stringify([
      row.region || "세종", row.complex, row.dealType, row.contractDate,
      row.exclusiveArea, row.floor, row.salePrice, row.deposit, row.monthlyRent,
    ]) : `unmatched-${index}`;
    if (!groups.has(key)) groups.set(key, { ...row, sourceRows: [], candidateTypes: [...(row.typeCandidates || [])] });
    const group = groups.get(key);
    group.sourceRows.push(row);
    if (row.supplyArea && !group.candidateTypes.includes(String(row.supplyArea))) group.candidateTypes.push(String(row.supplyArea));
  });
  return [...groups.values()];
}

function getDisplayRealTransactions() {
  const filtered = new Set(getFilteredRealTransactions({ ignoreDate: true }));
  return groupRealTransactionRows(state.realTransactions).filter((group) => group.sourceRows.some((row) => filtered.has(row)));
}

function renderRealTransactionArea(row) {
  const area = escapeHtml(formatRealTransactionArea(row));
  if (!row.sourceRows || row.sourceRows.length < 2) return area;
  return `${area}<details class="real-source"><summary>동일 조건 원본 ${row.sourceRows.length}행</summary><ul>${row.sourceRows.map((source) =>
    `<li>${escapeHtml([source.surveyDate, source.supplyArea, formatRealTransactionPrice(source)].filter(Boolean).join(" · "))}</li>`
  ).join("")}</ul></details>`;
}

function realTransactionChartPrice(row) {
  if (row.dealType === "매매") return row.salePrice;
  if (row.dealType === "전세") return row.deposit;
  if (row.dealType === "월세") return row.convertedDeposit;
  return row.salePrice ?? row.deposit ?? row.convertedDeposit;
}

function formatRealTransactionTooltip(row) {
  if (row.dealType === "월세") {
    const converted = Number.isFinite(row.convertedDeposit) ? `환산 ${formatPrice(row.convertedDeposit)}` : "환산 -";
    const deposit = Number.isFinite(row.deposit) ? formatPrice(row.deposit) : "-";
    const rent = Number.isFinite(row.monthlyRent) ? formatPrice(row.monthlyRent) : "-";
    return `${converted} / ${deposit} / 월 ${rent}`;
  }
  return formatPrice(realTransactionChartPrice(row));
}

function getContractWeek(value) {
  if (!value) return "";
  const match = String(value).match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!match) return "";
  const [, year, month, day] = match.map(Number);
  const week = Math.max(1, Math.ceil(day / 7));
  return `${String(year).slice(2)}년 ${month}월 ${week}주차`;
}

function formatRealTransactionArea(row) {
  if (row.typeCandidates) {
    const types = row.typeCandidates.length ? "후보 " + row.typeCandidates.join(", ") : "타입 미확인";
    return types + " / 전용 " + row.exclusiveArea + "㎡" + (row.pyeong ? " / " + row.pyeong + "평" : "");
  }
  return [
    row.candidateTypes?.length > 1 ? `후보 ${row.candidateTypes.join(", ")}` : row.supplyArea ? `${row.supplyArea}` : "",
    Number.isFinite(row.exclusiveArea) ? `전용 ${formatPlainNumber(row.exclusiveArea)}` : "",
    Number.isFinite(row.pyeong) ? `${formatPlainNumber(row.pyeong)}평` : "",
  ]
    .filter(Boolean)
    .join(" / ");
}

function formatRealTransactionPrice(row) {
  if (row.dealType === "매매") return formatPrice(row.salePrice);
  if (row.dealType === "전세") return formatPrice(row.deposit);
  if (row.dealType === "월세") {
    const deposit = Number.isFinite(row.deposit) ? formatPrice(row.deposit) : "-";
    const rent = Number.isFinite(row.monthlyRent) ? formatPrice(row.monthlyRent) : "-";
    const converted = Number.isFinite(row.convertedDeposit) ? `환산 ${formatPrice(row.convertedDeposit)}` : "";
    return [deposit, `월 ${rent}`, converted].filter(Boolean).join(" / ");
  }
  return formatPrice(row.salePrice ?? row.deposit ?? row.convertedDeposit);
}

function formatContractDate(value) {
  if (!value) return "-";
  return String(value).replaceAll("-", ". ");
}

function getSummaryRows({ ignoreDate = false, ignoreDeal = false } = {}) {
  return state.rows.filter((row) => matchesListingFilters(row, { ignoreDate, ignoreDeal }));
}

function countDeals(rows) {
  return rows.reduce(
    (counts, row) => {
      if (row.dealType in counts) counts[row.dealType] += 1;
      return counts;
    },
    { 매매: 0, 월세: 0, 전세: 0 },
  );
}

function areaKey(row) {
  return [row.pyeong ?? "", row.supplyArea ?? "", row.exclusiveArea ?? "", row.pyeongGroup ?? ""].join("|");
}

function getFloorFilteredRows() {
  return state.filtered.filter(matchesFloor);
}

function renderComplexBars() {
  const grouped = groupBy(getFloorFilteredRows(), (row) => el.deal.value === labels.all ? `${row.complex} · ${row.dealType}` : row.complex)
    .map(([name, rows]) => ({ name, value: avg(analysisValues(rows)), count: rows.length }))
    .filter((item) => Number.isFinite(item.value))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);
  const max = Math.max(...grouped.map((item) => item.value), 1);

  el.complexBars.innerHTML = grouped.length
    ? grouped
        .map(
          (item) => `
            <div class="bar-row">
              <div class="bar-name" title="${escapeHtml(item.name)}">${escapeHtml(shortName(item.name))}</div>
              <div class="bar-track"><div class="bar-fill" style="width:${Math.max(6, (item.value / max) * 100)}%"></div></div>
              <div class="bar-value">${formatPrice(item.value)}</div>
            </div>
          `,
        )
        .join("")
    : `<div class="empty">조건에 맞는 단지별 데이터가 없습니다.</div>`;
}

function renderPyeongCards() {
  const grouped = groupBy(getFloorFilteredRows(), (row) => el.deal.value === labels.all ? `${row.pyeongGroup} · ${row.dealType}` : row.pyeongGroup)
    .map(([name, rows]) => {
      const prices = analysisValues(rows);
      return { name, rows, prices };
    })
    .filter((item) => item.prices.length)
    .sort((a, b) => groupOrder(a.name) - groupOrder(b.name));

  el.pyeongCards.innerHTML = grouped.length
    ? grouped
        .map((item) => {
          const min = Math.min(...item.prices);
          const max = Math.max(...item.prices);
          return `
            <div class="mini-card">
              <strong>${escapeHtml(item.name)}</strong>
              <div class="range-line"><span>매물</span><b>${item.rows.length.toLocaleString("ko-KR")}건</b></div>
              <div class="range-line"><span>최저</span><b>${formatPrice(min)}</b></div>
              <div class="range-line"><span>평균</span><b>${formatPrice(avg(item.prices))}</b></div>
              <div class="range-line"><span>최고</span><b>${formatPrice(max)}</b></div>
            </div>
          `;
        })
        .join("")
    : `<div class="empty">조건에 맞는 평형 데이터가 없습니다.</div>`;
}

function renderListings() {
  syncFloorButtons();
  const allRows = state.filtered
    .filter(matchesFloor)
    .sort(sortListings);
  const rows = allRows.slice(0, state.listingLimit);
  const count = document.querySelector("#listingCount");
  if (count) count.textContent = `${allRows.length.toLocaleString("ko-KR")}건 중 ${rows.length.toLocaleString("ko-KR")}건`;
  const more = document.querySelector("#showMoreListings");
  if (more) more.hidden = rows.length >= allRows.length;
  el.listingGrid.innerHTML = rows.length
    ? rows.map(renderListingCard).join("")
    : `<div class="empty">조건에 맞는 매물이 없습니다. 필터를 조금 넓혀보세요.</div>`;
}

function resetAdvancedFilters() {
  ["priceMin", "priceMax", "rentMax"].forEach((id) => { const control = document.querySelector(`#${id}`); if (control) control.value = ""; });
  ["directionFilter", "roomsFilter", "priceChangeFilter"].forEach((id) => { const control = document.querySelector(`#${id}`); if (control) control.value = labels.all; });
}

function matchesAdvancedFilters(row) {
  const min = toNumber(document.querySelector("#priceMin")?.value);
  const max = toNumber(document.querySelector("#priceMax")?.value);
  const rent = toNumber(document.querySelector("#rentMax")?.value);
  if (min !== null && (!Number.isFinite(row.price) || row.price < min)) return false;
  if (max !== null && (!Number.isFinite(row.price) || row.price > max)) return false;
  if (rent !== null && (row.dealType !== "월세" || !Number.isFinite(row.monthlyRent) || row.monthlyRent > rent)) return false;
  const direction = document.querySelector("#directionFilter")?.value || labels.all;
  if (direction !== labels.all && row.direction !== direction) return false;
  const rooms = document.querySelector("#roomsFilter")?.value || labels.all;
  const plan = state.floorplans[getFloorplanKey(row)];
  if (rooms !== labels.all) {
    const count = Number(String(plan?.roomsBaths || "").match(/^(\d+)/)?.[1]);
    if (!Number.isFinite(count) || count < Number(rooms)) return false;
  }
  const change = document.querySelector("#priceChangeFilter")?.value || labels.all;
  if (change !== labels.all) {
    const delta = getListingPriceChange(row);
    if (change === "unknown") return delta === null;
    if (delta === null || (change === "down" && delta >= 0) || (change === "up" && delta <= 0) || (change === "same" && delta !== 0)) return false;
  }
  return true;
}

function listingHistoryKey(row) {
  const id = row.historyId || row.representativeListingId;
  return id ? JSON.stringify([row.region || "세종", row.complex, row.dealType, id]) : null;
}

function buildListingHistory(rows) {
  const history = new Map();
  rows.forEach((row) => {
    const key = listingHistoryKey(row);
    if (!key || !parseKoreanWeek(row.surveyDate)) return;
    if (!history.has(key)) history.set(key, new Map());
    const weeks = history.get(key);
    const prior = weeks.get(row.surveyDate);
    if (!weeks.has(row.surveyDate)) weeks.set(row.surveyDate, row);
    else if (prior && (prior.price !== row.price || prior.monthlyRent !== row.monthlyRent)) weeks.set(row.surveyDate, null);
  });
  return new Map([...history].map(([key, weeks]) => [key, [...weeks.values()].filter(Boolean).sort((a, b) => parseKoreanWeek(a.surveyDate) - parseKoreanWeek(b.surveyDate))]));
}

function getListingHistory(row) {
  const history = state.datasets[row.region || "세종"]?.listingHistory?.get(listingHistoryKey(row)) || [];
  return history.filter((item) => parseKoreanWeek(item.surveyDate) <= parseKoreanWeek(row.surveyDate));
}

function getListingPriceChange(row) {
  const history = getListingHistory(row);
  if (!history.some((item) => item.surveyDate === row.surveyDate)) return null;
  const prior = history.filter((item) => parseKoreanWeek(item.surveyDate) < parseKoreanWeek(row.surveyDate)).at(-1);
  if (!prior) return null;
  const currentPrice = analysisPrice(row);
  const previousPrice = analysisPrice(prior);
  return Number.isFinite(currentPrice) && Number.isFinite(previousPrice) ? currentPrice - previousPrice : null;
}

function renderListingHistory(row) {
  const history = getListingHistory(row);
  if (!history.length) return "";
  const delta = getListingPriceChange(row);
  const change = delta === null ? "비교 자료 없음" : delta === 0 ? "금액 변동 없음" : `직전 관측 대비 ${delta > 0 ? "+" : "-"}${formatPrice(Math.abs(delta))}만원${row.dealType === "월세" ? " (환산)" : ""}`;
  return `<details class="listing-history"><summary>조사 이력 · ${history.length}주 <span>${change}</span></summary><table class="summary-table"><caption>공통 매물번호 기준 · 금액 단위 만원</caption><thead><tr><th>조사 주차</th><th>호가 / 보증금·월세</th></tr></thead><tbody>${[...history].reverse().map((item) => `<tr><td>${escapeHtml(item.surveyDate)}</td><td>${formatPrice(item.price)}${item.dealType === "월세" ? ` / 월 ${formatPrice(item.monthlyRent)}` : ""}</td></tr>`).join("")}</tbody></table></details>`;
}

function toggleFloorFilter(value) {
  const floors = ["저층", "중층", "고층"];
  if (value === labels.all) {
    state.floors = new Set(floors);
    return;
  }
  if (state.floors.has(value)) {
    state.floors.delete(value);
  } else if (floors.includes(value)) {
    state.floors.add(value);
  }
}

function syncFloorButtons() {
  const floors = ["저층", "중층", "고층"];
  const allSelected = floors.every((floor) => state.floors.has(floor));
  el.floorButtons.forEach((button) => {
    const value = button.dataset.floor;
    const active = value === labels.all ? allSelected : state.floors.has(value);
    button.classList.toggle("active", active);
  });
}

const listingGroupId = row => row.listingGroupId || row.representativeListingId;
let privateReviewKey;
let reviewValues = {};
let savingReview = false;

function reviewStorageName(day) {
  return "sanul6-review:" + day + (privateReviewKey ? ":encrypted" : ":local");
}

async function restoreReviews(day) {
  const name = reviewStorageName(day);
  const saved = localStorage.getItem(name);
  if (!saved) return {};
  if (!privateReviewKey) return JSON.parse(saved);
  const bytes = Uint8Array.from(atob(saved), c => c.charCodeAt(0));
  const plain = await crypto.subtle.decrypt({
    name: "AES-GCM", iv: bytes.slice(0, 12), additionalData: new TextEncoder().encode(name),
  }, privateReviewKey, bytes.slice(12));
  return JSON.parse(new TextDecoder().decode(plain));
}

async function persistReviews(day, values) {
  const name = reviewStorageName(day);
  let saved = JSON.stringify(values);
  if (privateReviewKey) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const cipher = await crypto.subtle.encrypt({
      name: "AES-GCM", iv, additionalData: new TextEncoder().encode(name),
    }, privateReviewKey, new TextEncoder().encode(saved));
    const bytes = new Uint8Array(12 + cipher.byteLength);
    bytes.set(iv);
    bytes.set(new Uint8Array(cipher), 12);
    let binary = "";
    for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    saved = btoa(binary);
  }
  localStorage.setItem(name, saved);
}

function refreshReviewedRow(row, brokers) {
  const group = listingGroupId(row);
  const ads = brokers.flatMap(b => b.individualListings);
  row.sourceRepresentative ??= row.representativeListingId || "";
  const rep = reviewValues["rep/" + group];
  row.representativeListingId = row.sourceRepresentative || (ads.some(a => a.listingId === rep) ? rep : "");
  row.representativeSource = row.sourceRepresentative ? row.representativeSource : row.representativeListingId ? "직접 확인" : "미확인";
  for (const b of brokers) {
    for (const a of b.individualListings) {
      a.sourceMoveIn ??= a.moveIn;
      const input = reviewValues[a.listingId];
      a.moveIn = input?.office === b.brokerName && typeof input.value === "string" ? input.value : a.sourceMoveIn;
      a.moveInCategory = !a.moveIn ? "미확인" : /즉시/.test(a.moveIn) ? "즉시입주" :
        /협의/.test(a.moveIn) ? "협의" : /월|^\d{4}-/.test(a.moveIn) ? "날짜지정" : "기타";
    }
  }
  const known = ads.map(a => a.moveIn).filter(Boolean);
  row.moveInConfirmed = known.length;
  row.moveIn = new Set(known).size > 1 ? "중개사별 상이" : known.length === ads.length ? known[0] : "";
}

function surveyStatus() {
  const dataset = state.datasets.세종;
  document.querySelector("#exportReviews").hidden = !privateReviewKey || !Object.keys(reviewValues).length;
  const week = dataset.rows.filter(r => r.surveyDate === dataset.meta.week);
  const count = week.reduce((sum,r) => sum + r.moveInConfirmed, 0);
  document.querySelector("#surveyStatus").textContent =
    "개인용 · " + dataset.meta.surveyDay + " · 호가 " + week.length.toLocaleString("ko-KR") +
    "건 · 실거래 " + dataset.realTransactions.length.toLocaleString("ko-KR") +
    "건 · 대표번호 " + week.filter(r => r.representativeListingId).length +
    "건 · 입주 확인 " + count.toLocaleString("ko-KR") + "/" + dataset.meta.ads.toLocaleString("ko-KR") + "건";
}

function normalizeReviewDate(input) {
  const value = input.trim().replace(/\s+/g, " ").replace(/협의\s*가능/g, "협의가능").replace(/즉시\s*입주/g, "즉시입주");
  const match = value.match(/^(\d{4})[-./년]\s*(\d{1,2})[-./월]\s*(\d{1,2})[.일]?\s*(협의가능)?$/);
  if (!match) return /^(?:=|정보없음|미확인|일부 확인|중개사별 상이)/.test(value) ? null :
    value.replace(/(\d{4}년)\s*0?(\d{1,2})월\s*(초순|중순|하순)/, "$1 $2월 $3");
  const [, y, m, d, negotiable] = match;
  const date = new Date(+y, +m - 1, +d);
  if (date.getFullYear() !== +y || date.getMonth() !== +m - 1 || date.getDate() !== +d) return null;
  return `${y}년 ${+m}월 ${+d}일` + (negotiable ? " 협의가능" : "");
}

async function saveReviewedOffer(event) {
  const button = event.target.closest("button[data-review-action]");
  if (!button || savingReview) return;
  const container = button.closest(".broker-offers");
  const group = container.dataset.group;
  const data = state.datasets.세종;
  const row = data.rows.find(r => r.surveyDate === data.meta.week && listingGroupId(r) === group);
  if (!data.meta.personal || !row) return;
  const unit = button.closest(".offer-unit");
  const id = unit.dataset.ad;
  const brokers = data.brokerMap[group];
  const office = brokers.find(b => b.individualListingIds.includes(id));
  if (!office) return;
  const action = button.dataset.reviewAction;
  const entry = unit.querySelector("input");
  const next = {...reviewValues};
  if (action === "rep") {
    if (row.sourceRepresentative) return;
    if (!confirm(id + "번을 이번 조사 대표매물번호로 확인하셨나요?")) return;
    next["rep/" + group] = id;
  } else if (action === "remove-rep") {
    delete next["rep/" + group];
  } else if (action === "reset") {
    delete next[id];
  } else {
    const value = normalizeReviewDate(entry.value);
    if (value === null) {
      alert("입주가능일을 확인해 주세요. 예) 2027년 1월 15일 협의가능");
      entry.focus();
      return;
    }
    if (!value || /^(미확인|-|중개사별 상이)$/.test(value)) {
      entry.focus();
      return;
    }
    next[id] = {office: office.brokerName, value};
  }
  savingReview = true;
  try {
    await persistReviews(data.meta.surveyDay, next);
  } catch {
    alert("이 브라우저에 저장할 수 없습니다. 이전 확인값은 그대로 유지됩니다.");
    return;
  } finally { savingReview = false; }
  reviewValues = next;
  refreshReviewedRow(row, brokers);
  const key = getListingId(row);
  const selected = moveInSelections.get(key);
  if (["save","reset"].includes(action) && selected?.moveInListingId === id) moveInSelections.delete(key);
  const basket = state.basket.find(r => r.id === key && r.surveyDate === row.surveyDate);
  if (basket) {
    basket.brokerOptions = getBrokerOptions(row);
    basket.moveIn = row.moveIn;
    basket.representativeListingId = row.representativeListingId;
    if (["save","reset"].includes(action) && basket.moveInListingId === id) Object.assign(basket, {selectedMoveIn:"",moveInBroker:"",moveInListingId:""});
    saveWork();
    renderWorkLists();
  }
  surveyStatus();
  const card = container.closest(".listing-card");
  const top = unit.getBoundingClientRect().top;
  card.outerHTML = renderListingCard(row);
  const updated = el.listingGrid.querySelector('.broker-offers[data-group="' + group + '"]');
  if (updated) {
    updated.open = true;
    const current = updated.querySelector('[data-ad="' + id + '"]');
    window.scrollBy(0, current.getBoundingClientRect().top - top);
    current.querySelector("input").focus({preventScroll:true});
  }
}

function renderOffers(row) {
  const dataset = state.datasets[row.region];
  if (!dataset?.meta.personal || row.surveyDate !== dataset.meta.week) return "";
  const group = listingGroupId(row);
  const brokers = dataset.brokerMap[group];
  const links = brokers.flatMap(b => b.individualListings.map(ad => {
    const id = ad.listingId;
    const prior = ad.previousMoveIn ? '<small>이전 ' + escapeHtml(ad.previousDate) + ' · ' + escapeHtml(ad.previousMoveIn) + '</small>' : "";
    const repAction = row.sourceRepresentative ? "" : row.representativeListingId === id ?
      '<button type="button" data-review-action="remove-rep">대표 취소</button>' :
      '<button type="button" data-review-action="rep">대표로 확인</button>';
    return '<div class="offer-unit" data-ad="' + id + '"><a target="_blank" rel="noopener noreferrer" href="https://fin.land.naver.com/articles/' +
      id + '"><b>' + escapeHtml(b.brokerName) + '</b><span>' + escapeHtml(ad.offer) + ' ↗</span></a>' +
      '<div>' + (row.representativeListingId === id ? '대표 · ' : '') + id + ' · <strong>' + escapeHtml(ad.moveIn || "입주 미확인") + '</strong></div>' + prior +
      '<div class="offer-edit"><input aria-label="입주가능일 ' + id + '" maxlength="100" placeholder="예) 즉시입주 협의가능" value="' +
      escapeHtml(ad.moveIn) + '"><button type="button" data-review-action="save">입주 저장</button></div>' +
      (reviewValues[id] ? '<button type="button" data-review-action="reset">입력 취소</button>' : '') + repAction + '</div>';
  }));
  return '<details class="broker-offers" data-group="' + group + '"><summary>중개사 ' + brokers.length +
    '곳 · 입주 확인 ' + row.moveInConfirmed + '/' + links.length + '건</summary>' +
    '<p>대표번호 ' + escapeHtml(row.representativeListingId || "미확인") +
    ' · 중개사명을 누르면 매물 상세가 열립니다. 직접 확인한 값은 이 브라우저에만 저장됩니다.</p>' + links.join("") + '</details>';
}

function featureCaption(row) {
  return row.featureSource && row.featureSource !== "대표 설명"
    ? [row.featureSource, row.featureListingId].filter(Boolean).join(" · ") : "";
}

function renderListingCard(row) {
  const detail = [row.supplyArea ? `${row.supplyArea}타입` : "", row.pyeong ? `${row.pyeong}평` : "", row.floorGroup]
    .filter(Boolean)
    .join(" · ");
  const planKey = getFloorplanKey(row);
  const plan = state.floorplans[planKey];
  const listingKey = encodeListingKey(row);
  const rowKey = getListingId(row);
  const inBasket = state.basket.some((item) => item.id === rowKey);
  const pyeongPrice = analysisPyeongPrice(row);
  const pyeongPriceLabel = row.dealType === "월세" ? "환산평당가" : "평당가";

  return `
    <article class="listing-card">
      <div class="listing-top">
        <p class="complex-name">${escapeHtml(shortName(row.complex))}</p>
        <div class="listing-tags">
          <span class="tag">${escapeHtml(row.dealType || "-")}</span>
          ${renderListingKbPrice(row)}
        </div>
      </div>
      <div class="price">${formatListingCardPrice(row)}</div>
      <div class="facts">
        <div class="fact"><span>타입·평형</span><strong>${escapeHtml(detail || "-")}</strong></div>
        <div class="fact"><span>동·층</span><strong>${escapeHtml([row.building, row.floor].filter(Boolean).join(" ") || "-")}</strong></div>
        <div class="fact"><span>${pyeongPriceLabel}</span><strong>${Number.isFinite(pyeongPrice) ? Math.round(pyeongPrice).toLocaleString("ko-KR") : "-"}</strong></div>
        <div class="fact"><span>중개 등록</span><strong>${row.brokerCount ? `${row.brokerCount}건` : "-"}</strong></div>
        <div class="fact"><span>방향</span><strong>${escapeHtml(row.direction || "-")}</strong></div>
        ${renderMoveInPicker(row)}
      </div>
      ${plan ? `<div class="listing-attributes">${escapeHtml([plan.roomsBaths ? `방/욕실 ${plan.roomsBaths}` : "", plan.householdCount ? `타입 전체 ${plan.householdCount}` : ""].filter(Boolean).join(" · "))}</div>` : ""}
      <div class="features">${featureCaption(row) ? `<small>${escapeHtml(featureCaption(row))}</small>` : ""}${escapeHtml(row.features || "특징 정보 없음")}</div>
      ${renderOffers(row)}
      ${renderListingHistory(row)}
      <div class="card-actions">
        <button class="basket-button${inBasket ? " saved" : ""}" type="button" data-add-basket="${escapeHtml(rowKey)}">
          ${inBasket ? "담김" : "담기"}
        </button>
        ${
          plan
            ? `<button class="plan-button" type="button" data-plan-key="${escapeHtml(planKey)}" data-listing-key="${escapeHtml(listingKey)}">도면 보기</button>`
            : ""
        }
      </div>
    </article>
  `;
}

function renderListingKbPrice(row) {
  if ((row.region || state.activeRegion) !== "세종") return "";
  const snapshot = state.sejongKbPrices;
  const prices = getKbTypePrices(row, snapshot?.complexes[row.complex]?.pricesByType);
  const price = getKbDealPrice(row.dealType, prices);
  if (!Number.isFinite(price)) return "";
  const amount = `KB ${row.dealType}시세 ${formatPrice(price)}만원`;
  const checked = `조회 ${snapshot.checkedDate}`;
  return `<span class="listing-kb-price">
    <button class="tag kb-price-button" type="button" data-kb-price aria-expanded="false" aria-label="${escapeHtml(`${amount}, ${checked}`)}">KB시세</button>
    <span class="kb-price-tip" aria-hidden="true"><strong>${escapeHtml(amount)}</strong><small>${escapeHtml(checked)}</small></span>
  </span>`;
}

function closeListingKbPrices() {
  el.listingGrid.querySelectorAll('[data-kb-price][aria-expanded="true"]').forEach((button) => button.setAttribute("aria-expanded", "false"));
}

function getMoveInOptions(row) {
  return getBrokerOptions(row).flatMap(broker => broker.individualListings
    .filter(listing => listing.moveIn)
    .map(listing => ({ selectedMoveIn: listing.moveIn, moveInBroker: broker.brokerName, moveInListingId: listing.listingId })))
    .sort((a, b) => getMoveInSortKey(a.selectedMoveIn) - getMoveInSortKey(b.selectedMoveIn)
      || a.moveInBroker.localeCompare(b.moveInBroker, "ko")
      || a.moveInListingId.localeCompare(b.moveInListingId, "ko", { numeric: true }));
}

function getMoveInSortKey(value) {
  const text = String(value || "").trim();
  if (/즉시\s*입주/.test(text)) return 0;
  const match = text.match(/(\d{4})\s*년\s*(\d{1,2})\s*월(?:\s*(?:(\d{1,2})\s*일|(초순|중순|하순)))?/)
    || text.match(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
  if (!match) return Number.MAX_SAFE_INTEGER;
  const year = Number(match[1]);
  const month = Number(match[2]);
  // Approximate periods use their start day for ordering, never for display.
  const day = match[3] ? Number(match[3]) : ({ 초순: 1, 중순: 11, 하순: 21 }[match[4]] || 1);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return Number.MAX_SAFE_INTEGER;
  return year * 10000 + month * 100 + day;
}

function renderMoveInPicker(row) {
  const key = getListingId(row);
  const candidate = moveInSelections.get(key) || state.basket.find(item => item.id === key && item.surveyDate === row.surveyDate);
  const selected = candidate?.surveyDate === row.surveyDate ? candidate : null;
  const partial = Number.isInteger(row.moveInConfirmed) && row.moveInConfirmed < row.brokerCount;
  const label = row.moveIn || (partial ? (row.moveInConfirmed ? "일부 확인" : "미확인") : formatMoveIn(row.moveIn));
  const progress = partial ? " (" + row.moveInConfirmed + "/" + row.brokerCount + ")" : "";
  const options = getMoveInOptions(row);
  const unavailable = partial ? getBrokerOptions(row).flatMap(broker => broker.individualListings
    .filter(ad => !ad.moveIn)
    .map(ad => ({ name: broker.brokerName, id: ad.listingId }))) : [];
  if (partial && !options.length && !unavailable.length) {
    return '<div class="fact"><span>입주</span><strong>' + escapeHtml(label + progress) + '</strong></div>';
  }

  const availableItems = options.map((option, index) => {
    const pressed = selected?.moveInListingId === option.moveInListingId && selected?.moveInBroker === option.moveInBroker;
    return '<button type="button" data-move-in-row="' + escapeHtml(key) + '" data-move-in-option="' + index
      + '" aria-pressed="' + pressed + '"><strong>' + escapeHtml(option.selectedMoveIn) + '</strong><small>'
      + escapeHtml(option.moveInBroker) + ' · ' + escapeHtml(option.moveInListingId) + '</small></button>';
  }).join("");
  const missingItems = unavailable.map(item => '<div class="move-in-unconfirmed"><strong>미확인</strong><small>'
    + escapeHtml(item.name) + ' · ' + escapeHtml(item.id) + '</small></div>').join("");
  const clear = options.length
    ? '<button type="button" data-move-in-row="' + escapeHtml(key) + '" data-move-in-option="-1">선택 해제</button>'
    : "";
  return '<details class="fact move-in-picker"><summary><span>입주 ▾</span><strong>'
    + escapeHtml((selected?.selectedMoveIn || label) + progress) + '</strong></summary>'
    + '<div class="move-in-options">' + ((availableItems + missingItems) || '<p>중개사별 입주 정보가 없습니다.</p>')
    + clear + '</div></details>';
}

function selectListingMoveIn(key, index) {
  const row = state.filtered.find(item => getListingId(item) === key && getMoveInOptions(item).length);
  if (!row) return;
  const selection = index === -1 ? { selectedMoveIn: "", moveInBroker: "", moveInListingId: "" } : getMoveInOptions(row)[index];
  if (!selection) return;
  moveInSelections.set(key, { ...selection, surveyDate: row.surveyDate });
  const saved = state.basket.find(item => item.id === key && item.surveyDate === row.surveyDate);
  if (saved) {
    Object.assign(saved, selection);
    saveWork();
    renderWorkLists();
  }
  renderListings();
}

function getCustomerMoveIn(item) {
  if (item.selectedMoveIn) return item.selectedMoveIn;
  const value = String(getContactMoveIn(item) || "").trim();
  return !value || value === "-" || /상이|매물번호/.test(value) || /\d{8,}:/.test(value)
    ? "입주 일정 확인 필요" : value;
}

function renderMoveInSource(item) {
  if (!item.selectedMoveIn) return "";
  const current = getMoveInOptions({ region: item.region, listingGroupId: item.listingGroupId, representativeListingId: item.representativeListingId });
  const match = current.find(option => option.moveInListingId === item.moveInListingId && option.moveInBroker === item.moveInBroker);
  const changed = !match || match.selectedMoveIn !== item.selectedMoveIn;
  return `<small class="move-in-source">입주일 출처: ${escapeHtml(item.moveInBroker)} · ${escapeHtml(item.moveInListingId)}${changed ? " · 최신 자료와 차이 있음, 재확인 필요" : ""}</small>`;
}

function formatListingCardPrice(row) {
  if (row.offerRange && row.dealType === "월세") return escapeHtml(row.offerRange);
  const rent = row.dealType === "월세" && Number.isFinite(row.monthlyRent) ? ` / 월 ${formatPrice(row.monthlyRent)}` : "";
  const converted =
    row.dealType === "월세" && Number.isFinite(row.convertedDeposit)
      ? ` <small>(환산 ${formatPrice(row.convertedDeposit)})</small>`
      : "";
  return `${formatPrice(row.price)}${rent}${converted}`;
}

function getFloorplanKey(row) {
  return `${row.complex}|${row.supplyArea}`;
}

function getListingId(row) {
  const region = row.region || "세종";
  if (listingGroupId(row)) return `${region}-rep-${listingGroupId(row)}`;
  return `${region}-listing-${[
    row.surveyDate,
    row.complex,
    row.dealType,
    row.supplyArea,
    row.price,
    row.building,
    row.floor,
    row.features,
  ]
    .map((value) => String(value ?? ""))
    .join("|")}`;
}

function encodeListingKey(row) {
  return encodeURIComponent(
    JSON.stringify({
      complex: row.complex,
      type: row.supplyArea,
      pyeong: row.pyeong,
      exclusiveArea: row.exclusiveArea,
      price: row.price,
      building: row.building,
      floor: row.floor,
      floorGroup: row.floorGroup,
    }),
  );
}

function decodeListingKey(value) {
  try {
    return JSON.parse(decodeURIComponent(value));
  } catch {
    return {};
  }
}

function loadSavedWork() {
  try {
    state.basket = JSON.parse(localStorage.getItem("hogaBasket") || "[]");
    state.contacts = JSON.parse(localStorage.getItem("hogaContacts") || "[]");
    if (!Array.isArray(state.basket) || !Array.isArray(state.contacts)
      || [...state.basket, ...state.contacts].some((item) => !item || typeof item !== "object" || Array.isArray(item))) throw new Error("Invalid saved work");
  } catch {
    state.basket = [];
    state.contacts = [];
    state.workReadError = true;
    alert("저장된 고객 자료를 읽지 못했습니다. 원본 저장값은 보존했습니다. 백업 파일을 확인해주세요.");
  }
}

function saveWork() {
  if (state.workReadError) {
    alert("기존 저장값 보호를 위해 저장을 중단했습니다. 현재 목록을 백업한 뒤 저장 자료를 확인해주세요.");
    return false;
  }
  try {
    const previous = { basket: localStorage.getItem("hogaBasket"), contacts: localStorage.getItem("hogaContacts") };
    if (!localStorage.getItem("hogaWorkRecovery")) localStorage.setItem("hogaWorkRecovery", JSON.stringify(previous));
    localStorage.setItem("hogaWorkPrevious", JSON.stringify(previous));
    localStorage.setItem("hogaContacts", JSON.stringify(state.contacts));
    localStorage.setItem("hogaBasket", JSON.stringify(state.basket));
    return true;
  } catch {
    alert("브라우저 저장 공간이 부족하거나 저장할 수 없습니다. 목록 백업을 먼저 진행해주세요.");
    return false;
  }
}

function snapshotSavedBrokers() {
  let changed = false;
  [...state.basket, ...state.contacts].forEach((item) => {
    if (Array.isArray(item.brokerOptions)) return;
    const options = getBrokerOptions(item);
    if (!options.length) return;
    item.brokerOptions = options;
    changed = true;
  });
  if (changed) saveWork();
}

function backupWork() {
  if (!confirm("백업 파일에는 모든 고객의 이름·전화번호·연락 메모가 포함됩니다. 이 컴퓨터에 저장할까요?")) return;
  const payload = { format: "hoga-work", version: 1, exportedAt: new Date().toISOString(), basket: state.basket, contacts: state.contacts };
  downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }), `호가앱_고객목록_백업_${new Date().toISOString().slice(0, 10)}.json`);
}

function validateWorkBackup(payload) {
  if (payload?.format !== "hoga-work" || payload.version !== 1 || !Array.isArray(payload.basket) || !Array.isArray(payload.contacts)) throw new Error("호가앱 목록 백업 파일이 아닙니다.");
  if (payload.basket.length + payload.contacts.length > 20000) throw new Error("백업 항목 수가 너무 많습니다.");
  const strings = ["id", "region", "surveyDate", "complex", "dealType", "supplyArea", "pyeongGroup", "building", "floor", "floorGroup", "features", "moveIn", "direction", "listingGroupId", "representativeListingId", "contactId", "customerName", "customerPhone", "brokerName", "savedAt", "status", "memo"];
  const numbers = ["exclusiveArea", "pyeong", "price", "monthlyRent", "convertedDeposit", "pricePerPyeong", "brokerCount"];
  strings.push("selectedMoveIn", "moveInBroker", "moveInListingId");
  const clean = (item, contact) => {
    if (!item || typeof item.id !== "string" || !item.id || typeof item.complex !== "string" || (contact && (typeof item.contactId !== "string" || !item.contactId || typeof item.customerName !== "string" || typeof item.customerPhone !== "string"))) throw new Error("고객 또는 매물 항목 형식이 올바르지 않습니다.");
    const result = {};
    strings.forEach((key) => {
      if (item[key] == null) return;
      if (!["string", "number"].includes(typeof item[key]) || String(item[key]).length > 10000) throw new Error("텍스트 항목이 올바르지 않습니다.");
      result[key] = String(item[key]);
    });
    numbers.forEach((key) => {
      if (item[key] == null) return;
      const value = toNumber(item[key]);
      if (value === null) throw new Error("금액 또는 면적 항목이 올바르지 않습니다.");
      result[key] = value;
    });
    const ids = (values) => {
      if (!Array.isArray(values) || values.some((id) => typeof id !== "string" || id.length > 200)) throw new Error("중개사 매물번호가 올바르지 않습니다.");
      return [...values];
    };
    const listings = (values) => {
      if (!Array.isArray(values)) throw new Error("중개사별 입주정보가 올바르지 않습니다.");
      return values.map((listing) => {
        if (!listing || typeof listing !== "object" || Array.isArray(listing)) throw new Error("중개사별 입주정보가 올바르지 않습니다.");
        const listingId = String(listing.listingId || "");
        const moveIn = String(listing.moveIn || "");
        const moveInCategory = String(listing.moveInCategory || "");
        if (!listingId || listingId.length > 200 || moveIn.length > 1000 || moveInCategory.length > 200) throw new Error("중개사별 입주정보가 올바르지 않습니다.");
        return { listingId, moveIn, moveInCategory };
      });
    };
    if (item.individualListingIds !== undefined) result.individualListingIds = ids(item.individualListingIds);
    if (item.individualListings !== undefined) result.individualListings = listings(item.individualListings);
    if (item.brokerOptions !== undefined) {
      if (!Array.isArray(item.brokerOptions)) throw new Error("중개사 목록이 올바르지 않습니다.");
      result.brokerOptions = item.brokerOptions.map((broker) => {
        if (!broker || typeof broker.brokerName !== "string" || broker.brokerName.length > 1000) throw new Error("중개사명이 올바르지 않습니다.");
        return {
          brokerName: broker.brokerName,
          individualListingIds: ids(broker.individualListingIds || []),
          individualListings: listings(broker.individualListings || []),
        };
      });
    }
    return result;
  };
  return { basket: payload.basket.map((item) => clean(item, false)), contacts: payload.contacts.map((item) => clean(item, true)) };
}

function mergeWorkBackup(payload) {
  const incoming = validateWorkBackup(payload);
  const basket = [...state.basket];
  const contacts = [...state.contacts];
  incoming.basket.forEach((item) => { if (!basket.some((saved) => saved.id === item.id)) basket.push(item); });
  incoming.contacts.forEach((item) => {
    if (contacts.some((saved) => saved.id === item.id && getCustomerKey(saved) === getCustomerKey(item))) return;
    let contactId = item.contactId;
    while (contacts.some((saved) => saved.contactId === contactId)) contactId += "-restored";
    contacts.push({ ...item, contactId });
  });
  return { basket, contacts };
}

async function restoreWorkFile(event) {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  try {
    if (file.size > 10 * 1024 * 1024) throw new Error("10MB 이하의 백업 파일만 복원할 수 있습니다.");
    const merged = mergeWorkBackup(JSON.parse(await file.text()));
    if (!confirm(`현재 목록은 유지하고 물건 ${merged.basket.length - state.basket.length}건, 연락 ${merged.contacts.length - state.contacts.length}건을 추가할까요? 동일 고객의 동일 매물은 기존 기록을 유지합니다.`)) return;
    const previous = { basket: state.basket, contacts: state.contacts };
    state.basket = merged.basket;
    state.contacts = merged.contacts;
    if (!saveWork()) {
      state.basket = previous.basket;
      state.contacts = previous.contacts;
      return;
    }
    renderWorkLists();
    renderListings();
  } catch (error) {
    alert(`복원하지 않았습니다. ${error.message}`);
  }
}

function addBasketItem(rowId) {
  const row = state.filtered.find((item) => getListingId(item) === rowId) || state.rows.find((item) => getListingId(item) === rowId);
  if (!row) return;
  if (state.basket.some((item) => item.id === rowId)) {
    removeBasketItem(rowId);
    return;
  }
  state.basket.unshift(toSavedListing(row));
  saveWork();
  renderListings();
  renderWorkLists();
}

function removeBasketItem(rowId) {
  state.basket = state.basket.filter((item) => item.id !== rowId);
  saveWork();
  renderListings();
  renderWorkLists();
}

function addContactDraft(rowId) {
  const item = state.basket.find((listing) => listing.id === rowId);
  const customerName = el.customerName?.value.trim() || "";
  const customerPhone = el.customerPhone?.value.trim() || "";
  if (!item) return;
  if (!customerName || !customerPhone) {
    alert("연락 리스트로 옮기기 전에 고객 이름과 핸드폰번호를 입력해주세요.");
    return;
  }
  if (state.contacts.some((contact) => contact.id === rowId && contact.customerName === customerName && contact.customerPhone === customerPhone)) return;
  const contact = {
    ...item,
    contactId: `${item.id}|${Date.now()}`,
    customerName,
    customerPhone,
    brokerName: "",
    individualListingIds: [],
    individualListings: [],
    savedAt: new Date().toLocaleString("ko-KR"),
    status: "미연락",
  };
  state.contacts.unshift(contact);
  saveWork();
  renderWorkLists();
}

function removeContactItem(contactId) {
  state.contacts = state.contacts.filter((item) => item.contactId !== contactId);
  saveWork();
  renderWorkLists();
}

function clearActiveContactGroup() {
  const activeContacts = getActiveContacts();
  if (!activeContacts.length) return;
  const groups = groupBy(activeContacts, getCustomerKey);
  const targetKey = groups.length <= 1 ? groups[0]?.[0] : state.selectedCustomerKey || groups[0]?.[0];
  if (!targetKey) return;
  const customer = activeContacts.find((item) => getCustomerKey(item) === targetKey);
  if (!confirm(`${customer?.customerName || "선택 고객"}님의 연락 리스트만 비울까요?`)) return;
  state.contacts = state.contacts.filter((item) => getCustomerKey(item) !== targetKey);
  if (!state.contacts.some((item) => getCustomerKey(item) === state.selectedCustomerKey)) {
    state.selectedCustomerKey = state.contacts.length ? getCustomerKey(state.contacts[0]) : "";
  }
  saveWork();
  renderWorkLists();
}

function updateContactBroker(contactId, brokerName) {
  const item = state.contacts.find((contact) => contact.contactId === contactId);
  if (!item) return;
  const broker = getBrokerOptions(item).find((option) => option.brokerName === brokerName);
  item.brokerName = brokerName;
  item.individualListingIds = broker?.individualListingIds || [];
  item.individualListings = broker?.individualListings || [];
  saveWork();
  renderWorkLists();
}

function updateContactCustomer(customerKey, field, value) {
  if (!["customerName", "customerPhone"].includes(field)) return;
  state.contacts
    .filter((item) => getCustomerKey(item) === customerKey)
    .forEach((item) => {
      item[field] = value.trim();
    });
  const updated = state.contacts.find((item) => item[field] === value.trim());
  state.selectedCustomerKey = updated ? getCustomerKey(updated) : "";
  saveWork();
  renderWorkLists();
}

function reorderContactItem(sourceId, targetId) {
  if (sourceId === targetId) return;
  const sourceIndex = state.contacts.findIndex((item) => item.contactId === sourceId);
  const targetIndex = state.contacts.findIndex((item) => item.contactId === targetId);
  if (sourceIndex === -1 || targetIndex === -1) return;

  const source = state.contacts[sourceIndex];
  const target = state.contacts[targetIndex];
  if (getCustomerKey(source) !== getCustomerKey(target)) return;

  const [moved] = state.contacts.splice(sourceIndex, 1);
  const nextTargetIndex = state.contacts.findIndex((item) => item.contactId === targetId);
  state.contacts.splice(nextTargetIndex, 0, moved);
  saveWork();
  renderWorkLists();
}

function toSavedListing(row) {
  return {
    id: getListingId(row),
    region: row.region || state.activeRegion,
    surveyDate: row.surveyDate,
    complex: row.complex,
    dealType: row.dealType,
    supplyArea: row.supplyArea,
    exclusiveArea: row.exclusiveArea,
    pyeong: row.pyeong,
    pyeongGroup: row.pyeongGroup,
    building: row.building,
    floor: row.floor,
    floorGroup: row.floorGroup,
    price: row.price,
    monthlyRent: row.monthlyRent,
    pricePerPyeong: row.pricePerPyeong,
    brokerCount: row.brokerCount,
    features: featureCaption(row) ? [featureCaption(row), row.features].join(" · ") : row.features,
    moveIn: row.moveIn,
    direction: row.direction,
    listingGroupId: listingGroupId(row),
    representativeListingId: row.representativeListingId,
    convertedDeposit: row.convertedDeposit,
    brokerOptions: getBrokerOptions(row),
    ...(moveInSelections.get(getListingId(row))?.surveyDate === row.surveyDate ? moveInSelections.get(getListingId(row)) : {}),
  };
}

function renderWorkLists() {
  const contacts = getActiveContacts();
  if (el.basketList) {
    el.basketList.innerHTML = state.basket.length
      ? state.basket.map(renderBasketItem).join("")
      : `<div class="empty compact">담아둔 매물이 없습니다.</div>`;
  }
  if (el.contactList) {
    el.contactList.innerHTML = contacts.length
      ? renderContactGroups(contacts)
      : `<div class="empty compact">저장된 연락 리스트가 없습니다.</div>`;
  }
}

function getActiveContacts() {
  return state.contacts;
}

function renderContactGroups(contacts = getActiveContacts()) {
  const groups = groupBy(contacts, getCustomerKey);
  if (groups.length === 1) {
    const [customerKey, items] = groups[0];
    state.selectedCustomerKey = customerKey;
    return renderContactGroup(customerKey, items, { showSelector: false });
  }

  if (!groups.some(([customerKey]) => customerKey === state.selectedCustomerKey)) {
    state.selectedCustomerKey = groups[0]?.[0] || "";
  }

  const selector = `
    <div class="customer-selector">
      ${groups
        .map(([customerKey, items]) => {
          const first = items[0] || {};
          const label = [first.customerName || "이름 없음", first.customerPhone].filter(Boolean).join(" · ");
          return `<button type="button" class="${customerKey === state.selectedCustomerKey ? "active" : ""}" data-select-customer="${escapeHtml(customerKey)}">
            <strong>${escapeHtml(label)}</strong>
            <span>${items.length.toLocaleString("ko-KR")}건</span>
          </button>`;
        })
        .join("")}
    </div>
  `;
  const selected = groups.find(([customerKey]) => customerKey === state.selectedCustomerKey) || groups[0];
  return selector + (selected ? renderContactGroup(selected[0], selected[1], { showSelector: true }) : "");
}

function renderContactGroup(customerKey, items, options = {}) {
  const first = items[0] || {};
  return `
    <section class="contact-group${options.showSelector ? " selected" : ""}">
      <div class="customer-head">
        <label>
          이름
          <input type="text" value="${escapeHtml(first.customerName || "")}" data-customer-key="${escapeHtml(customerKey)}" data-customer-field="customerName" />
        </label>
        <label>
          핸드폰
          <input type="text" value="${escapeHtml(first.customerPhone || "")}" data-customer-key="${escapeHtml(customerKey)}" data-customer-field="customerPhone" />
        </label>
        <span>${items.length.toLocaleString("ko-KR")}건</span>
      </div>
      <div class="work-list">${items.map(renderContactItem).join("")}</div>
    </section>
  `;
}

function renderBasketItem(item) {
  const customerName = el.customerName?.value.trim() || "";
  const customerPhone = el.customerPhone?.value.trim() || "";
  const inContacts =
    customerName &&
    customerPhone &&
    state.contacts.some((contact) => contact.id === item.id && contact.customerName === customerName && contact.customerPhone === customerPhone);
  return `
    <article class="work-item">
      <div>
        <strong>${escapeHtml(shortName(item.complex))}</strong>
        <p>${escapeHtml(formatListingLine(item))}</p>
        <small>${escapeHtml([item.region || "세종", item.direction, formatMoveIn(item.selectedMoveIn || item.moveIn), item.features].filter(Boolean).join(" · "))}</small>
        ${renderMoveInSource(item)}
      </div>
      <div class="work-controls">
        <button type="button" class="plan-button" data-save-contact="${escapeHtml(item.id)}" ${inContacts ? "disabled" : ""}>${inContacts ? "연락 리스트 담김" : "연락 리스트로"}</button>
        <button type="button" class="ghost-button" data-remove-basket="${escapeHtml(item.id)}">삭제</button>
      </div>
    </article>
  `;
}

function renderContactItem(item) {
  const brokers = getBrokerOptions(item);
  const brokerOptions = [`<option value="">중개사 선택</option>`]
    .concat(
      brokers.map(
        (broker) =>
          `<option value="${escapeHtml(broker.brokerName)}" ${broker.brokerName === item.brokerName ? "selected" : ""}>${escapeHtml(broker.brokerName)}${broker.individualListingIds?.length ? ` (${broker.individualListingIds.length})` : ""}</option>`,
      ),
    )
    .join("");
  return `
    <article class="work-item contact" data-contact-id="${escapeHtml(item.contactId)}">
      <div class="drag-handle" draggable="true" data-drag-contact="${escapeHtml(item.contactId)}" title="순서 이동">↕</div>
      <div>
        <strong>${escapeHtml(shortName(item.complex))}</strong>
        <p>${escapeHtml(formatListingLine(item))}</p>
        <small>${escapeHtml([item.region || "세종", `대표매물번호 ${item.representativeListingId || "-"}`, item.direction, formatMoveIn(getContactMoveIn(item)), item.savedAt].filter(Boolean).join(" · "))}</small>
        ${renderMoveInSource(item)}
      </div>
      <div class="work-controls">
        <select data-contact-broker="${escapeHtml(item.contactId)}" ${brokers.length ? "" : "disabled"}>${brokerOptions}</select>
        <div class="contact-meta">
        <select aria-label="연락 상태" data-contact-field="status" data-contact-id="${escapeHtml(item.contactId)}">${[...new Set(["미연락", "연락완료", "방문예정", "보류", "종료", item.status || "미연락"])].map((status) => `<option ${status === (item.status || "미연락") ? "selected" : ""}>${escapeHtml(status)}</option>`).join("")}</select>
        <button type="button" class="ghost-button" data-remove-contact="${escapeHtml(item.contactId)}">삭제</button>
        </div>
        <input type="text" aria-label="내부 연락 메모" placeholder="내부 연락 메모" maxlength="1000" data-contact-field="memo" data-contact-id="${escapeHtml(item.contactId)}" value="${escapeHtml(item.memo || "")}" />
      </div>
    </article>
  `;
}

function getBrokerOptions(item) {
  const dataset = state.datasets[item.region || "세종"];
  const archived = dataset?.meta?.personal && item.surveyDate && item.surveyDate !== dataset.meta.week;
  const source = item.brokerOptions ?? (archived ? [] : dataset?.brokerMap?.[listingGroupId(item)]) ?? [];
  const options = source.map(normalizeBrokerOption);
  if (item.brokerName && !options.some((broker) => broker.brokerName === item.brokerName)) {
    options.push(normalizeBrokerOption({
      brokerName: item.brokerName,
      individualListingIds: item.individualListingIds,
      individualListings: item.individualListings,
    }));
  }
  return options;
}

function normalizeBrokerMap(source) {
  return Object.fromEntries(
    Object.entries(source || {}).map(([representativeId, brokers]) => [
      normalizeListingId(representativeId),
      Array.isArray(brokers) ? brokers.map(normalizeBrokerOption) : [],
    ]),
  );
}

function normalizeBrokerOption(broker = {}) {
  const individualListingIds = [...new Set((broker.individualListingIds || []).map(normalizeListingId).filter(Boolean))];
  const individualListings = Array.isArray(broker.individualListings)
    ? broker.individualListings
        .map((listing) => ({
          listingId: normalizeListingId(listing?.listingId),
          offer: String(listing?.offer || ""),
          previousMoveIn: String(listing?.previousMoveIn || ""),
          previousDate: String(listing?.previousDate || ""),
          moveIn: String(listing?.moveIn || "").trim(),
          moveInCategory: String(listing?.moveInCategory || "").trim(),
        }))
        .filter((listing) => listing.listingId)
    : [];
  individualListings.forEach((listing) => {
    if (!individualListingIds.includes(listing.listingId)) individualListingIds.push(listing.listingId);
  });
  return { brokerName: String(broker.brokerName || "").trim(), individualListingIds, individualListings };
}

function getContactMoveIn(item) {
  if (item.selectedMoveIn) return item.selectedMoveIn;
  if (!item.brokerName) return item.moveIn;
  const broker = getBrokerOptions(item).find((option) => option.brokerName === item.brokerName);
  const listings = broker?.individualListings?.length ? broker.individualListings : item.individualListings || [];
  const known = listings.filter((listing) => listing.moveIn);
  if (known.length < listings.length) return "";
  if (!known.length) return item.moveIn;
  const unique = [...new Set(known.map((listing) => listing.moveIn))];
  if (unique.length === 1) return unique[0];
  return known.map((listing) => `${listing.listingId}: ${listing.moveIn}`).join(" / ");
}

function getCustomerKey(item) {
  return `${item.customerName || "미지정"}|${item.customerPhone || ""}`;
}

function exportContacts() {
  const contacts = getVisibleCustomerContacts();
  if (!contacts.length) return;
  if (contacts.some((item) => !item.brokerName)) {
    alert("연락 리스트의 중개사를 모두 선택한 뒤 엑셀 저장을 눌러주세요.");
    return;
  }
  const headers = [
    "고객명",
    "핸드폰",
    "상태",
    "선택 중개사",
    "선택중개사매물번호",
    "관련 매물번호",
    "지역",
    "단지",
    "거래",
    "호가",
    "월세",
    "타입",
    "평형",
    "동",
    "층",
    "방향",
    "입주가능일",
    "매물특징",
    "저장일시",
    "내부 연락 메모",
  ];
  const excelTextColumns = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
  const rows = contacts.map((item) => [
    item.customerName || "",
    item.customerPhone || "",
    item.status || "미연락",
    item.brokerName || "",
    (item.individualListingIds || []).join(", "),
    relatedListingIds(item).join(", "),
    item.region || "세종",
    shortName(item.complex),
    item.dealType || "",
    formatPrice(item.price),
    item.dealType === "월세" && Number.isFinite(item.monthlyRent) ? formatPrice(item.monthlyRent) : "",
    item.supplyArea || "",
    item.pyeong ? `${formatPlainNumber(item.pyeong)}평` : "",
    item.building || "",
    item.floor || "",
    item.direction || "",
    formatMoveIn(getContactMoveIn(item)),
    item.features || "",
    item.savedAt || "",
    item.memo || "",
  ]);
  const html = `
    <html>
      <head>
        <meta charset="UTF-8" />
        <style>
          .text-cell { mso-number-format:"\\@"; }
        </style>
      </head>
      <body>
        <table border="1">
          <thead><tr>${headers.map((header) => `<th>${escapeHtml(header)}</th>`).join("")}</tr></thead>
          <tbody>${rows
            .map((row) => `<tr>${row.map((value, index) => `<td${excelTextColumns.has(index) ? ` class="text-cell" style='mso-number-format:"\\@"'` : ""}>${escapeHtml(value)}</td>`).join("")}</tr>`)
            .join("")}</tbody>
        </table>
      </body>
    </html>
  `;
  const blob = new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  const customerName = sanitizeFilename(contacts[0]?.customerName || "고객");
  link.download = `연락리스트_${customerName}_${new Date().toISOString().slice(0, 10)}.xls`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function relatedListingIds(item) {
  const ids = new Set();
  if (item.representativeListingId) ids.add(item.representativeListingId);
  (item.individualListingIds || []).forEach((id) => ids.add(id));
  getBrokerOptions(item).forEach((broker) => {
    (broker.individualListingIds || []).forEach((id) => ids.add(id));
  });
  return [...ids].filter(Boolean);
}

async function exportCustomerDocx() {
  const contacts = getVisibleCustomerContacts();
  if (!contacts.length) return;
  if (!window.docx) {
    alert("워드 파일 생성 모듈을 불러오지 못했습니다. 페이지를 새로고침한 뒤 다시 시도해주세요.");
    return;
  }

  const {
    AlignmentType,
    BorderStyle,
    Document,
    HeadingLevel,
    ImageRun,
    Packer,
    PageBreak,
    Paragraph,
    Table,
    TableCell,
    TableLayoutType,
    TableRow,
    TextRun,
    VerticalAlign,
    WidthType,
  } = window.docx;

  const first = contacts[0];
  const customerName = first.customerName || "고객";
  const customerPhone = first.customerPhone || "";
  const reportDate = new Date().toLocaleDateString("ko-KR");
  const headerImage = await imageToDataUrl("./assets/report-header.png");
  const children = [];
  const reportFont = "페이퍼로지 8 ExtraBold";

  const text = (value, options = {}) => new TextRun({ text: String(value ?? ""), font: reportFont, ...options });
  const paragraph = (value, options = {}) =>
    new Paragraph({
      children: Array.isArray(value) ? value : [text(value, options.textOptions || {})],
      spacing: options.spacing || { after: 120 },
      alignment: options.alignment,
      heading: options.heading,
      border: options.border,
    });
  const cell = (content, options = {}) =>
    new TableCell({
      width: options.width ? { size: options.width, type: WidthType.DXA } : undefined,
      shading: options.shading ? { fill: options.shading } : undefined,
      verticalAlign: VerticalAlign.CENTER,
      margins: options.margins || { top: 120, bottom: 120, left: 120, right: 120 },
      children: Array.isArray(content) ? content : [paragraph(content, { spacing: { after: 0 }, textOptions: options.textOptions || {} })],
    });
  const table = (rows, widths, options = {}) =>
    new Table({
      width: { size: options.width || 9360, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      rows: rows.map(
        (row) =>
          new TableRow({
            children: row.map((item, index) =>
              cell(item.value ?? item, {
                width: widths[index],
                shading: item.header ? "F8FAFC" : item.summary ? "FFF8DF" : undefined,
                textOptions: {
                  ...(options.cellTextOptions || {}),
                  ...(item.header ? { bold: true, color: "334155", ...(options.headerTextOptions || {}) } : {}),
                  ...(item.bold ? { bold: true } : {}),
                  ...(item.textOptions || {}),
                },
                margins: options.cellMargins,
              }),
            ),
          }),
      ),
    });
  const image = (dataUrl, width, height) =>
    new ImageRun({
      data: dataUrlToUint8Array(dataUrl),
      type: "png",
      transformation: { width, height },
    });

  if (headerImage) {
    children.push(
      new Paragraph({
        children: [image(headerImage, 704, 233)],
        spacing: { after: 180 },
      }),
    );
  }

  children.push(
    table(
      [
        [{ value: "고객명", header: true }, `${customerName}${customerPhone ? ` / ${customerPhone}` : ""}`, { value: "제안 매물", header: true }, `${contacts.length.toLocaleString("ko-KR")}건`],
        [{ value: "작성일", header: true }, reportDate, { value: "거래유형", header: true }, formatDealSummary(contacts)],
      ],
      [1500, 3600, 1500, 2760],
    ),
    paragraph("선택 조건별 호가 추이", {
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 220, after: 120 },
      border: { bottom: { color: "235A8F", space: 3, style: BorderStyle.SINGLE, size: 12 } },
    }),
  );

  const trendCharts = await getCustomerTrendChartImages(contacts);
  if (trendCharts.length) {
    trendCharts.forEach((chart, index) => {
      children.push(
        paragraph(chart.title, { spacing: { before: index ? 240 : 80, after: 60 }, textOptions: { bold: true, size: 22 } }),
        new Paragraph({ children: [image(chart.image, 600, 189)], spacing: { after: 40 } }),
        paragraph(chart.note, { spacing: { after: index < trendCharts.length - 1 ? 220 : 140 }, textOptions: { size: 17, color: "64748B" } }),
      );
    });
  } else {
    children.push(paragraph("표시할 추이 조건이 없습니다.", { textOptions: { color: "64748B" } }));
  }

  children.push(
    paragraph("제안 매물 요약", {
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 200, after: 120 },
      border: { bottom: { color: "235A8F", space: 3, style: BorderStyle.SINGLE, size: 12 } },
    }),
    table(
      [
        [
          { value: "단지", header: true, summary: true },
          { value: "거래", header: true, summary: true },
          { value: "호가\n(단위: 만원)", header: true, summary: true },
          { value: "타입/평형", header: true, summary: true },
          { value: "동/층", header: true, summary: true },
          { value: "입주가능일", header: true, summary: true },
        ],
        ...contacts.map((item) => [
          shortName(item.complex),
          item.dealType || "-",
          { value: formatReportPrice(item), bold: true },
          formatAreaDetail(item),
          [item.building, item.floor].filter(Boolean).join(" ") || "-",
          formatMoveIn(getCustomerMoveIn(item)),
        ]),
      ],
      [1700, 800, 1100, 2916, 1701, 2268],
      {
        width: 10485,
        cellTextOptions: { size: 16 },
        headerTextOptions: { size: 16 },
        cellMargins: { top: 95, bottom: 95, left: 95, right: 95 },
      },
    ),
    paragraph("※ 본 보고서는 참고용 자료이며, 실제 계약 시 조건은 변동될 수 있습니다.", {
      spacing: { before: 160, after: 120 },
      textOptions: { size: 17, color: "64748B" },
    }),
    new Paragraph({ children: [new PageBreak()] }),
  );

  for (const [index, item] of contacts.entries()) {
    children.push(
      paragraph(`${index + 1}. ${shortName(item.complex)}`, {
        heading: HeadingLevel.HEADING_2,
        spacing: { before: index ? 200 : 0, after: 100 },
        border: { bottom: { color: "235A8F", space: 3, style: BorderStyle.SINGLE, size: 10 } },
      }),
      table(
        [
          [{ value: "거래", header: true }, item.dealType || "-", { value: "호가(단위: 만원)", header: true }, formatReportPrice(item)],
          [{ value: "타입/평형", header: true }, formatAreaDetail(item), { value: "동/층", header: true }, [item.building, item.floor].filter(Boolean).join(" ") || "-"],
          [{ value: "방향", header: true }, item.direction || "-", { value: "입주가능일", header: true }, formatMoveIn(getCustomerMoveIn(item))],
        ],
        [1300, 3380, 1600, 3080],
      ),
      paragraph(item.features || "특징 정보 없음", { spacing: { before: 80, after: 140 } }),
    );

    const plan = state.floorplans[getFloorplanKey(item)];
    if (plan?.images?.length) {
      for (const [imageIndex, src] of plan.images.entries()) {
        const planImage = await imageToDataUrl(src);
        if (!planImage) continue;
        if (plan.images.length > 1) {
          children.push(paragraph(plan.imageLabels?.[imageIndex] || `${imageIndex + 1}F`, { textOptions: { bold: true, color: "235A8F" } }));
        }
        children.push(new Paragraph({ children: [image(planImage, 520, 360)], spacing: { after: 160 }, alignment: AlignmentType.CENTER }));
      }
    }
  }

  const doc = new Document({
    creator: "산울파트너스",
    title: "고객 제안 매물 보고서",
    styles: {
      default: { document: { run: { font: reportFont, size: 20 } } },
    },
    sections: [
      {
        properties: {
          page: {
            margin: { top: 720, right: 720, bottom: 720, left: 720 },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  downloadBlob(blob, `고객제안매물_${safeFilename(customerName)}_${new Date().toISOString().slice(0, 10)}.docx`);
}

async function exportCustomerWord() {
  const contacts = getVisibleCustomerContacts();
  if (!contacts.length) return;

  const first = contacts[0];
  const customerName = first.customerName || "고객";
  const customerPhone = first.customerPhone || "";
  const reportDate = new Date().toLocaleDateString("ko-KR");
  const headerImage = await imageToDataUrl("./assets/report-header.png");
  const dealSummary = formatDealSummary(contacts);
  const trendSections = await renderCustomerTrendSections(contacts);
  const summaryTable = renderCustomerSummaryTable(contacts);
  const cards = await Promise.all(contacts.map(renderCustomerDocListing));
  const html = `
    <html>
      <head>
        <meta charset="UTF-8" />
        <style>
          body { font-family: "Malgun Gothic", Arial, sans-serif; color: #111827; line-height: 1.45; }
          h1 { margin: 0 0 6px; font-size: 24px; }
          h2 { margin: 20px 0 8px; font-size: 18px; border-bottom: 2px solid #235a8f; padding-bottom: 5px; }
          h3 { margin: 16px 0 8px; font-size: 15px; }
          .cover { page-break-after: always; }
          .cover-header { width: 100%; margin: 0 0 18px; }
          .cover-header img { display: block; width: 16cm; height: 5.3cm; border: 0; }
          .meta-grid { width: 100%; border-collapse: collapse; margin: 8px 0 18px; }
          .meta-grid th, .meta-grid td { border: 1px solid #d9e2ec; padding: 8px 10px; font-size: 12px; }
          .meta-grid th { width: 120px; background: #f8fafc; color: #334155; }
          .report-section { margin: 18px 0 20px; }
          .chart-box { margin: 10px 0 14px; padding: 10px; border: 1px solid #d9e2ec; page-break-inside: avoid; }
          .chart-image { display: block; width: 15.87cm; height: 5cm; border: 0; }
          .chart-title { margin: 0 0 6px; font-weight: 800; color: #111827; }
          .chart-note { margin: 4px 0 0; color: #64748b; font-size: 11px; }
          .summary-table th, .summary-table td { font-size: 11px; padding: 5px 6px; }
          .summary-table th { background: #fff8df; text-align: center; }
          .summary-table td { text-align: center; }
          .summary-table .left { text-align: left; }
          .meta { margin-bottom: 16px; color: #4b5563; }
          .listing { page-break-inside: avoid; margin: 0 0 18px; padding: 12px; border: 1px solid #d9e2ec; }
          table { width: 100%; border-collapse: collapse; margin: 6px 0 8px; }
          th, td { border: 1px solid #d9e2ec; padding: 4px 7px; font-size: 12px; line-height: 1.25; text-align: left; vertical-align: middle; }
          th { width: 110px; background: #f1f5f9; }
          .features { margin: 8px 0 12px; line-height: 1.45; }
          .plans { display: block; }
          .plan { margin: 8px 0 16px; }
          .plan-title { margin: 0 0 6px; font-weight: 700; color: #235a8f; }
          img { max-width: 620px; width: auto; height: auto; border: 1px solid #d9e2ec; }
        </style>
      </head>
      <body>
        <section class="cover">
          <div class="cover-header">${headerImage ? `<img src="${headerImage}" width="605" height="200" style="width:16cm;height:5.3cm;border:0;" alt="산울파트너스 고객 제안 매물 보고서" />` : ""}</div>
          <table class="meta-grid">
            <tr><th>고객명</th><td>${escapeHtml(customerName)}${customerPhone ? ` / ${escapeHtml(customerPhone)}` : ""}</td><th>제안 매물</th><td>${contacts.length.toLocaleString("ko-KR")}건</td></tr>
            <tr><th>작성일</th><td>${escapeHtml(reportDate)}</td><th>거래유형</th><td>${escapeHtml(dealSummary)}</td></tr>
          </table>
          <div class="report-section">
            <h2>선택 조건별 호가 추이</h2>
            ${trendSections}
          </div>
          <div class="report-section">
            <h2>제안 매물 요약</h2>
            ${summaryTable}
          </div>
          <p class="chart-note">※ 본 보고서는 참고용 자료이며, 실제 계약 시 조건은 변동될 수 있습니다.</p>
        </section>
        ${cards.join("")}
      </body>
    </html>
  `;
  downloadHtmlFile(html, `고객제안매물_${safeFilename(customerName)}_${new Date().toISOString().slice(0, 10)}.doc`, "application/msword;charset=utf-8");
}

function formatDealSummary(items) {
  const order = ["매매", "전세", "월세"];
  const deals = [...new Set(items.map((item) => item.dealType).filter(Boolean))];
  return deals.sort((a, b) => order.indexOf(a) - order.indexOf(b)).join(" · ") || "-";
}

function renderCustomerSummaryTable(items) {
  return `
    <table class="summary-table">
      <thead>
        <tr>
          <th>단지</th>
          <th>거래</th>
          <th>호가<br />(단위 : 만원)</th>
          <th>타입/평형</th>
          <th>동/층</th>
          <th>입주가능일</th>
        </tr>
      </thead>
      <tbody>
        ${items
          .map(
            (item) => `
              <tr>
                <td class="left">${escapeHtml(shortName(item.complex))}</td>
                <td>${escapeHtml(item.dealType || "-")}</td>
                <td><strong>${escapeHtml(formatReportPrice(item))}</strong></td>
                <td>${escapeHtml(formatAreaDetail(item))}</td>
                <td>${escapeHtml([item.building, item.floor].filter(Boolean).join(" ") || "-")}</td>
                <td>${escapeHtml(formatMoveIn(getCustomerMoveIn(item)))}</td>
              </tr>
            `,
          )
          .join("")}
      </tbody>
    </table>
  `;
}

function formatReportPrice(item) {
  const price = formatPrice(item.price);
  if (item.dealType === "월세" && Number.isFinite(item.monthlyRent)) return `${price} / 월 ${formatPrice(item.monthlyRent)}`;
  return price;
}

async function renderCustomerTrendSections(items) {
  const selected = getCustomerTrendGroups(items);

  if (!selected.length) return `<p class="chart-note">표시할 추이 조건이 없습니다.</p>`;
  const charts = await Promise.all(selected.map(renderCustomerTrendChart));

  return `
    ${charts.join("")}
  `;
}

function getCustomerTrendGroups(items) {
  return groupBy(items, (item) => JSON.stringify([item.region || "세종", item.complex || "-", item.dealType || "-", getReportPyeongGroup(item)]))
    .map(([key, rows]) => {
      const [region, complex, dealType, pyeongGroup] = JSON.parse(key);
      return { region, complex, dealType, pyeongGroup, count: rows.length };
    })
    .sort(
      (a, b) =>
        String(a.region).localeCompare(String(b.region), "ko") ||
        String(a.complex).localeCompare(String(b.complex), "ko") ||
        String(a.dealType).localeCompare(String(b.dealType), "ko") ||
        groupOrder(a.pyeongGroup) - groupOrder(b.pyeongGroup) ||
        b.count - a.count,
    );
}

function getCustomerTrendRows(group) {
  const rows = state.datasets[group.region]?.rows || [];
  return rows.filter(
    (row) => row.complex === group.complex && row.dealType === group.dealType && getReportPyeongGroup(row) === group.pyeongGroup,
  );
}

function getCustomerTrendTitle(group) {
  return `${group.region} · ${shortName(group.complex)} · ${group.dealType} · ${group.pyeongGroup} ${group.dealType === "월세" ? "환산가" : "호가"} 추이`;
}

function getReportPyeongGroup(item) {
  if (item.pyeongGroup) return item.pyeongGroup;
  if (!Number.isFinite(item.pyeong)) return "기타";
  if (item.pyeong < 20) return "10평대";
  if (item.pyeong < 30) return "20평대";
  if (item.pyeong < 40) return "30평대";
  if (item.pyeong < 50) return "40평대";
  return "50평대";
}

function getCustomerTrendLabelIndices(length, chartWidth) {
  const count = Math.min(length, Math.max(2, Math.floor(chartWidth / 82) + 1));
  return new Set(Array.from({ length: count }, (_, index) =>
    Math.round(index * (length - 1) / Math.max(count - 1, 1))));
}

async function renderCustomerTrendChart(group) {
  const rows = getCustomerTrendRows(group);
  const grouped = groupBy(rows, "surveyDate")
    .map(([date, weekRows]) => {
      const prices = weekRows.map((row) => analysisPriceForDeal(row, group.dealType)).filter(Number.isFinite);
      return {
        date,
        count: weekRows.length,
        avgPrice: prices.length ? avg(prices) : null,
        minPrice: prices.length ? Math.min(...prices) : null,
      };
    })
    .filter((item) => Number.isFinite(item.avgPrice) && Number.isFinite(item.minPrice))
    .sort((a, b) => parseKoreanWeek(a.date) - parseKoreanWeek(b.date));

  if (grouped.length < 2) {
    return `
      <div class="chart-box">
        <p class="chart-title">${escapeHtml(getCustomerTrendTitle(group))}</p>
        <p class="chart-note">2개 이상 주차의 데이터가 없어 추이 그래프를 표시하지 않았습니다.</p>
      </div>
    `;
  }

  const width = 660;
  const height = 210;
  const pad = { top: 22, right: 24, bottom: 46, left: 64 };
  const chartW = width - pad.left - pad.right;
  const chartH = height - pad.top - pad.bottom;
  const prices = grouped.flatMap((item) => [item.avgPrice, item.minPrice]);
  const minPrice = Math.min(...prices) * 0.96;
  const maxPrice = Math.max(...prices) * 1.04;
  const maxCount = Math.max(...grouped.map((item) => item.count), 1);
  const step = chartW / Math.max(grouped.length - 1, 1);
  const barW = Math.min(26, step * 0.42);
  const x = (index) => pad.left + index * step;
  const yPrice = (value) => pad.top + ((maxPrice - value) / (maxPrice - minPrice || 1)) * chartH;
  const yCount = (value) => pad.top + chartH - (value / maxCount) * (chartH * 0.32);
  const avgPoints = grouped.map((item, index) => `${x(index)},${yPrice(item.avgPrice)}`).join(" ");
  const minPoints = grouped.map((item, index) => `${x(index)},${yPrice(item.minPrice)}`).join(" ");
  const ticks = [0, 0.5, 1].map((ratio) => maxPrice - (maxPrice - minPrice) * ratio);
  const lastIndex = grouped.length - 1;
  const lastItem = grouped[lastIndex];
  const title = getCustomerTrendTitle(group);
  const labelIndices = getCustomerTrendLabelIndices(grouped.length, chartW);
  const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
        ${ticks
          .map((tick) => {
            const y = yPrice(tick);
            return `<line x1="${pad.left}" y1="${y}" x2="${width - pad.right}" y2="${y}" stroke="#edf1f5" stroke-width="1"></line>
              <text x="${pad.left - 10}" y="${y + 4}" text-anchor="end" font-size="10" font-weight="700" fill="#64748b">${formatPrice(tick)}</text>`;
          })
          .join("")}
        <line x1="${pad.left}" y1="${pad.top + chartH}" x2="${width - pad.right}" y2="${pad.top + chartH}" stroke="#d8e0e7" stroke-width="1"></line>
        ${grouped
          .map((item, index) => {
            const barHeight = pad.top + chartH - yCount(item.count);
            return `<rect x="${x(index) - barW / 2}" y="${yCount(item.count)}" width="${barW}" height="${barHeight}" rx="3" fill="#c7dedf"></rect>
              ${labelIndices.has(index) ? `<text x="${x(index)}" y="${height - 26}" text-anchor="middle" font-size="10" font-weight="700" fill="#64748b">${escapeHtml(shortWeek(item.date))}</text>
              <text x="${x(index)}" y="${height - 10}" text-anchor="middle" font-size="10" font-weight="700" fill="#64748b">${item.count.toLocaleString("ko-KR")}건</text>` : ""}`;
          })
          .join("")}
        <polyline points="${minPoints}" fill="none" stroke="#b77916" stroke-width="2" stroke-dasharray="5 5"></polyline>
        <polyline points="${avgPoints}" fill="none" stroke="#245f98" stroke-width="2.4"></polyline>
        ${grouped
          .map(
            (item, index) => `<circle cx="${x(index)}" cy="${yPrice(item.minPrice)}" r="3" fill="#b77916"></circle>
              <circle cx="${x(index)}" cy="${yPrice(item.avgPrice)}" r="4" fill="#245f98"></circle>
              ${labelIndices.has(index) ? `<text x="${x(index)}" y="${yPrice(item.avgPrice) - 7}" text-anchor="${index === 0 ? "start" : index === lastIndex ? "end" : "middle"}" font-size="10" font-weight="800" fill="#111827">${formatPrice(item.avgPrice)}</text>` : ""}`,
          )
          .join("")}
        <text x="${x(lastIndex)}" y="${yPrice(lastItem.minPrice) + 14}" text-anchor="end" font-size="10" font-weight="800" fill="#b77916">${formatPrice(lastItem.minPrice)}</text>
      </svg>`;
  const chartImage = await svgToPngDataUrl(svg, width, height);

  return `
    <div class="chart-box">
      <p class="chart-title">${escapeHtml(title)}</p>
      ${chartImage ? `<img class="chart-image" src="${chartImage}" width="600" height="189" style="width:15.87cm;height:5cm;border:0;" alt="${escapeHtml(title)}" />` : svg}
      <p class="chart-note">파란선: 평균 ${group.dealType === "월세" ? "환산가" : "호가"} · 점선: 최저 ${group.dealType === "월세" ? "환산가" : "호가"} · 막대: 매물 수</p>
      ${grouped.length > labelIndices.size ? `<p class="chart-note">전체 ${grouped.length}개 조사 주차 반영 · 숫자와 주차는 간격을 두고 표시 (금액: 만원)</p>` : ""}
      ${group.dealType === "월세" ? `<p class="chart-note">환산보증금 : 월세 1만원 당 보증금 200만원 (연6% 전월세 전환율 가정)</p>` : ""}
    </div>
  `;
}

function svgToPngDataUrl(svg, width, height) {
  return new Promise((resolve) => {
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => {
      try {
        const scale = 2;
        const canvas = document.createElement("canvas");
        canvas.width = width * scale;
        canvas.height = height * scale;
        const context = canvas.getContext("2d");
        context.scale(scale, scale);
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, width, height);
        context.drawImage(image, 0, 0, width, height);
        resolve(canvas.toDataURL("image/png"));
      } catch {
        resolve("");
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      resolve("");
    };
    image.src = url;
  });
}

async function getCustomerTrendChartImages(items) {
  const groups = getCustomerTrendGroups(items);
  const charts = await Promise.all(groups.map(renderCustomerTrendChartImage));
  return charts.filter((chart) => chart?.image);
}

async function renderCustomerTrendChartImage(group) {
  const rows = getCustomerTrendRows(group);
  const grouped = groupBy(rows, "surveyDate")
    .map(([date, weekRows]) => {
      const prices = weekRows.map((row) => analysisPriceForDeal(row, group.dealType)).filter(Number.isFinite);
      return {
        date,
        count: weekRows.length,
        avgPrice: prices.length ? avg(prices) : null,
        minPrice: prices.length ? Math.min(...prices) : null,
      };
    })
    .filter((item) => Number.isFinite(item.avgPrice) && Number.isFinite(item.minPrice))
    .sort((a, b) => parseKoreanWeek(a.date) - parseKoreanWeek(b.date));

  if (grouped.length < 2) return null;

  const width = 660;
  const height = 210;
  const pad = { top: 22, right: 24, bottom: 46, left: 64 };
  const chartW = width - pad.left - pad.right;
  const chartH = height - pad.top - pad.bottom;
  const prices = grouped.flatMap((item) => [item.avgPrice, item.minPrice]);
  const minPrice = Math.min(...prices) * 0.96;
  const maxPrice = Math.max(...prices) * 1.04;
  const maxCount = Math.max(...grouped.map((item) => item.count), 1);
  const step = chartW / Math.max(grouped.length - 1, 1);
  const barW = Math.min(26, step * 0.42);
  const x = (index) => pad.left + index * step;
  const yPrice = (value) => pad.top + ((maxPrice - value) / (maxPrice - minPrice || 1)) * chartH;
  const yCount = (value) => pad.top + chartH - (value / maxCount) * (chartH * 0.32);
  const avgPoints = grouped.map((item, index) => `${x(index)},${yPrice(item.avgPrice)}`).join(" ");
  const minPoints = grouped.map((item, index) => `${x(index)},${yPrice(item.minPrice)}`).join(" ");
  const ticks = [0, 0.5, 1].map((ratio) => maxPrice - (maxPrice - minPrice) * ratio);
  const lastIndex = grouped.length - 1;
  const lastItem = grouped[lastIndex];
  const title = getCustomerTrendTitle(group);
  const labelIndices = getCustomerTrendLabelIndices(grouped.length, chartW);
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <rect width="${width}" height="${height}" fill="#ffffff"></rect>
      ${ticks
        .map((tick) => {
          const y = yPrice(tick);
          return `<line x1="${pad.left}" y1="${y}" x2="${width - pad.right}" y2="${y}" stroke="#edf1f5" stroke-width="1"></line>
            <text x="${pad.left - 10}" y="${y + 4}" text-anchor="end" font-size="10" font-weight="700" fill="#64748b">${formatPrice(tick)}</text>`;
        })
        .join("")}
      <line x1="${pad.left}" y1="${pad.top + chartH}" x2="${width - pad.right}" y2="${pad.top + chartH}" stroke="#d8e0e7" stroke-width="1"></line>
      ${grouped
        .map((item, index) => {
          const barHeight = pad.top + chartH - yCount(item.count);
          return `<rect x="${x(index) - barW / 2}" y="${yCount(item.count)}" width="${barW}" height="${barHeight}" rx="3" fill="#c7dedf"></rect>
            ${labelIndices.has(index) ? `<text x="${x(index)}" y="${height - 26}" text-anchor="middle" font-size="10" font-weight="700" fill="#64748b">${escapeHtml(shortWeek(item.date))}</text>
            <text x="${x(index)}" y="${height - 10}" text-anchor="middle" font-size="10" font-weight="700" fill="#64748b">${item.count.toLocaleString("ko-KR")}건</text>` : ""}`;
        })
        .join("")}
      <polyline points="${minPoints}" fill="none" stroke="#b77916" stroke-width="2" stroke-dasharray="5 5"></polyline>
      <polyline points="${avgPoints}" fill="none" stroke="#245f98" stroke-width="2.4"></polyline>
      ${grouped
        .map(
          (item, index) => `<circle cx="${x(index)}" cy="${yPrice(item.minPrice)}" r="3" fill="#b77916"></circle>
            <circle cx="${x(index)}" cy="${yPrice(item.avgPrice)}" r="4" fill="#245f98"></circle>
            ${labelIndices.has(index) ? `<text x="${x(index)}" y="${yPrice(item.avgPrice) - 7}" text-anchor="${index === 0 ? "start" : index === lastIndex ? "end" : "middle"}" font-size="10" font-weight="800" fill="#111827">${formatPrice(item.avgPrice)}</text>` : ""}`,
        )
        .join("")}
      <text x="${x(lastIndex)}" y="${yPrice(lastItem.minPrice) + 14}" text-anchor="end" font-size="10" font-weight="800" fill="#b77916">${formatPrice(lastItem.minPrice)}</text>
    </svg>`;

  return {
    title,
    image: await svgToPngDataUrl(svg, width, height),
    note: `파란선: 평균 ${group.dealType === "월세" ? "환산가" : "호가"} · 점선: 최저 ${group.dealType === "월세" ? "환산가" : "호가"} · 막대: 매물 수 (금액: 만원)${grouped.length > labelIndices.size ? `\n전체 ${grouped.length}개 조사 주차 반영 · 숫자와 주차는 간격을 두고 표시` : ""}`,
  };
}

function getVisibleCustomerContacts() {
  const contacts = getActiveContacts();
  const groups = groupBy(contacts, getCustomerKey);
  if (groups.length <= 1) return contacts;
  const selected = groups.find(([customerKey]) => customerKey === state.selectedCustomerKey) || groups[0];
  return selected?.[1] || [];
}

async function renderCustomerDocListing(item, index) {
  const plan = state.floorplans[getFloorplanKey(item)];
  const planImages = plan ? (await Promise.all(plan.images.map((src) => imageToDataUrl(src)))).filter(Boolean) : [];
  return `
    <section class="listing">
      <h2>${index + 1}. ${escapeHtml(shortName(item.complex))}</h2>
      <table>
        <tr><th>거래</th><td>${escapeHtml(item.dealType || "-")}</td><th>호가(단위 : 만원)</th><td>${escapeHtml(formatPrice(item.price))}${item.dealType === "월세" && Number.isFinite(item.monthlyRent) ? ` / 월 ${escapeHtml(formatPrice(item.monthlyRent))}` : ""}</td></tr>
        <tr><th>타입/평형</th><td>${escapeHtml(formatAreaDetail(item))}</td><th>동/층</th><td>${escapeHtml([item.building, item.floor].filter(Boolean).join(" ") || "-")}</td></tr>
        <tr><th>방향</th><td>${escapeHtml(item.direction || "-")}</td><th>입주가능일</th><td>${escapeHtml(formatMoveIn(getCustomerMoveIn(item)))}</td></tr>
      </table>
      <div class="features">${featureCaption(row) ? `<small>${escapeHtml(featureCaption(row))}</small>` : ""}${escapeHtml(item.features || "특징 정보 없음")}</div>
      ${
        planImages.length
          ? `<div class="plans">${planImages
              .map(
                (src, imageIndex) => `
                  <div class="plan">
                    ${planImages.length > 1 ? `<p class="plan-title">${escapeHtml(plan.imageLabels?.[imageIndex] || `${imageIndex + 1}F`)}</p>` : ""}
                    <img src="${src}" alt="${escapeHtml(item.supplyArea || "")} 도면" />
                  </div>
                `,
              )
              .join("")}</div>`
          : ""
      }
    </section>
  `;
}

async function imageToDataUrl(src) {
  try {
    const response = await fetch(src);
    if (!response.ok) return "";
    const blob = await response.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result || "");
      reader.onerror = () => resolve("");
      reader.readAsDataURL(blob);
    });
  } catch {
    return "";
  }
}

function downloadHtmlFile(html, filename, type) {
  const blob = new Blob([html], { type });
  downloadBlob(blob, filename);
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function dataUrlToUint8Array(dataUrl) {
  const base64 = String(dataUrl).split(",")[1] || "";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function safeFilename(value) {
  return String(value || "고객").replace(/[\\/:*?"<>|]/g, "_").trim() || "고객";
}

function formatAreaDetail(item) {
  const exclusive = Number.isFinite(item.exclusiveArea) ? `전용 ${formatPlainNumber(item.exclusiveArea)}㎡` : "";
  const supply = item.supplyArea ? `공급 ${item.supplyArea}타입` : "";
  const pyeong = Number.isFinite(item.pyeong) ? `${formatPlainNumber(item.pyeong)}평` : "";
  return [exclusive, supply, pyeong].filter(Boolean).join(" / ") || "-";
}

function formatListingLine(item) {
  const rent = item.dealType === "월세" && item.monthlyRent ? ` / 월 ${item.monthlyRent.toLocaleString("ko-KR")}` : "";
  return [
    item.dealType,
    `${formatPrice(item.price)}${rent}`,
    item.supplyArea ? `${item.supplyArea}타입` : "",
    item.pyeong ? `${formatPlainNumber(item.pyeong)}평` : "",
    [item.building, item.floor].filter(Boolean).join(" "),
  ]
    .filter(Boolean)
    .join(" · ");
}

function cssEscape(value) {
  if (window.CSS?.escape) return CSS.escape(value);
  return String(value).replaceAll('"', '\\"');
}

function openFloorplan(planKey, listingKey) {
  const plan = state.floorplans[planKey];
  if (!plan) return;
  const listing = decodeListingKey(listingKey);
  const typeLabel = [
    plan.type,
    listing.exclusiveArea ? `전용 ${formatPlainNumber(listing.exclusiveArea)}` : "",
    listing.pyeong ? `${formatPlainNumber(listing.pyeong)}평` : "",
  ]
    .filter(Boolean)
    .join(" / ");

  el.floorplanComplex.textContent = shortName(plan.complex);
  el.floorplanTitle.textContent = typeLabel || `${plan.type} 도면`;
  el.floorplanMeta.innerHTML = [
    ["구조", plan.structure],
    ["세대수", plan.householdCount],
    ["방/욕실", plan.roomsBaths],
    ["매물", listing.price ? `${formatPrice(listing.price)} · ${[listing.building, listing.floor].filter(Boolean).join(" ")}` : ""],
  ]
    .filter(([, value]) => value)
    .map(([label, value]) => `<div><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`)
    .join("");
  el.floorplanImages.innerHTML = plan.images
    .map(
      (src, index) => `
        <figure>
          ${plan.images.length > 1 ? `<figcaption>${escapeHtml(plan.imageLabels?.[index] || `${index + 1}F`)}</figcaption>` : ""}
          <img src="${escapeHtml(src)}" alt="${escapeHtml(plan.type)} 도면 ${index + 1}" />
        </figure>
      `,
    )
    .join("");
  el.floorplanImages.classList.toggle("duplex", plan.images.length > 1);
  el.floorplanModal.hidden = false;
  document.body.classList.add("modal-open");
}

function closeFloorplan() {
  el.floorplanModal.hidden = true;
  document.body.classList.remove("modal-open");
}

function fillSignageControls() {
  if (!el.signageDeal || !el.signagePyeong || !el.signageComplexOptions) return;

  const complexes = [...new Set(state.rows.map((row) => row.complex).filter(Boolean))].sort((a, b) =>
    shortName(a).localeCompare(shortName(b), "ko", { numeric: true }),
  );
  const available = new Set(complexes);
  [...state.signage.selectedComplexes].forEach((name) => {
    if (!available.has(name)) state.signage.selectedComplexes.delete(name);
  });

  if (!state.signage.selectedComplexes.size && complexes.length) {
    const preferred = complexes.filter((name) => /산울2단지|산울5단지/.test(name));
    (preferred.length ? preferred : complexes.slice(0, 2)).slice(0, 2).forEach((name) => state.signage.selectedComplexes.add(name));
  }

  const dealTypes = [...new Set(state.rows.map((row) => row.dealType).filter(Boolean))].sort(
    (a, b) => ["매매", "전세", "월세"].indexOf(a) - ["매매", "전세", "월세"].indexOf(b),
  );
  const previousDeal = el.signageDeal.value;
  el.signageDeal.innerHTML = dealTypes.map((value) => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join("");
  el.signageDeal.value = dealTypes.includes(previousDeal) ? previousDeal : dealTypes.includes("매매") ? "매매" : dealTypes[0] || "";

  const pyeongs = [...new Set(state.rows.map((row) => row.pyeongGroup).filter(Boolean))].sort(
    (a, b) => groupOrder(a) - groupOrder(b),
  );
  const previousPyeong = el.signagePyeong.value;
  el.signagePyeong.innerHTML = [labels.all, ...pyeongs]
    .map((value) => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`)
    .join("");
  el.signagePyeong.value = [labels.all, ...pyeongs].includes(previousPyeong)
    ? previousPyeong
    : pyeongs.includes("30평대")
      ? "30평대"
      : labels.all;

  renderSignageComplexOptions();
  renderSignage();
}

function renderSignageComplexOptions() {
  if (!el.signageComplexOptions) return;
  const complexes = [...new Set(state.rows.map((row) => row.complex).filter(Boolean))].sort((a, b) =>
    shortName(a).localeCompare(shortName(b), "ko", { numeric: true }),
  );
  const selectedCount = state.signage.selectedComplexes.size;
  const atLimit = !window.HogaSignage && selectedCount >= 4;
  el.signageComplexOptions.innerHTML = complexes
    .map(
      (name) => `
        <label class="signage-complex-option">
          <input type="checkbox" value="${escapeHtml(name)}" data-signage-complex ${
            state.signage.selectedComplexes.has(name) ? "checked" : ""
          } ${atLimit && !state.signage.selectedComplexes.has(name) ? "disabled" : ""} />
          <span>${escapeHtml(shortName(name))}</span>
        </label>
      `,
    )
    .join("");
  if (el.signageComplexNote) {
    el.signageComplexNote.textContent = window.HogaSignage
      ? `${selectedCount}개 단지 선택`
      : `선택한 단지만 화면에 표시됩니다. 현재 ${selectedCount}개 선택 · 최대 4개까지 표시됩니다.`;
  }
}

function renderSignage() {
  if (window.HogaSignage) {
    renderSignageStudio();
    return;
  }
  const canvas = el.signageCanvas;
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#f2f5f7";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (!state.signage.selectedComplexes.size) {
    drawSignageHeader(ctx, "표시할 단지를 선택해주세요", "단지를 한 개 이상 선택하면 미리보기가 만들어집니다.");
    return;
  }

  if (state.signage.screen === "comparison") drawSignageComparison(ctx);
  else if (state.signage.screen === "trend") drawSignageTrend(ctx);
  else drawSignageOverview(ctx);
}

function getSignageLatestDate() {
  return unique("surveyDate")[0] || "";
}

function getSignageSlides() {
  return window.HogaSignage.createSlides({
    rows: state.rows,
    complexes: [...state.signage.selectedComplexes],
    deal: el.signageDeal.value,
    pyeong: el.signagePyeong.value,
    screen: state.signage.screen,
    region: regionLabels[state.activeRegion]?.selector || state.activeRegion,
  });
}

function renderSignageStudio() {
  const slides = getSignageSlides();
  const signature = JSON.stringify([state.activeRegion, state.signage.screen, el.signageDeal.value, el.signagePyeong.value, [...state.signage.selectedComplexes]]);
  if (state.signage.signature !== signature) state.signage.page = 0;
  state.signage.signature = signature;
  state.signage.page = Math.max(0, Math.min(state.signage.page || 0, slides.length - 1));
  const slide = slides[state.signage.page];
  window.HogaSignage.render(el.signageCanvas, slide);
  const picker = document.querySelector("#signagePage");
  picker.innerHTML = slides.map((item, i) => `<option value="${i}">${i + 1} / ${slides.length} · ${escapeHtml(item.groups.map((group) => window.HogaSignage.complexName(group.name)).join(" · "))}</option>`).join("");
  picker.value = String(state.signage.page);
  picker.disabled = !slides.length;
  document.querySelector('[data-signage-step="-1"]').disabled = state.signage.page <= 0;
  document.querySelector('[data-signage-step="1"]').disabled = state.signage.page >= slides.length - 1;
  el.downloadSignage.disabled = !slide?.hasData || Boolean(state.signage.exporting);
  document.querySelector("#downloadSignageAll").disabled = !slides.some((item) => item.hasData) || Boolean(state.signage.exporting);
  const unavailable = slides.filter((item) => !item.hasData).length;
  document.querySelector("#signagePageStatus").textContent = `${slides.length}장${unavailable ? ` · 조사 자료 없는 화면 ${unavailable}장` : ""}`;
  if (!state.signage.exporting) el.signageSaveStatus.textContent = !slides.length ? "표시할 단지를 선택해주세요." : !slide?.hasData ? "이 화면은 저장할 조사 자료가 없습니다." : "";
}

async function downloadSignageStudio(all) {
  if (state.signage.exporting) return;
  const slides = getSignageSlides();
  const candidates = all ? slides.filter((slide) => slide.hasData) : [slides[state.signage.page || 0]].filter((slide) => slide?.hasData);
  if (!candidates.length) return;
  state.signage.exporting = true;
  renderSignageStudio();
  try {
    await document.fonts.ready;
    const names = { overview: "매물현황", comparison: "평수별호가", trend: "호가추이" };
    const base = safeFilename(`사이니지_${candidates[0].region}_${names[candidates[0].screen]}_${candidates[0].deal}_${candidates[0].pyeong}_${candidates[0].latest}`);
    const zip = all ? new window.JSZip() : null;
    for (let i = 0; i < candidates.length; i += 1) {
      el.signageSaveStatus.textContent = `${i + 1} / ${candidates.length}장 저장 준비 중`;
      const slide = all ? { ...candidates[i], index: i, total: candidates.length } : candidates[i];
      const canvas = document.createElement("canvas");
      window.HogaSignage.render(canvas, slide);
      const blob = await new Promise((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error("이미지 생성 실패")), "image/png"));
      const filename = `${String(slide.index + 1).padStart(2, "0")}_${base}.png`;
      if (zip) zip.file(filename, await blob.arrayBuffer());
      else downloadBlob(blob, filename);
    }
    if (zip) downloadBlob(await zip.generateAsync({ type: "blob", compression: "STORE" }), `${base}_${candidates.length}장.zip`);
    el.signageSaveStatus.textContent = `${candidates.length}장 저장 완료${all && candidates.length < slides.length ? " · 자료 없는 화면 제외" : ""}`;
  } catch (error) {
    el.signageSaveStatus.textContent = `저장 실패: ${error.message}`;
  } finally {
    state.signage.exporting = false;
    el.downloadSignage.disabled = !getSignageSlides()[state.signage.page || 0]?.hasData;
    document.querySelector("#downloadSignageAll").disabled = !getSignageSlides().some((slide) => slide.hasData);
  }
}

function getSignagePriceLabel(dealType) {
  return dealType === "월세" ? "환산가" : "호가";
}

function getSignageRegionLabel() {
  return regionLabels[state.activeRegion]?.signage || `${state.activeRegion} 주요 단지 최신 등록 매물 기준`;
}

function getSignageFooterLabel() {
  return regionLabels[state.activeRegion]?.footer || `${state.activeRegion} 매물 정보`;
}

function drawSignageConversionNote(ctx, dealType, y = 1745) {
  if (dealType !== "월세") return;
  drawText(ctx, "월세 환산가: 월세 1만원당 보증금 200만원 (연 6% 전월세 전환율 가정)", 70, y, 22, 800, "#4f6073");
}

function getSignageRows({ latestOnly = true, ignoreDeal = false, ignorePyeong = false } = {}) {
  const latestDate = getSignageLatestDate();
  const dealType = el.signageDeal?.value;
  const pyeongGroup = el.signagePyeong?.value;
  return state.rows.filter((row) => {
    const matchesDate = !latestOnly || row.surveyDate === latestDate;
    const matchesComplex = state.signage.selectedComplexes.has(row.complex);
    const matchesDeal = ignoreDeal || !dealType || row.dealType === dealType;
    const matchesPyeong = ignorePyeong || !pyeongGroup || pyeongGroup === labels.all || row.pyeongGroup === pyeongGroup;
    return matchesDate && matchesComplex && matchesDeal && matchesPyeong;
  });
}

function drawSignageOverview(ctx) {
  const latestDate = getSignageLatestDate();
  const dealType = el.signageDeal?.value || "매매";
  const pyeongGroup = el.signagePyeong?.value || labels.all;
  const priceLabel = getSignagePriceLabel(dealType);
  const selectedRows = getSignageRows();
  const allPyeongRows = getSignageRows({ ignorePyeong: true });

  if (!selectedRows.length) {
    drawSignageHeader(ctx, "이번 주 매물 현황", `${latestDate} 기준 · ${pyeongGroup} ${dealType}`);
    drawSignageEmpty(ctx, "선택한 조건에 맞는 최신 등록 매물이 없습니다.");
    drawSignageConversionNote(ctx, dealType);
    drawSignageFooter(ctx);
    return;
  }

  const currentWeeks = getSignageWeeklyStats(
    state.rows.filter(
      (row) =>
        state.signage.selectedComplexes.has(row.complex) &&
        row.dealType === dealType &&
        (pyeongGroup === labels.all || row.pyeongGroup === pyeongGroup),
    ),
    dealType,
  );
  const latestWeek = currentWeeks.at(-1);
  const previousWeek = currentWeeks.at(-2);
  const latestPrices = selectedRows.map((row) => analysisPriceForDeal(row, dealType)).filter(Number.isFinite);
  const lowest = latestPrices.length ? Math.min(...latestPrices) : null;
  const average = latestPrices.length ? avg(latestPrices) : null;
  const averageDelta = latestWeek && previousWeek ? latestWeek.avg - previousWeek.avg : null;
  const headlinePyeong = pyeongGroup === labels.all ? "전체 평형" : pyeongGroup;

  drawSignageHeader(
    ctx,
    `${headlinePyeong} ${dealType} 평균 ${formatSignageMoney(average)}`,
    `${latestDate} 기준 · 매물 ${selectedRows.length.toLocaleString("ko-KR")}건 · 전주 대비 ${formatSignageDelta(averageDelta)}`,
  );

  drawSectionTitle(ctx, "요약", 420);
  drawText(ctx, "선택 단지 합산 · 최신 등록 매물 기준", 1010, 420, 23, 800, "#526276", "right");
  const metrics = [
    [`${dealType} 매물`, `${selectedRows.length.toLocaleString("ko-KR")}건`, "#1f5d91"],
    [`최저 ${priceLabel}`, formatSignageMoney(lowest), "#13766d"],
    [`평균 ${priceLabel}`, formatSignageMoney(average), "#25364d"],
    ["전주 대비", formatSignageDelta(averageDelta), averageDelta === null || averageDelta >= 0 ? "#1f5d91" : "#a8443d"],
  ];
  const metricPositions = [
    [70, 485],
    [555, 485],
    [70, 660],
    [555, 660],
  ];
  metrics.forEach((item, index) => drawMetricCard(ctx, ...metricPositions[index], 455, 145, ...item));

  drawSectionTitle(ctx, `${dealType} · 평형별 매물 현황`, 895);
  const pyeongDescription = pyeongGroup === labels.all ? "선택 단지의 전체 평형 구성" : `선택 단지의 전체 평형 구성 · ${pyeongGroup} 강조`;
  drawText(ctx, pyeongDescription, 70, 942, 23, 800, "#526276");
  const groups = groupBy(allPyeongRows, "pyeongGroup")
    .map(([name, rows]) => ({ name, count: rows.length }))
    .sort((a, b) => groupOrder(a.name) - groupOrder(b.name));
  const maxCount = Math.max(...groups.map((item) => item.count), 1);
  groups.slice(0, 5).forEach((item, index) => {
    const y = 982 + index * 72;
    drawText(ctx, item.name, 75, y + 34, 29, 900, "#233349");
    roundedRect(ctx, 260, y, 650, 50, 12, "#d5e2e4");
    roundedRect(ctx, 260, y, Math.max(18, (650 * item.count) / maxCount), 50, 12, item.name === pyeongGroup ? "#1f5d91" : "#19796f");
    drawText(ctx, `${item.count.toLocaleString("ko-KR")}건`, 960, y + 35, 28, 900, "#233349", "right");
  });

  const complexes = getSignageComplexStats(selectedRows).slice(0, 4);
  const summaryPyeong = pyeongGroup === labels.all ? "전체 평형" : pyeongGroup;
  drawSectionTitle(ctx, `${summaryPyeong} ${dealType} 매물 ${priceLabel} 요약`, 1370);
  drawSignageComplexSummary(ctx, complexes, priceLabel, 1430);
  drawSignageConversionNote(ctx, dealType);
  drawSignageFooter(ctx);
}

function drawSignageComplexSummary(ctx, complexes, priceLabel, baseY = 1430) {
  if (complexes.length === 1) {
    const item = complexes[0];
    roundedRect(ctx, 70, baseY, 940, 255, 18, "#ffffff", "#bdcad5");
    drawFittedText(ctx, shortName(item.name), 110, baseY + 65, 610, 38, 30, 900, "#152b42");
    drawText(ctx, `${item.count.toLocaleString("ko-KR")}건`, 970, baseY + 65, 31, 900, "#526276", "right");
    drawComparisonValue(ctx, `최저 ${priceLabel}`, item.min, 120, baseY + 135, "#13766d", 250);
    drawComparisonValue(ctx, `평균 ${priceLabel}`, item.avg, 420, baseY + 135, "#1f5d91", 250);
    drawComparisonValue(ctx, `최고 ${priceLabel}`, item.max, 720, baseY + 135, "#25364d", 250);
    return;
  }

  if (complexes.length === 2) {
    complexes.forEach((item, index) => {
      const x = 70 + index * 475;
      roundedRect(ctx, x, baseY, 465, 255, 18, "#ffffff", "#bdcad5");
      drawFittedText(ctx, shortName(item.name), x + 30, baseY + 58, 300, 30, 24, 900, "#152b42");
      drawText(ctx, `${item.count.toLocaleString("ko-KR")}건`, x + 430, baseY + 58, 25, 900, "#526276", "right");
      drawText(ctx, `최저 ${priceLabel}`, x + 30, baseY + 126, 23, 800, "#526276");
      drawFittedText(ctx, formatSignageMoney(item.min), x + 30, baseY + 178, 190, 35, 27, 900, "#13766d");
      drawText(ctx, `평균 ${priceLabel}`, x + 255, baseY + 126, 23, 800, "#526276");
      drawFittedText(ctx, formatSignageMoney(item.avg), x + 255, baseY + 178, 180, 35, 27, 900, "#1f5d91");
    });
    return;
  }

  drawText(ctx, "매물", 590, baseY + 10, 22, 900, "#526276", "right");
  drawText(ctx, `최저 ${priceLabel}`, 790, baseY + 10, 22, 900, "#526276", "right");
  drawText(ctx, `평균 ${priceLabel}`, 1000, baseY + 10, 22, 900, "#526276", "right");
  complexes.forEach((item, index) => {
    const y = baseY + 48 + index * 68;
    drawFittedText(ctx, shortName(item.name), 75, y + 28, 450, 27, 22, 900, "#233349");
    drawText(ctx, `${item.count}건`, 590, y + 28, 24, 900, "#526276", "right");
    drawFittedText(ctx, formatSignageMoney(item.min), 790, y + 28, 170, 24, 20, 900, "#13766d", "right");
    drawFittedText(ctx, formatSignageMoney(item.avg), 1000, y + 28, 190, 24, 20, 900, "#1f5d91", "right");
  });
}

function drawSignageComparison(ctx) {
  const dealType = el.signageDeal?.value || "매매";
  const pyeongGroup = el.signagePyeong?.value || labels.all;
  const priceLabel = getSignagePriceLabel(dealType);
  const stats = getSignageComplexStats(getSignageRows()).slice(0, 4);
  const comparisonPyeong = pyeongGroup === labels.all ? "전체 평형" : pyeongGroup;
  drawSignageHeader(
    ctx,
    `${comparisonPyeong} ${dealType} 단지별 ${priceLabel}`,
    `${getSignageLatestDate()} 기준 · 최저·평균·최고 비교`,
  );

  if (!stats.length) {
    drawSignageEmpty(ctx, "선택 조건에 맞는 매물이 없습니다.");
    drawSignageConversionNote(ctx, dealType);
    drawSignageFooter(ctx);
    return;
  }

  const cardHeight = stats.length === 1 ? 800 : stats.length === 2 ? 500 : stats.length === 3 ? 370 : 285;
  const cardGap = stats.length === 1 ? 0 : stats.length === 2 ? 55 : 40;
  const startY = stats.length === 1 ? 455 : 410;
  const valueSize = cardHeight >= 500 ? 50 : cardHeight >= 350 ? 44 : 39;
  stats.forEach((item, index) => {
    const y = startY + index * (cardHeight + cardGap);
    const valueY = y + Math.round(cardHeight * 0.5);
    roundedRect(ctx, 65, y, 950, cardHeight, 18, "#ffffff", "#bdcad5");
    roundedRect(ctx, 65, y, 20, cardHeight, 10, index % 2 ? "#19796f" : "#1f5d91");
    drawFittedText(ctx, shortName(item.name), 120, y + 75, 650, 41, 31, 900, "#152b42");
    drawText(ctx, `${item.count.toLocaleString("ko-KR")}건`, 950, y + 72, 31, 900, "#526276", "right");
    drawComparisonValue(ctx, `최저 ${priceLabel}`, item.min, 130, valueY, "#13766d", 250, valueSize);
    drawComparisonValue(ctx, `평균 ${priceLabel}`, item.avg, 420, valueY, "#1f5d91", 250, valueSize);
    drawComparisonValue(ctx, `최고 ${priceLabel}`, item.max, 710, valueY, "#25364d", 250, valueSize);
  });
  drawSignageConversionNote(ctx, dealType);
  drawSignageFooter(ctx);
}

function drawSignageTrend(ctx) {
  const dealType = el.signageDeal?.value || "매매";
  const pyeongGroup = el.signagePyeong?.value || labels.all;
  const priceLabel = getSignagePriceLabel(dealType);
  const complexes = [...state.signage.selectedComplexes].slice(0, 4);
  const compact = complexes.length === 4;
  const cardHeight = complexes.length === 1 ? 700 : complexes.length === 2 ? 520 : compact ? 305 : 385;
  const cardGap = complexes.length === 2 ? 45 : compact ? 35 : 45;
  const startY = complexes.length === 1 ? 500 : 400;
  const trendPyeong = pyeongGroup === labels.all ? "전체 평형" : pyeongGroup;
  drawSignageHeader(
    ctx,
    `${trendPyeong} ${dealType} ${priceLabel} 흐름`,
    `${getSignageLatestDate()} 기준 · 최근 10주 평균·최저 ${priceLabel}와 매물 수`,
  );

  let rendered = 0;
  complexes.forEach((name) => {
    const rows = state.rows.filter(
      (row) =>
        row.complex === name &&
        row.dealType === dealType &&
        (pyeongGroup === labels.all || row.pyeongGroup === pyeongGroup),
    );
    const weeks = getSignageWeeklyStats(rows, dealType).slice(-10);
    if (!weeks.length) return;
    drawSignageMiniChart(ctx, name, weeks, 70, startY + rendered * (cardHeight + cardGap), 940, cardHeight, priceLabel);
    rendered += 1;
  });

  if (!rendered) drawSignageEmpty(ctx, "선택 조건의 주차별 자료가 없습니다.");
  drawSignageConversionNote(ctx, dealType);
  drawSignageFooter(ctx);
}

function getSignageWeeklyStats(rows, dealType) {
  return groupBy(rows, "surveyDate")
    .map(([date, weekRows]) => {
      const values = weekRows.map((row) => analysisPriceForDeal(row, dealType)).filter(Number.isFinite);
      return values.length ? { date, count: weekRows.length, min: Math.min(...values), avg: avg(values) } : null;
    })
    .filter(Boolean)
    .sort((a, b) => parseKoreanWeek(a.date) - parseKoreanWeek(b.date));
}

function formatSignageDelta(value) {
  if (!Number.isFinite(value)) return "비교 없음";
  if (value === 0) return "변동 없음";
  return `${value > 0 ? "+" : "-"}${formatSignageMoney(Math.abs(value))}`;
}

function formatSignageMoney(value) {
  if (!Number.isFinite(value)) return "-";
  const rounded = Math.round(value);
  const eok = Math.floor(rounded / 10000);
  const man = Math.abs(rounded % 10000);
  if (eok && man) return `${eok}억 ${man.toLocaleString("ko-KR")}만원`;
  if (eok) return `${eok}억원`;
  return `${rounded.toLocaleString("ko-KR")}만원`;
}

function getSignageComplexStats(rows) {
  return groupBy(rows, "complex")
    .map(([name, items]) => {
      const dealType = el.signageDeal?.value || "매매";
      const prices = items.map((row) => analysisPriceForDeal(row, dealType)).filter(Number.isFinite);
      return {
        name,
        count: items.length,
        min: prices.length ? Math.min(...prices) : null,
        avg: prices.length ? avg(prices) : null,
        max: prices.length ? Math.max(...prices) : null,
      };
    })
    .sort((a, b) => b.count - a.count || shortName(a.name).localeCompare(shortName(b.name), "ko"));
}

function drawSignageHeader(ctx, title, subtitle) {
  ctx.fillStyle = "#f1cf5d";
  ctx.fillRect(0, 0, 1080, 350);
  ctx.fillStyle = "#15324a";
  ctx.fillRect(0, 0, 1080, 18);
  drawText(ctx, getSignageRegionLabel(), 70, 92, 29, 900, "#465668");
  drawFittedText(ctx, title, 70, 202, 940, 66, 45, 900, "#10283f");
  drawFittedText(ctx, subtitle, 70, 292, 940, 32, 25, 900, "#17314a");
}

function drawSectionTitle(ctx, title, y) {
  drawText(ctx, title, 70, y, 36, 900, "#152b42");
  ctx.fillStyle = "#1f5d91";
  ctx.fillRect(70, y + 25, 940, 5);
}

function drawMetricCard(ctx, x, y, width, height, label, value, color) {
  roundedRect(ctx, x, y, width, height, 18, "#ffffff", "#bdcad5");
  drawText(ctx, label, x + 28, y + 43, 25, 900, "#526276");
  drawFittedText(ctx, value, x + 28, y + 111, width - 56, 50, 34, 900, color);
}

function drawComparisonValue(ctx, label, value, x, y, color, maxWidth = 260, valueSize = 39) {
  drawText(ctx, label, x, y, valueSize >= 50 ? 28 : 25, 900, "#526276");
  drawFittedText(ctx, formatSignageMoney(value), x, y + 72, maxWidth, valueSize, Math.max(29, valueSize - 12), 900, color);
}

function drawSignageMiniChart(ctx, name, weeks, x, y, width, height, priceLabel) {
  roundedRect(ctx, x, y, width, height, 18, "#ffffff", "#bdcad5");
  const latest = weeks.at(-1);
  const previous = weeks.at(-2);
  const first = weeks[0];
  const delta = previous ? latest.avg - previous.avg : null;
  const totalDelta = first ? latest.avg - first.avg : null;
  const totalPercent = first?.avg ? (totalDelta / first.avg) * 100 : null;
  const compact = height <= 320;
  drawFittedText(ctx, shortName(name), x + 35, y + 52, width - 70, compact ? 31 : 35, 27, 900, "#152b42");
  const trendText = weeks.length < 2
    ? "비교 기준 주차 없음"
    : `10주 전 대비 ${formatSignageDelta(totalDelta)}${Number.isFinite(totalPercent) ? ` (${totalPercent > 0 ? "+" : ""}${totalPercent.toFixed(1)}%)` : ""}`;
  drawFittedText(ctx, `평균 ${formatSignageMoney(latest.avg)}`, x + 35, y + 96, 420, compact ? 23 : 27, 20, 900, "#1f5d91");
  drawFittedText(ctx, `최저 ${formatSignageMoney(latest.min)} · ${latest.count}건`, x + width - 35, y + 96, 420, compact ? 21 : 25, 19, 900, "#526276", "right");
  drawFittedText(ctx, trendText, x + 35, y + 130, width - 70, compact ? 20 : 23, 18, 900, totalDelta === null || totalDelta >= 0 ? "#1f5d91" : "#a8443d");

  const plot = { x: x + 60, y: y + 150, width: width - 110, height: Math.max(90, height - 225) };
  const values = weeks.flatMap((item) => [item.avg, item.min]);
  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const padding = Math.max((maxValue - minValue) * 0.2, maxValue * 0.03, 1);
  const low = minValue - padding;
  const high = maxValue + padding;
  const maxCount = Math.max(...weeks.map((item) => item.count), 1);
  const point = (item, index, key) => ({
    x: plot.x + (weeks.length === 1 ? plot.width / 2 : (plot.width * index) / (weeks.length - 1)),
    y: plot.y + plot.height - ((item[key] - low) / (high - low || 1)) * plot.height,
  });

  ctx.strokeStyle = "#e5ebf0";
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i += 1) {
    const lineY = plot.y + (plot.height * i) / 2;
    ctx.beginPath();
    ctx.moveTo(plot.x, lineY);
    ctx.lineTo(plot.x + plot.width, lineY);
    ctx.stroke();
  }
  weeks.forEach((item, index) => {
    const px = point(item, index, "avg").x;
    const barHeight = (item.count / maxCount) * 85;
    roundedRect(ctx, px - 19, plot.y + plot.height - barHeight, 38, barHeight, 8, "rgba(35,135,123,0.22)");
  });
  drawChartLine(ctx, weeks.map((item, index) => point(item, index, "avg")), "#1f5d91", false);
  drawChartLine(ctx, weeks.map((item, index) => point(item, index, "min")), "#b27a17", true);
  const latestIndex = weeks.length - 1;
  const latestAveragePoint = point(latest, latestIndex, "avg");
  const latestMinimumPoint = point(latest, latestIndex, "min");
  drawText(ctx, formatPrice(latest.avg), latestAveragePoint.x - 12, latestAveragePoint.y - 14, compact ? 19 : 22, 900, "#1f5d91", "right");
  drawText(ctx, formatPrice(latest.min), latestMinimumPoint.x - 12, latestMinimumPoint.y + 25, compact ? 19 : 22, 900, "#b27a17", "right");
  drawText(ctx, first.date, x + 35, y + height - 30, compact ? 18 : 20, 700, "#68788b");
  drawText(ctx, latest.date, x + width - 35, y + height - 30, compact ? 18 : 20, 700, "#68788b", "right");
  drawText(ctx, `단위 만원 · 파란선 평균 · 점선 최저 · 막대 매물 수`, x + width / 2, y + height - 30, compact ? 18 : 21, 800, "#405267", "center");
}

function drawChartLine(ctx, points, color, dashed) {
  if (!points.length) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 6;
  ctx.setLineDash(dashed ? [14, 12] : []);
  ctx.beginPath();
  points.forEach((point, index) => (index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y)));
  ctx.stroke();
  ctx.setLineDash([]);
  points.forEach((point) => {
    ctx.beginPath();
    ctx.arc(point.x, point.y, 7, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

function drawSignageEmpty(ctx, message) {
  roundedRect(ctx, 70, 520, 940, 240, 24, "#ffffff", "#d6dfe7");
  drawText(ctx, message, 540, 655, 30, 800, "#68788b", "center");
}

function drawSignageFooter(ctx) {
  ctx.fillStyle = "#15324a";
  ctx.fillRect(0, 1780, 1080, 140);
  drawText(ctx, "산울파트너스 공인중개사사무소", 60, 1840, 29, 900, "#ffffff");
  drawText(ctx, `${getSignageFooterLabel()} · 등록 호가 기준 · 층/타입에 따라 다름`, 60, 1878, 20, 800, "#dbe5ed");
  drawText(ctx, "010-8253-9659", 1020, 1844, 40, 900, "#ffffff", "right");
  drawText(ctx, "매물 접수·상담", 1020, 1880, 22, 900, "#f1cf5d", "right");
}

function drawFittedText(ctx, text, x, y, maxWidth, size, minSize, weight = 700, color = "#1d252f", align = "left") {
  const value = String(text);
  let fittedSize = size;
  ctx.save();
  while (fittedSize > minSize) {
    ctx.font = `${weight} ${fittedSize}px "Segoe UI", "Noto Sans KR", sans-serif`;
    if (ctx.measureText(value).width <= maxWidth) break;
    fittedSize -= 1;
  }
  ctx.restore();
  drawText(ctx, value, x, y, fittedSize, weight, color, align);
}

function drawText(ctx, text, x, y, size, weight = 700, color = "#1d252f", align = "left") {
  ctx.save();
  ctx.font = `${weight} ${size}px "Segoe UI", "Noto Sans KR", sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(String(text), x, y);
  ctx.restore();
}

function roundedRect(ctx, x, y, width, height, radius, fill, stroke = null) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function downloadSignagePng() {
  if (window.HogaSignage) return downloadSignageStudio(false);
  if (!el.signageCanvas) return;
  const screenNames = { overview: "시장요약", comparison: "단지별호가", trend: "호가추이" };
  const dealType = el.signageDeal?.value || "전체";
  const pyeongGroup = el.signagePyeong?.value || labels.all;
  const savedDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(new Date());
  const fileName = `사이니지_${screenNames[state.signage.screen] || "화면"}_${dealType}_${pyeongGroup}_${savedDate}.png`;
  el.signageCanvas.toBlob((blob) => {
    if (!blob) {
      if (el.signageSaveStatus) el.signageSaveStatus.textContent = "이미지를 만들지 못했습니다.";
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.download = fileName;
    link.href = url;
    document.body.append(link);
    link.click();
    link.remove();
    if (el.signageSaveStatus) el.signageSaveStatus.textContent = "PNG 저장을 시작했습니다.";
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, "image/png");
}

function sortListings(a, b) {
  const priceA = analysisPrice(a);
  const priceB = analysisPrice(b);
  if (state.sort === "priceDesc") return nullLast(priceB, priceA);
  if (state.sort === "pyeongPriceAsc") return nullLast(analysisPyeongPrice(a), analysisPyeongPrice(b)) || nullLast(priceA, priceB);
  return nullLast(priceA, priceB);
}

function nullLast(a, b) {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a - b;
}

function numericValues(rows, key) {
  return rows.map((row) => row[key]).filter((value) => Number.isFinite(value));
}

function avg(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function groupBy(rows, key) {
  const map = new Map();
  rows.forEach((row) => {
    const name = (typeof key === "function" ? key(row) : row[key]) || "기타";
    if (!map.has(name)) map.set(name, []);
    map.get(name).push(row);
  });
  return [...map.entries()];
}

function groupOrder(value) {
  const order = ["10평대", "20평대", "30평대", "40평대", "50평대 이상"];
  const index = order.indexOf(value);
  return index === -1 ? 99 : index;
}

function compareType(a, b) {
  const numberA = parseFloat(String(a).replace(/[^\d.]/g, ""));
  const numberB = parseFloat(String(b).replace(/[^\d.]/g, ""));
  if (Number.isFinite(numberA) && Number.isFinite(numberB) && numberA !== numberB) return numberA - numberB;
  return String(a).localeCompare(String(b), "ko", { numeric: true });
}

function compareTypeOptions(a, b) {
  const pyeongA = Number(a.pyeong);
  const pyeongB = Number(b.pyeong);
  if (Number.isFinite(pyeongA) && Number.isFinite(pyeongB) && pyeongA !== pyeongB) return pyeongA - pyeongB;

  const exclusiveA = Number(a.exclusiveArea);
  const exclusiveB = Number(b.exclusiveArea);
  if (Number.isFinite(exclusiveA) && Number.isFinite(exclusiveB) && exclusiveA !== exclusiveB) {
    return exclusiveA - exclusiveB;
  }

  return compareType(a.typeName ?? a.value, b.typeName ?? b.value) || String(a.label).localeCompare(String(b.label), "ko");
}

function normalizeBuilding(value) {
  const text = String(value || "")
    .replace(/\s/g, "")
    .trim();
  if (!text) return "";
  return text.endsWith("동") ? text : `${text}동`;
}

function normalizeUnitNumber(value) {
  return String(value || "")
    .replace(/호/g, "")
    .replace(/\s/g, "")
    .trim();
}

function compareBuilding(a, b) {
  const numA = Number(String(a).replace(/\D/g, ""));
  const numB = Number(String(b).replace(/\D/g, ""));
  if (Number.isFinite(numA) && Number.isFinite(numB) && numA !== numB) return numA - numB;
  return String(a).localeCompare(String(b), "ko");
}

function compareUnitNumber(a, b) {
  const numA = Number(String(a).replace(/\D/g, ""));
  const numB = Number(String(b).replace(/\D/g, ""));
  if (Number.isFinite(numA) && Number.isFinite(numB) && numA !== numB) return numA - numB;
  return String(a).localeCompare(String(b), "ko");
}

function compareAreaItems(a, b) {
  const pyeongA = Number(a.pyeong);
  const pyeongB = Number(b.pyeong);
  if (Number.isFinite(pyeongA) && Number.isFinite(pyeongB) && pyeongA !== pyeongB) return pyeongA - pyeongB;
  if (Number.isFinite(pyeongA) !== Number.isFinite(pyeongB)) return Number.isFinite(pyeongA) ? -1 : 1;

  const exclusiveA = Number(a.exclusiveArea);
  const exclusiveB = Number(b.exclusiveArea);
  if (Number.isFinite(exclusiveA) && Number.isFinite(exclusiveB) && exclusiveA !== exclusiveB) return exclusiveA - exclusiveB;

  return compareType(a.supplyArea ?? "", b.supplyArea ?? "");
}

function shortName(value) {
  return String(value)
    .replace("세종", "")
    .replace("마스터힐스", "마스터힐스")
    .replace("(주상복합)", "");
}

function shortWeek(value) {
  return String(value).replace(/^26년\s*/, "").replace("주차", "주");
}

function formatTypeLabel(row) {
  const plan = state.floorplans[getFloorplanKey(row)];
  const parts = [
    row.supplyArea,
    row.exclusiveArea ? `전용 ${formatPlainNumber(row.exclusiveArea)}` : "",
    row.pyeong ? `${formatPlainNumber(row.pyeong)}평` : "",
    plan?.householdCount || "",
  ].filter(Boolean);
  return parts.join(" / ");
}

function formatPrice(value) {
  if (!Number.isFinite(value)) return "-";
  return Math.round(value).toLocaleString("ko-KR");
}

function formatMoveIn(value) {
  if (!value) return "-";
  return String(value);
}

function formatCount(value) {
  return value ? value.toLocaleString("ko-KR") : "";
}

function formatPlainNumber(value) {
  if (!Number.isFinite(Number(value))) return escapeHtml(value ?? "-");
  return Math.round(Number(value)).toLocaleString("ko-KR");
}

function sanitizeFilename(value) {
  return String(value || "")
    .replace(/[\\/:*?"<>|]/g, "_")
    .trim();
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
