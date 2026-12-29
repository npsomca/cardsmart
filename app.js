// app.js
let currentUser = null;
let allCards = [];
let currentView = "all";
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

const searchInput = document.getElementById("search-input");
const btnClearSearch = document.getElementById("btn-clear-search");
const cardCount = document.getElementById("card-count");
const cardsContainer = document.getElementById("cards-container");
const loadingState = document.getElementById("loading-state");
const emptyState = document.getElementById("empty-state");
const tabButtons = document.querySelectorAll(".tab-btn");

const quickSnapInput = document.getElementById("quick-snap-input");
const btnQuickSnap = document.getElementById("btn-quick-snap");
const btnAddManual = document.getElementById("btn-add-manual");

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
    loadCards();
}

loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    authError.textContent = "";
    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;
    const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) authError.textContent = error.message;
    /*if (error) authError.textContent = "Sai email hoặc mật khẩu!";
});

btnLogout.addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
});

// Tải danh sách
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
    updateCompanySuggestions();
    renderCards();
}

function updateCompanySuggestions() {
    const companies = [...new Set(allCards.map(c => (c.company || "").trim()).filter(Boolean))].sort();
    companyDatalist.innerHTML = companies.map(c => `<option value="${escapeHtml(c)}">`).join("");
}

function getFilteredCards() {
    const q = searchInput.value.trim().toLowerCase();
    if (!q) return allCards;
    return allCards.filter(c => {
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

    if (currentView === "all") {
        cardsContainer.innerHTML = filtered.map(renderCardHtml).join("");
    } else {
        const groups = {};
        filtered.forEach(c => {
            const comp = (c.company || "").trim() || "Chưa rõ công ty";
            if (!groups[comp]) groups[comp] = [];
            groups[comp].push(c);
        });

        const sortedCompanies = Object.keys(groups).sort((a, b) => a.localeCompare(b, "vi"));
        cardsContainer.innerHTML = sortedCompanies.map(comp => {
            const items = groups[comp];
            const isOpen = searchInput.value.trim().length > 0 ? "" : "hidden";
            return `
                <div class="company-group">
                    <div class="company-header" onclick="toggleCompanyGroup(this)">
                        <span class="company-header-title">🏢 ${escapeHtml(comp)}</span>
                        <span class="badge">${items.length} thẻ</span>
                    </div>
                    <div class="company-cards ${isOpen}">
                        ${items.map(renderCardHtml).join("")}
                    </div>
                </div>
            `;
        }).join("");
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
        <div class="card-item">
            ${thumbHtml}
            <div class="card-info">
                <div class="card-name">${escapeHtml(c.full_name)}</div>
                <div class="card-meta">
                    ${c.job_title ? `<span>${escapeHtml(c.job_title)}</span>` : ""}
                    ${c.job_title && c.company ? " • " : ""}
                    ${c.company ? `<span class="card-company">${escapeHtml(c.company)}</span>` : ""}
                </div>
                ${c.phone ? `<div class="card-meta">📱 ${escapeHtml(c.phone)}</div>` : ""}
                ${c.notes ? `<div class="card-notes">📝 ${escapeHtml(c.notes)}</div>` : ""}
                <div class="card-actions">
                    ${callBtn}
                    ${zaloBtn}
                    ${vcfBtn}
                    ${backBtn}
                    <button type="button" class="action-chip" onclick="openEditModal('${c.id}')">✏️ Sửa</button>
                </div>
            </div>
        </div>
    `;
}

// Xuất file danh bạ .vcf để lưu thẳng vào iPhone/Android
window.downloadVcf = function(id) {
    const c = allCards.find(x => x.id === id);
    if (!c) return;
    const vcard = [
        "BEGIN:VCARD",
        "VERSION:3.0",
        `FN:${c.full_name || ""}`,
        `ORG:${c.company || ""}`,
        `TITLE:${c.job_title || ""}`,
        `TEL;TYPE=CELL:${c.phone || ""}`,
        `EMAIL:${c.email || ""}`,
        `ADR:;;${c.address || ""}`,
        `NOTE:${c.notes || ""}`,
        "END:VCARD"
    ].join("\n");

    const blob = new Blob([vcard], { type: "text/vcard;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(c.full_name || "contact").replace(/\s+/g, "_")}.vcf`;
    a.click();
    URL.revokeObjectURL(url);
};

searchInput.addEventListener("input", () => {
    btnClearSearch.classList.toggle("hidden", !searchInput.value);
    renderCards();
});

btnClearSearch.addEventListener("click", () => {
    searchInput.value = "";
    btnClearSearch.classList.add("hidden");
    renderCards();
});

tabButtons.forEach(btn => {
    btn.addEventListener("click", () => {
        tabButtons.forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        currentView = btn.dataset.view;
        renderCards();
    });
});

// Nén ảnh & chuyển sang Base64 để gửi AI
function compressImage(file, maxWidth = 1200, quality = 0.78) {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                let width = img.width;
                let height = img.height;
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

// Gọi API AI đọc cardvisit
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

        if (!res.ok) throw new Error(json.error || "Lỗi AI");

        const info = json.data || {};
        if (info.full_name) document.getElementById("field-name").value = info.full_name;
        if (info.company) document.getElementById("field-company").value = info.company;
        if (info.job_title) document.getElementById("field-title").value = info.job_title;
        if (info.phone) document.getElementById("field-phone").value = info.phone;
        if (info.email) document.getElementById("field-email").value = info.email;
        if (info.address) document.getElementById("field-address").value = info.address;

        aiStatus.textContent = "✅ AI đã đọc xong! Bạn kiểm tra lại và bấm Lưu.";
    } catch (err) {
        aiStatus.textContent = "⚠️ Không tự đọc được ảnh (" + err.message + "), bạn vui lòng nhập tay.";
    }
}

// Nút Chụp & Tự đọc AI 1 chạm
btnQuickSnap.addEventListener("click", () => quickSnapInput.click());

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

// Nút thêm thủ công
btnAddManual.addEventListener("click", () => {
    resetModalForNew();
    cardModal.classList.remove("hidden");
});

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

// Chọn/chụp ảnh trong modal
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
    frontFileBlob = null;
    existingFrontUrl = "";
    frontInput.value = "";
    frontPreview.innerHTML = "<span>📷 Chụp mặt trước</span>";
    btnRemoveFront.classList.add("hidden");
});

btnRemoveBack.addEventListener("click", () => {
    backFileBlob = null;
    existingBackUrl = "";
    backInput.value = "";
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

