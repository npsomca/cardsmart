// app.js - CardSmart (FinanceSmart Layout)
let currentUser = null;
let allCards = [];
let currentView = "all"; // 'all' | 'company' | 'missing'
let currentLayout = "grid"; // 'grid' | 'list'
let frontFileBlob = null;
let backFileBlob = null;
let existingFrontUrl = "";
let existingBackUrl = "";

// Elements
const authScreen = document.getElementById("auth-screen");
const appScreen = document.getElementById("app-screen");
const loginForm = document.getElementById("login-form");
const authError = document.getElementById("auth-error");
const btnLogout = document.getElementById("btn-logout");

const sidebar = document.getElementById("sidebar");
const sidebarOverlay = document.getElementById("sidebar-overlay");
const btnOpenSidebar = document.getElementById("btn-open-sidebar");
const btnCloseSidebar = document.getElementById("btn-close-sidebar");

const userEmailEl = document.getElementById("user-email");
const userAvatarEl = document.getElementById("user-avatar");
const pageTitleEl = document.getElementById("page-title");

const searchInput = document.getElementById("search-input");
const btnClearSearch = document.getElementById("btn-clear-search");
const cardCount = document.getElementById("card-count");
const cardsContainer = document.getElementById("cards-container");
const loadingState = document.getElementById("loading-state");
const emptyState = document.getElementById("empty-state");

const quickSnapInput = document.getElementById("quick-snap-input");
const btnTopbarSnap = document.getElementById("btn-topbar-snap");
const btnMobileFab = document.getElementById("btn-mobile-fab");
const navQuickSnap = document.getElementById("nav-quick-snap");
const navAddManual = document.getElementById("nav-add-manual");
const btnToolbarAdd = document.getElementById("btn-toolbar-add");
const navExportCsv = document.getElementById("nav-export-csv");
const btnTopbarExport = document.getElementById("btn-topbar-export");

const btnLayoutGrid = document.getElementById("btn-layout-grid");
const btnLayoutList = document.getElementById("btn-layout-list");

const cardModal = document.getElementById("card-modal");
const modalTitle = document.getElementById("modal-title");
const aiStatus = document.getElementById("ai-status");
const cardForm = document.getElementById("card-form");
const editCardId = document.getElementById("edit-card-id");
const btnCloseModal = document.getElementById("btn-close-modal");
const modalBackdrop = document.getElementById("modal-backdrop");
const btnDeleteCard = document.getElementById("btn-delete-card");
const btnSaveCard = document.getElementById("btn-save-card");
const companyDatalist = document.getElementById("company-datalist");

const frontInput = document.getElementById("front-image-input");
const backInput = document.getElementById("back-image-input");
const frontPreview = document.getElementById("front-preview");
const backPreview = document.getElementById("back-preview");
const btnRemoveFront = document.getElementById("btn-remove-front");
const btnRemoveBack = document.getElementById("btn-remove-back");

const lightboxModal = document.getElementById("lightbox-modal");
const lightboxImg = document.getElementById("lightbox-img");
const btnCloseLightbox = document.getElementById("btn-close-lightbox");

// Khởi động
async function init() {
    const { data: { session } } = await supabaseClient.auth.getSession();
    if (session) {
        currentUser = session.user;
        showApp();
    } else {
        showAuth();
    }

    supabaseClient.auth.onAuthStateChange((_event, session) => {
        if (session) {
            currentUser = session.user;
            showApp();
        } else {
            currentUser = null;
            showAuth();
        }
    });
}

function showAuth() {
    authScreen.classList.add("active");
    appScreen.classList.remove("active");
}

function showApp() {
    authScreen.classList.remove("active");
    appScreen.classList.add("active");
    const email = currentUser?.email || "User";
    userEmailEl.textContent = email;
    userAvatarEl.textContent = email.charAt(0).toUpperCase();
    loadCards();
}

// Sidebar mobile toggle
function openSidebar() {
    sidebar.classList.add("open");
    sidebarOverlay.classList.remove("hidden");
}
function closeSidebar() {
    sidebar.classList.remove("open");
    sidebarOverlay.classList.add("hidden");
}
btnOpenSidebar.addEventListener("click", openSidebar);
btnCloseSidebar.addEventListener("click", closeSidebar);
sidebarOverlay.addEventListener("click", closeSidebar);

// Đăng nhập / Đăng xuất
loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    authError.textContent = "";
    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;
    const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) authError.textContent = error.message;
});

btnLogout.addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
});

// Tải dữ liệu
async function loadCards() {
    loadingState.classList.remove("hidden");
    emptyState.classList.add("hidden");
    cardsContainer.innerHTML = "";

    const { data, error } = await supabaseClient
        .from("card_contacts")
        .select("*")
        .order("created_at", { ascending: false });

    loadingState.classList.add("hidden");
    if (error) {
        alert("Lỗi tải dữ liệu: " + error.message);
        return;
    }

    allCards = data || [];
    updateKPIs();
    updateCompanySuggestions();
    renderCards();
}

function updateKPIs() {
    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const companies = new Set(allCards.map(c => (c.company || "").trim()).filter(Boolean));
    const newThisWeek = allCards.filter(c => new Date(c.created_at) >= weekAgo).length;
    const newThisMonth = allCards.filter(c => new Date(c.created_at) >= startOfMonth).length;
    const missingPhone = allCards.filter(c => !(c.phone || "").trim()).length;

    document.getElementById("kpi-total").textContent = allCards.length;
    document.getElementById("kpi-week").textContent = `+${newThisWeek} tuần này`;
    document.getElementById("kpi-companies").textContent = companies.size;
    document.getElementById("kpi-month").textContent = newThisMonth;
    document.getElementById("kpi-missing").textContent = missingPhone;

    document.getElementById("nav-count-all").textContent = allCards.length;
    document.getElementById("nav-count-company").textContent = companies.size;
    document.getElementById("nav-count-missing").textContent = missingPhone;
}

function updateCompanySuggestions() {
    const companies = [...new Set(allCards.map(c => (c.company || "").trim()).filter(Boolean))].sort();
    companyDatalist.innerHTML = companies.map(c => `<option value="${escapeHtml(c)}">`).join("");
}

function setView(view) {
    currentView = view;
    const titles = {
        all: "Tất cả thẻ",
        company: "Theo công ty",
        missing: "Thẻ thiếu SĐT"
    };
    pageTitleEl.textContent = titles[view] || "Tất cả thẻ";

    document.querySelectorAll(".nav-item[data-view], #nav-missing-phone").forEach(el => el.classList.remove("active"));
    if (view === "all") document.querySelector('.nav-item[data-view="all"]')?.classList.add("active");
    if (view === "company") document.querySelector('.nav-item[data-view="company"]')?.classList.add("active");
    if (view === "missing") document.getElementById("nav-missing-phone")?.classList.add("active");

    document.querySelectorAll(".inline-tab").forEach(t => {
        t.classList.toggle("active", t.dataset.view === view);
    });

    closeSidebar();
    renderCards();
}

document.querySelectorAll(".nav-item[data-view]").forEach(btn => {
    btn.addEventListener("click", () => setView(btn.dataset.view));
});
document.getElementById("nav-missing-phone").addEventListener("click", () => setView("missing"));
document.querySelectorAll(".inline-tab").forEach(btn => {
    btn.addEventListener("click", () => setView(btn.dataset.view));
});

// Chuyển đổi Grid / List
btnLayoutGrid.addEventListener("click", () => {
    currentLayout = "grid";
    btnLayoutGrid.classList.add("active");
    btnLayoutList.classList.remove("active");
    cardsContainer.className = "cards-grid";
});
btnLayoutList.addEventListener("click", () => {
    currentLayout = "list";
    btnLayoutList.classList.add("active");
    btnLayoutGrid.classList.remove("active");
    cardsContainer.className = "cards-list";
});

function getFilteredCards() {
    let list = [...allCards];
    if (currentView === "missing") {
        list = list.filter(c => !(c.phone || "").trim());
    }
    const q = searchInput.value.trim().toLowerCase();
    if (!q) return list;
    return list.filter(c => {
        const haystack = [c.full_name, c.company, c.job_title, c.phone, c.email, c.address, c.notes]
            .join(" ").toLowerCase();
        return haystack.includes(q);
    });
}

function renderCards() {
    const filtered = getFilteredCards();
    cardCount.textContent = filtered.length;

    if (filtered.length === 0) {
        cardsContainer.innerHTML = "";
        emptyState.classList.remove("hidden");
        return;
    }
    emptyState.classList.add("hidden");

    if (currentView === "company") {
        cardsContainer.className = "cards-grid";
        const groups = {};
        filtered.forEach(c => {
            const comp = (c.company || "").trim() || "Chưa rõ công ty";
            if (!groups[comp]) groups[comp] = [];
            groups[comp].push(c);
        });
        const sortedCompanies = Object.keys(groups).sort((a, b) => a.localeCompare(b, "vi"));
        cardsContainer.innerHTML = sortedCompanies.map(comp => {
            const items = groups[comp];
            return `
                <div class="company-group">
                    <div class="company-header" onclick="toggleCompanyGroup(this)">
                        <span class="company-header-title">🏢 ${escapeHtml(comp)}</span>
                        <span class="badge">${items.length} thẻ</span>
                    </div>
                    <div class="company-cards">
                        ${items.map(renderCardHtml).join("")}
                    </div>
                </div>
            `;
        }).join("");
    } else {
        cardsContainer.className = currentLayout === "grid" ? "cards-grid" : "cards-list";
        cardsContainer.innerHTML = filtered.map(renderCardHtml).join("");
    }
}

window.toggleCompanyGroup = function(headerEl) {
    headerEl.nextElementSibling.classList.toggle("hidden");
};

function cleanPhone(phone) {
    return (phone || "").replace(/[^\d+]/g, "");
}

function renderCardHtml(c) {
    const thumbHtml = c.image_url
        ? `<img src="${escapeHtml(c.image_url)}" class="card-thumb" alt="${escapeHtml(c.full_name)}" onclick="openLightbox('${escapeHtml(c.image_url)}')">`
        : `<div class="card-thumb-placeholder">📇</div>`;

    const phoneNum = cleanPhone(c.phone);
    const callBtn = phoneNum ? `<a href="tel:${phoneNum}" class="action-chip primary">📞 Gọi</a>` : "";
    const zaloBtn = phoneNum ? `<a href="https://zalo.me/${phoneNum.replace(/^\+84/, '0')}" target="_blank" class="action-chip zalo">Zalo</a>` : "";
    const vcfBtn = `<button type="button" class="action-chip" onclick="downloadVcf('${c.id}')">👤 Lưu danh bạ</button>`;
    const backBtn = c.image_back_url ? `<button type="button" class="action-chip" onclick="openLightbox('${escapeHtml(c.image_back_url)}')">Mặt sau</button>` : "";

    return `
        <article class="card-item">
            <div class="card-top">
                ${thumbHtml}
                <div class="card-head-info">
                    <div class="card-name">${escapeHtml(c.full_name)}</div>
                    ${c.job_title ? `<div class="card-title">${escapeHtml(c.job_title)}</div>` : ""}
                    ${c.company ? `<span class="company-badge">${escapeHtml(c.company)}</span>` : ""}
                </div>
            </div>
            <div class="card-details">
                ${c.phone ? `<div class="detail-line">📱 <strong>${escapeHtml(c.phone)}</strong></div>` : `<div class="detail-line">📱 <span style="color:#D97706">Chưa có SĐT</span></div>`}
                ${c.email ? `<div class="detail-line">✉️ ${escapeHtml(c.email)}</div>` : ""}
                ${c.notes ? `<div class="card-notes">📝 ${escapeHtml(c.notes)}</div>` : ""}
            </div>
            <div class="card-actions">
                ${callBtn}
                ${zaloBtn}
                ${vcfBtn}
                ${backBtn}
                <button type="button" class="action-chip" onclick="openEditModal('${c.id}')">✏️ Sửa</button>
            </div>
        </article>
    `;
}

// Xuất Excel (CSV UTF-8 BOM)
function exportToCsv() {
    if (allCards.length === 0) return alert("Chưa có dữ liệu để xuất.");
    const headers = ["Họ và tên", "Công ty", "Chức vụ", "Số điện thoại", "Email", "Địa chỉ", "Ghi chú", "Ngày lưu"];
    const rows = allCards.map(c => [
        c.full_name, c.company, c.job_title, c.phone, c.email, c.address, c.notes,
        c.created_at ? new Date(c.created_at).toLocaleDateString("vi-VN") : ""
    ].map(v => `"${String(v || "").replace(/"/g, '""')}"`).join(","));

    const csv = "\uFEFF" + [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `CardSmart_DanhThiep_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
}
navExportCsv.addEventListener("click", exportToCsv);
btnTopbarExport.addEventListener("click", exportToCsv);

// Xuất file .vcf
window.downloadVcf = function(id) {
    const c = allCards.find(x => x.id === id);
    if (!c) return;
    const vcard = [
        "BEGIN:VCARD", "VERSION:3.0",
        `FN:${c.full_name || ""}`, `ORG:${c.company || ""}`, `TITLE:${c.job_title || ""}`,
        `TEL;TYPE=CELL:${c.phone || ""}`, `EMAIL:${c.email || ""}`,
        `ADR:;;${c.address || ""}`, `NOTE:${c.notes || ""}`, "END:VCARD"
    ].join("\n");
    const blob = new Blob([vcard], { type: "text/vcard;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(c.full_name || "contact").replace(/\s+/g, "_")}.vcf`;
    a.click();
    URL.revokeObjectURL(url);
};

// Tìm kiếm
searchInput.addEventListener("input", () => {
    btnClearSearch.classList.toggle("hidden", !searchInput.value);
    renderCards();
});
btnClearSearch.addEventListener("click", () => {
    searchInput.value = "";
    btnClearSearch.classList.add("hidden");
    renderCards();
});

// Nén ảnh & AI Scan
function compressImage(file, maxWidth = 900, quality = 0.72) {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                let width = img.width, height = img.height;
                if (width > maxWidth) {
                    height = Math.round((height * maxWidth) / width);
                    width = maxWidth;
                }
                const canvas = document.createElement("canvas");
                canvas.width = width;
                canvas.height = height;
                canvas.getContext("2d").drawImage(img, 0, 0, width, height);
                canvas.toBlob((blob) => resolve(blob), "image/jpeg", quality);
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    });
}

function blobToBase64(blob) {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result.split(",")[1]);
        reader.readAsDataURL(blob);
    });
}

// Hàm tự bóc tách Email, SĐT, Tên, Công ty từ text thô của Tesseract
function parseOcrText(rawText) {
    const lines = rawText
        .split("\n")
        .map(l => l.trim())
        .filter(l => l.length > 1);

    const result = {
        full_name: "",
        company: "",
        job_title: "",
        phone: "",
        email: "",
        address: ""
    };

    // 1. Bóc Email
    const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    if (emailMatch) result.email = emailMatch[0];

    // 2. Bóc Số điện thoại (ưu tiên số di động VN 09/08/07/05/03 hoặc +84)
    const phoneMatches = rawText.match(/(?:\+84|0)(?:[\s.\-()]*\d){8,10}/g);
    if (phoneMatches && phoneMatches.length > 0) {
        result.phone = phoneMatches[0].replace(/[^\d+]/g, "");
    }

    // 3. Bóc Công ty (dòng có từ khóa công ty / cty / tnhh / cp / ltd / jsc / corp / group)
    const compLine = lines.find(l =>
        /(công ty|cty|tnhh|cổ phần|tập đoàn|ltd|jsc|corp|inc|group|co\.,)/i.test(l)
    );
    if (compLine) result.company = compLine;

    // 4. Bóc Chức vụ (dòng có từ khóa chức danh phổ biến)
    const titleLine = lines.find(l =>
        /(giám đốc|trưởng phòng|quản lý|chuyên viên|director|manager|head of|ceo|cfo|cto|founder|sales|account)/i.test(l)
    );
    if (titleLine) result.job_title = titleLine;

    // 5. Gợi ý Họ tên (dòng đầu tiên không phải email, không chứa số dài, không trùng công ty/chức vụ)
    const nameLine = lines.find(l =>
        l !== result.company &&
        l !== result.job_title &&
        !l.includes("@") &&
        !/(www\.|\.com|\.vn|tel|fax|đt|dđ|http)/i.test(l) &&
        l.length >= 3 &&
        l.length <= 40 &&
        !/\d{5,}/.test(l)
    );
    if (nameLine) result.full_name = nameLine;

    return result;
}

// Quét dự phòng bằng Tesseract.js ngay trên trình duyệt (miễn phí 100%, không cần API key)
async function scanCardWithTesseract(blob) {
    aiStatus.textContent = "🔄 AI server bận -> Đang tự đọc chữ trên máy (OCR miễn phí)...";
    aiStatus.classList.remove("hidden");

    const { data: { text } } = await Tesseract.recognize(blob, "vie+eng", {
        logger: m => {
            if (m.status === "recognizing text") {
                const pct = Math.round((m.progress || 0) * 100);
                aiStatus.textContent = `🔄 Đang đọc chữ trên máy... ${pct}%`;
            }
        }
    });

    return parseOcrText(text || "");
}

// Điền dữ liệu vào form (không ghi đè nếu đã có giá trị)
function fillCardForm(info) {
    if (info.full_name) document.getElementById("field-name").value = info.full_name;
    if (info.company) document.getElementById("field-company").value = info.company;
    if (info.job_title) document.getElementById("field-title").value = info.job_title;
    if (info.phone) document.getElementById("field-phone").value = info.phone;
    if (info.email) document.getElementById("field-email").value = info.email;
    if (info.address) document.getElementById("field-address").value = info.address;
}

// Luồng chính: Thử AI Server (Gemini/OpenAI) trước -> lỗi/bận thì tự rơi về Tesseract.js
async function scanCardWithAI(blob) {
    aiStatus.textContent = "✨ AI đang đọc thông tin trên cardvisit...";
    aiStatus.classList.remove("hidden");

    try {
        const imageBase64 = await blobToBase64(blob);
        const res = await fetch("/api/scan-card", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ imageBase64, mimeType: "image/jpeg" })
        });
        const json = await res.json();
        if (!res.ok) throw new Error((json.details ? json.details.join(" | ") : "") || json.error || "Lỗi AI");

        fillCardForm(json.data || {});
        aiStatus.textContent = `✅ AI (${json.provider || "Cloud"}) đã đọc xong! Kiểm tra lại rồi bấm Lưu.`;
    } catch (err) {
        // Fallback sang Tesseract.js ngay trên trình duyệt
        try {
            const localInfo = await scanCardWithTesseract(blob);
            fillCardForm(localInfo);
            aiStatus.textContent = "✅ Đã quét xong bằng OCR trên máy! Bạn rà lại tên/công ty rồi bấm Lưu.";
        } catch (ocrErr) {
            aiStatus.textContent = "⚠️ Không đọc được ảnh (" + ocrErr.message + "), vui lòng nhập tay.";
        }
    }
}

// Chụp nhanh 1 chạm
function triggerQuickSnap() {
    closeSidebar();
    quickSnapInput.click();
}
btnTopbarSnap.addEventListener("click", triggerQuickSnap);
btnMobileFab.addEventListener("click", triggerQuickSnap);
navQuickSnap.addEventListener("click", triggerQuickSnap);

quickSnapInput.addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    resetModalForNew();
    cardModal.classList.remove("hidden");
    frontFileBlob = await compressImage(file);
    frontPreview.innerHTML = `<img src="${URL.createObjectURL(frontFileBlob)}" alt="Front">`;
    btnRemoveFront.classList.remove("hidden");
    await scanCardWithAI(frontFileBlob);
    quickSnapInput.value = "";
});

// Thêm thủ công
function openNewManual() {
    closeSidebar();
    resetModalForNew();
    cardModal.classList.remove("hidden");
}
navAddManual.addEventListener("click", openNewManual);
btnToolbarAdd.addEventListener("click", openNewManual);

function resetModalForNew() {
    cardForm.reset();
    editCardId.value = "";
    frontFileBlob = null;
    backFileBlob = null;
    existingFrontUrl = "";
    existingBackUrl = "";
    frontPreview.innerHTML = "<span>📷 Chụp mặt trước</span>";
    backPreview.innerHTML = "<span>🔄 Mặt sau (tùy chọn)</span>";
    btnRemoveFront.classList.add("hidden");
    btnRemoveBack.classList.add("hidden");
    btnDeleteCard.classList.add("hidden");
    aiStatus.classList.add("hidden");
    modalTitle.textContent = "Thêm cardvisit mới";
}

frontPreview.addEventListener("click", () => frontInput.click());
backPreview.addEventListener("click", () => backInput.click());

frontInput.addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    frontFileBlob = await compressImage(file);
    frontPreview.innerHTML = `<img src="${URL.createObjectURL(frontFileBlob)}" alt="Front">`;
    btnRemoveFront.classList.remove("hidden");
    await scanCardWithAI(frontFileBlob);
});

backInput.addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    backFileBlob = await compressImage(file);
    backPreview.innerHTML = `<img src="${URL.createObjectURL(backFileBlob)}" alt="Back">`;
    btnRemoveBack.classList.remove("hidden");
});

btnRemoveFront.addEventListener("click", () => {
    frontFileBlob = null; existingFrontUrl = ""; frontInput.value = "";
    frontPreview.innerHTML = "<span>📷 Chụp mặt trước</span>";
    btnRemoveFront.classList.add("hidden");
});
btnRemoveBack.addEventListener("click", () => {
    backFileBlob = null; existingBackUrl = ""; backInput.value = "";
    backPreview.innerHTML = "<span>🔄 Mặt sau (tùy chọn)</span>";
    btnRemoveBack.classList.add("hidden");
});

async function uploadImage(blob, suffix) {
    const fileName = `${currentUser.id}/${Date.now()}_${suffix}.jpg`;
    const { error } = await supabaseClient.storage
        .from(STORAGE_BUCKET)
        .upload(fileName, blob, { contentType: "image/jpeg" });
    if (error) throw error;
    const { data } = supabaseClient.storage.from(STORAGE_BUCKET).getPublicUrl(fileName);
    return data.publicUrl;
}

window.openEditModal = function(id) {
    const c = allCards.find(x => x.id === id);
    if (!c) return;
    resetModalForNew();
    editCardId.value = c.id;
    document.getElementById("field-name").value = c.full_name || "";
    document.getElementById("field-company").value = c.company || "";
    document.getElementById("field-title").value = c.job_title || "";
    document.getElementById("field-phone").value = c.phone || "";
    document.getElementById("field-email").value = c.email || "";
    document.getElementById("field-address").value = c.address || "";
    document.getElementById("field-notes").value = c.notes || "";

    existingFrontUrl = c.image_url || "";
    existingBackUrl = c.image_back_url || "";
    if (existingFrontUrl) {
        frontPreview.innerHTML = `<img src="${escapeHtml(existingFrontUrl)}" alt="Front">`;
        btnRemoveFront.classList.remove("hidden");
    }
    if (existingBackUrl) {
        backPreview.innerHTML = `<img src="${escapeHtml(existingBackUrl)}" alt="Back">`;
        btnRemoveBack.classList.remove("hidden");
    }
    btnDeleteCard.classList.remove("hidden");
    modalTitle.textContent = "Chỉnh sửa cardvisit";
    cardModal.classList.remove("hidden");
};

function closeModal() { cardModal.classList.add("hidden"); }
btnCloseModal.addEventListener("click", closeModal);
modalBackdrop.addEventListener("click", closeModal);

cardForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    btnSaveCard.disabled = true;
    btnSaveCard.textContent = "Đang lưu...";
    try {
        let frontUrl = existingFrontUrl;
        let backUrl = existingBackUrl;
        if (frontFileBlob) frontUrl = await uploadImage(frontFileBlob, "front");
        if (backFileBlob) backUrl = await uploadImage(backFileBlob, "back");

        const payload = {
            user_id: currentUser.id,
            full_name: document.getElementById("field-name").value.trim(),
            company: document.getElementById("field-company").value.trim(),
            job_title: document.getElementById("field-title").value.trim(),
            phone: document.getElementById("field-phone").value.trim(),
            email: document.getElementById("field-email").value.trim(),
            address: document.getElementById("field-address").value.trim(),
            notes: document.getElementById("field-notes").value.trim(),
            image_url: frontUrl || null,
            image_back_url: backUrl || null,
            updated_at: new Date().toISOString()
        };

        const id = editCardId.value;
        if (id) {
            const { error } = await supabaseClient.from("card_contacts").update(payload).eq("id", id);
            if (error) throw error;
        } else {
            const { error } = await supabaseClient.from("card_contacts").insert([payload]);
            if (error) throw error;
        }
        closeModal();
        await loadCards();
    } catch (err) {
        alert("Lỗi khi lưu: " + err.message);
    } finally {
        btnSaveCard.disabled = false;
        btnSaveCard.textContent = "Lưu cardvisit";
    }
});

btnDeleteCard.addEventListener("click", async () => {
    const id = editCardId.value;
    if (!id || !confirm("Bạn chắc chắn muốn xóa cardvisit này?")) return;
    const { error } = await supabaseClient.from("card_contacts").delete().eq("id", id);
    if (error) return alert("Lỗi xóa: " + error.message);
    closeModal();
    await loadCards();
});

window.openLightbox = function(url) {
    lightboxImg.src = url;
    lightboxModal.classList.remove("hidden");
};
btnCloseLightbox.addEventListener("click", () => lightboxModal.classList.add("hidden"));
lightboxModal.addEventListener("click", (e) => { if (e.target === lightboxModal) lightboxModal.classList.add("hidden"); });

function escapeHtml(str) {
    if (!str) return "";
    return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

init();
