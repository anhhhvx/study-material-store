const API_BASE = "/api";
const BANNED_WORDS = ["tệ", "xấu", "lừa đảo"];

const CATEGORY_META = {
    it: { name: "Tài liệu IT", description: "Tài liệu lập trình, hệ điều hành, cấu trúc dữ liệu và các học phần công nghệ thông tin." },
    kinhte: { name: "Tài liệu Kinh tế", description: "Tài liệu kế toán, marketing, quản trị kinh doanh và các môn thuộc khối kinh tế." },
    ngoaingu: { name: "Ngoại ngữ", description: "Tài liệu học ngoại ngữ theo từng chứng chỉ và kỹ năng thực hành." },
    kythuat: { name: "Kỹ thuật", description: "Tài liệu cơ khí, điện tử, tự động hóa và các chuyên ngành kỹ thuật ứng dụng." },
    khoahoc: { name: "Khoa học tự nhiên", description: "Tài liệu toán, vật lý, hóa học dành cho sinh viên và người tự học." },
    kynang: { name: "Kỹ năng mềm", description: "Tài liệu về giao tiếp, thuyết trình, viết CV và phát triển kỹ năng nghề nghiệp." }
};

document.addEventListener("DOMContentLoaded", async () => {
    await loadSharedLayout();
    bindBackToTop();
    bindGlobalSearch();
    await refreshCartCount();

    const page = document.body.dataset.page;
    if (page === "home") await initHomePage();
    if (page === "category") await initCategoryPage();
    if (page === "product-detail") await initProductDetailPage();
    if (page === "about-contact") bindContactForm();
    if (page === "admin") await initAdminPage();
});

async function loadSharedLayout() {
    await Promise.all([
        injectPartial("site-header", "header_setup.html"),
        injectPartial("site-footer", "footer_setup.html")
    ]);
}

async function injectPartial(targetId, fileName) {
    const target = document.getElementById(targetId);
    if (!target) return;
    const response = await fetch(fileName);
    target.innerHTML = await response.text();
}

function bindBackToTop() {
    const backToTopBtn = document.getElementById("backToTop");
    if (!backToTopBtn) return;

    window.addEventListener("scroll", () => {
        backToTopBtn.style.display = window.scrollY > 300 ? "flex" : "none";
    });

    backToTopBtn.addEventListener("click", () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
    });
}

function bindGlobalSearch() {
    document.addEventListener("submit", (event) => {
        const form = event.target;
        if (form.id !== "globalSearchForm") return;
        event.preventDefault();
        const keyword = document.getElementById("globalSearchInput").value.trim();
        const url = new URL("category-it.html", window.location.href);
        if (keyword) url.searchParams.set("search", keyword);
        window.location.href = url.pathname + url.search;
    });
}

async function initHomePage() {
    const data = await fetchJson(`${API_BASE}/products`);
    renderHomeCategories(data.products);
    renderHomeSections(data.products);
    showHomePopup();
}

function renderHomeCategories(products) {
    const container = document.getElementById("categoryHighlights");
    if (!container) return;

    const counts = Object.entries(CATEGORY_META).map(([key, meta]) => {
        const total = products.filter((product) => product.category === key && product.active !== false).length;
        return `
            <a class="stat-card" href="category-it.html?category=${encodeURIComponent(key)}">
                <strong>${meta.name}</strong>
                <span>${total} tài liệu</span>
            </a>
        `;
    });

    container.innerHTML = counts.join("");
}

function renderHomeSections(products) {
    const container = document.getElementById("homeSections");
    if (!container) return;

    const sections = Object.entries(CATEGORY_META).map(([key, meta]) => {
        const items = products.filter((product) => product.category === key && product.active !== false).slice(0, 4);
        return `
            <section class="section-block">
                <div class="section-heading">
                    <h3>${meta.name}</h3>
                    <a href="category-it.html?category=${encodeURIComponent(key)}">Xem toàn bộ</a>
                </div>
                <div class="doc-grid">
                    ${items.map(renderProductCard).join("")}
                </div>
            </section>
        `;
    });

    container.innerHTML = sections.join("");
    bindCardEvents(container);
}

function showHomePopup() {
    if (window.location.pathname.endsWith("index.html") || window.location.pathname === "/") {
        setTimeout(() => {
            alert("Ưu đãi độc quyền: Giáo trình HTML/CSS thực chiến đang giảm 35%. Xem ngay trong danh mục IT.");
        }, 60000);
    }
}

async function initCategoryPage() {
    const data = await fetchJson(`${API_BASE}/products`);
    const defaultCategory = document.body.dataset.category || "it";
    const params = new URLSearchParams(window.location.search);
    const selectedCategory = params.get("category") || defaultCategory;
    const selectedSubcategory = params.get("subcategory") || "";
    const search = params.get("search") || "";

    populateCategorySelect(data.products, selectedCategory);
    populateSubcategorySelect(data.products, selectedCategory, selectedSubcategory);

    document.getElementById("searchInput").value = search;
    document.getElementById("categorySelect").addEventListener("change", (event) => {
        populateSubcategorySelect(data.products, event.target.value, "");
    });

    document.getElementById("categoryFilterForm").addEventListener("submit", (event) => {
        event.preventDefault();
        const url = new URL(window.location.href);
        const category = document.getElementById("categorySelect").value;
        const subcategory = document.getElementById("subcategorySelect").value;
        const keyword = document.getElementById("searchInput").value.trim();

        url.searchParams.set("category", category);
        if (subcategory) url.searchParams.set("subcategory", subcategory);
        else url.searchParams.delete("subcategory");
        if (keyword) url.searchParams.set("search", keyword);
        else url.searchParams.delete("search");
        window.location.href = url.pathname + url.search;
    });

    renderCategoryState(selectedCategory);
    renderCategoryProducts(data.products, { category: selectedCategory, subcategory: selectedSubcategory, search });
}

function populateCategorySelect(products, selectedCategory) {
    const select = document.getElementById("categorySelect");
    const categories = Object.keys(CATEGORY_META);
    select.innerHTML = categories.map((category) => `
        <option value="${category}" ${category === selectedCategory ? "selected" : ""}>${CATEGORY_META[category].name}</option>
    `).join("");
}

function populateSubcategorySelect(products, category, selectedSubcategory) {
    const select = document.getElementById("subcategorySelect");
    const subcategories = [...new Set(products.filter((product) => product.category === category).map((product) => product.subcategory))];
    select.innerHTML = [`<option value="">Tất cả</option>`].concat(
        subcategories.map((subcategory) => `<option value="${escapeHtml(subcategory)}" ${subcategory === selectedSubcategory ? "selected" : ""}>${subcategory}</option>`)
    ).join("");
}

function renderCategoryState(category) {
    const title = document.getElementById("categoryTitle");
    const description = document.getElementById("categoryDescription");
    if (!CATEGORY_META[category]) return;
    title.textContent = CATEGORY_META[category].name;
    description.textContent = CATEGORY_META[category].description;
}

function renderCategoryProducts(products, filters) {
    const container = document.getElementById("categoryProducts");
    const emptyState = document.getElementById("emptyCategoryState");
    const countLabel = document.getElementById("categoryCount");

    const filtered = products.filter((product) => {
        if (product.active === false) return false;
        if (filters.category && product.category !== filters.category) return false;
        if (filters.subcategory && product.subcategory !== filters.subcategory) return false;
        if (filters.search && !product.title.toLowerCase().includes(filters.search.toLowerCase())) return false;
        return true;
    });

    countLabel.textContent = `Danh sách sản phẩm (${filtered.length})`;
    container.innerHTML = filtered.map(renderProductCard).join("");
    emptyState.classList.toggle("hidden", filtered.length > 0);
    bindCardEvents(container);
}

async function initProductDetailPage() {
    const params = new URLSearchParams(window.location.search);
    const productId = params.get("id") || "it-web-01";
    const product = await fetchJson(`${API_BASE}/products/${productId}`);

    document.getElementById("productTitle").textContent = product.title;
    document.getElementById("productMeta").textContent = `Tác giả: ${product.author} - Định dạng: ${product.format} - Số trang: ${product.pages}`;
    document.getElementById("productPrice").innerHTML = formatPrice(product.price) + (product.originalPrice ? ` <del>${formatPrice(product.originalPrice)}</del>` : "");
    document.getElementById("productSummary").textContent = product.summary;
    document.getElementById("productImage").src = product.image;
    document.getElementById("productImage").alt = product.title;
    document.getElementById("productDescription").innerHTML = product.description.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
    document.getElementById("productBreadcrumb").innerHTML = `
        <a href="index.html">Trang chủ</a>
        <span>></span>
        <a href="category-it.html?category=${encodeURIComponent(product.category)}">${CATEGORY_META[product.category].name}</a>
        <span>></span>
        <strong>${escapeHtml(product.title)}</strong>
    `;

    const badge = document.getElementById("productBadge");
    if (product.badge) {
        badge.textContent = product.badge;
        badge.classList.remove("hidden");
    }

    const thumbs = document.getElementById("productThumbs");
    thumbs.innerHTML = [product.image].concat(product.gallery || []).map((image) => `
        <button class="thumb-btn" type="button" data-image="${image}">
            <img src="${image}" alt="Ảnh minh họa">
        </button>
    `).join("");
    thumbs.addEventListener("click", (event) => {
        const button = event.target.closest(".thumb-btn");
        if (!button) return;
        document.getElementById("productImage").src = button.dataset.image;
    });

    document.getElementById("productAddCartBtn").addEventListener("click", async () => {
        await fetchJson(`${API_BASE}/cart`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ productId, quantity: 1 })
        });
        await refreshCartCount();
        alert("Đã thêm sản phẩm vào giỏ hàng.");
    });

    bindCommentForm(productId);
    await loadComments(productId);
    renderRelatedProducts(product);
}

function bindCommentForm(productId) {
    const form = document.getElementById("commentForm");
    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const name = document.getElementById("cmtName").value.trim();
        const email = document.getElementById("cmtEmail").value.trim();
        const content = document.getElementById("cmtContent").value.trim();

        if (!name || !email || !content) {
            alert("Bạn cần nhập đầy đủ tên, email và nội dung bình luận.");
            return;
        }

        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailPattern.test(email)) {
            alert("Email không hợp lệ.");
            return;
        }

        if (content.length < 100) {
            alert("Nội dung bình luận phải có ít nhất 100 ký tự.");
            return;
        }

        const lower = content.toLowerCase();
        if (BANNED_WORDS.some((word) => lower.includes(word))) {
            alert("Bình luận chứa từ ngữ không được phép.");
            return;
        }

        await fetchJson(`${API_BASE}/comments`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ productId, name, email, content })
        });

        form.reset();
        await loadComments(productId);
        alert("Gửi bình luận thành công.");
    });
}

async function loadComments(productId) {
    const data = await fetchJson(`${API_BASE}/comments?productId=${encodeURIComponent(productId)}`);
    const list = document.getElementById("commentList");
    list.innerHTML = data.comments.map((comment) => `
        <article class="comment-item">
            <div class="comment-head">
                <strong>${escapeHtml(comment.name)}</strong>
                <span>${formatDate(comment.createdAt)}</span>
            </div>
            <p>${escapeHtml(comment.content)}</p>
        </article>
    `).join("");
}

async function renderRelatedProducts(product) {
    const data = await fetchJson(`${API_BASE}/products?category=${encodeURIComponent(product.category)}`);
    const related = data.products.filter((item) => item.id !== product.id).slice(0, 4);
    const container = document.getElementById("relatedProducts");
    container.innerHTML = related.map(renderProductCard).join("");
    bindCardEvents(container);
}

function bindContactForm() {
    const form = document.getElementById("contactForm");
    const status = document.getElementById("contactStatus");
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const payload = {
            name: document.getElementById("contactName").value.trim(),
            email: document.getElementById("contactEmail").value.trim(),
            subject: document.getElementById("contactSubject").value.trim(),
            message: document.getElementById("contactMessage").value.trim()
        };

        if (Object.values(payload).some((value) => !value)) {
            status.textContent = "Vui lòng nhập đầy đủ thông tin liên hệ.";
            status.className = "form-status error";
            return;
        }

        await fetchJson(`${API_BASE}/contact`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        form.reset();
        status.textContent = "Đã gửi ý kiến liên hệ thành công.";
        status.className = "form-status success";
    });
}

async function initAdminPage() {
    populateAdminCategorySelect();
    bindAdminModal();
    await loadAdminProducts();
}

function populateAdminCategorySelect() {
    const select = document.getElementById("productCategoryInput");
    select.innerHTML = Object.entries(CATEGORY_META).map(([key, meta]) => `
        <option value="${key}">${meta.name}</option>
    `).join("");
}

function bindAdminModal() {
    const modal = document.getElementById("productModal");
    const openButton = document.getElementById("openCreateModalBtn");
    const closeButton = document.getElementById("closeModalBtn");
    const cancelButton = document.getElementById("cancelModalBtn");
    const form = document.getElementById("adminProductForm");

    const closeModal = () => {
        modal.classList.add("hidden");
        modal.setAttribute("aria-hidden", "true");
        form.reset();
        document.getElementById("productId").value = "";
        document.getElementById("modalTitle").textContent = "Thêm sản phẩm";
        document.getElementById("adminFormStatus").textContent = "";
    };

    openButton.addEventListener("click", () => {
        modal.classList.remove("hidden");
        modal.setAttribute("aria-hidden", "false");
    });

    closeButton.addEventListener("click", closeModal);
    cancelButton.addEventListener("click", closeModal);

    modal.addEventListener("click", (event) => {
        if (event.target === modal) closeModal();
    });

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const status = document.getElementById("adminFormStatus");
        const id = document.getElementById("productId").value;
        const payload = collectAdminForm();

        try {
            const method = id ? "PUT" : "POST";
            const url = id ? `${API_BASE}/admin/products/${id}` : `${API_BASE}/admin/products`;
            await fetchJson(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });

            status.textContent = "Lưu sản phẩm thành công.";
            status.className = "form-status success";
            await loadAdminProducts();
            setTimeout(closeModal, 600);
        } catch (error) {
            status.textContent = error.message;
            status.className = "form-status error";
        }
    });
}

function collectAdminForm() {
    return {
        title: document.getElementById("productTitleInput").value.trim(),
        category: document.getElementById("productCategoryInput").value,
        subcategory: document.getElementById("productSubcategoryInput").value.trim(),
        price: Number(document.getElementById("productPriceInput").value),
        originalPrice: Number(document.getElementById("productOriginalPriceInput").value || 0),
        pages: Number(document.getElementById("productPagesInput").value),
        format: document.getElementById("productFormatInput").value.trim(),
        author: document.getElementById("productAuthorInput").value.trim(),
        badge: document.getElementById("productBadgeInput").value.trim(),
        image: document.getElementById("productImageInput").value.trim(),
        summary: document.getElementById("productSummaryInput").value.trim(),
        description: document.getElementById("productDescriptionInput").value.split("\n").map((item) => item.trim()).filter(Boolean)
    };
}

async function loadAdminProducts() {
    const data = await fetchJson(`${API_BASE}/admin/products`);
    const rows = document.getElementById("adminProductRows");
    const summary = document.getElementById("adminSummary");

    const activeProducts = data.products.filter((product) => product.active !== false);
    summary.innerHTML = `
        <article class="stat-card">
            <strong>${data.products.length}</strong>
            <span>Tổng sản phẩm</span>
        </article>
        <article class="stat-card">
            <strong>${activeProducts.length}</strong>
            <span>Đang hiển thị</span>
        </article>
        <article class="stat-card">
            <strong>${data.products.reduce((sum, item) => sum + (item.soldCount || 0), 0)}</strong>
            <span>Lượt đã bán/chọn</span>
        </article>
    `;

    rows.innerHTML = data.products.map((product) => `
        <tr data-id="${product.id}">
            <td>${escapeHtml(product.title)}</td>
            <td>${CATEGORY_META[product.category]?.name || product.category}<br><span class="table-note">${escapeHtml(product.subcategory)}</span></td>
            <td>${formatPrice(product.price)}</td>
            <td>${product.soldCount || 0}</td>
            <td>${product.active === false ? "Đã ẩn" : "Đang bán"}</td>
            <td class="table-actions">
                <button class="btn-small" type="button" data-action="edit">Sửa</button>
                <button class="btn-small danger" type="button" data-action="delete">Xóa</button>
            </td>
        </tr>
    `).join("");

    rows.onclick = async (event) => {
        const button = event.target.closest("button[data-action]");
        if (!button) return;
        const row = button.closest("tr");
        const id = row.dataset.id;
        const product = data.products.find((item) => item.id === id);

        if (button.dataset.action === "edit") openEditModal(product);
        if (button.dataset.action === "delete") {
            await fetchJson(`${API_BASE}/admin/products/${id}`, { method: "DELETE" });
            row.remove();
            await loadAdminProducts();
        }
    };
}

function openEditModal(product) {
    const modal = document.getElementById("productModal");
    document.getElementById("modalTitle").textContent = "Chỉnh sửa sản phẩm";
    document.getElementById("productId").value = product.id;
    document.getElementById("productTitleInput").value = product.title;
    document.getElementById("productCategoryInput").value = product.category;
    document.getElementById("productSubcategoryInput").value = product.subcategory;
    document.getElementById("productPriceInput").value = product.price;
    document.getElementById("productOriginalPriceInput").value = product.originalPrice || "";
    document.getElementById("productPagesInput").value = product.pages;
    document.getElementById("productFormatInput").value = product.format;
    document.getElementById("productAuthorInput").value = product.author;
    document.getElementById("productBadgeInput").value = product.badge || "";
    document.getElementById("productImageInput").value = product.image;
    document.getElementById("productSummaryInput").value = product.summary;
    document.getElementById("productDescriptionInput").value = product.description.join("\n");
    modal.classList.remove("hidden");
    modal.setAttribute("aria-hidden", "false");
}

function renderProductCard(product) {
    return `
        <article class="doc-item" data-product-id="${product.id}">
            ${product.badge ? `<span class="doc-promo">${escapeHtml(product.badge)}</span>` : ""}
            <img src="${product.image}" alt="${escapeHtml(product.title)}" class="doc-img">
            <a href="product-detail.html?id=${encodeURIComponent(product.id)}" class="doc-title">${escapeHtml(product.title)}</a>
            <div class="doc-subtitle">${escapeHtml(product.subcategory)}</div>
            <div class="doc-price">${formatPrice(product.price)} ${product.originalPrice ? `<del>${formatPrice(product.originalPrice)}</del>` : ""}</div>
            <button class="btn-add-cart js-add-cart" type="button" data-product-id="${product.id}">Thêm vào giỏ</button>
        </article>
    `;
}

function bindCardEvents(scope) {
    scope.querySelectorAll(".js-add-cart").forEach((button) => {
        button.addEventListener("click", async () => {
            await fetchJson(`${API_BASE}/cart`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ productId: button.dataset.productId, quantity: 1 })
            });
            await refreshCartCount();
        });
    });
}

async function refreshCartCount() {
    const badge = document.getElementById("cart-count");
    if (!badge) return;
    const cart = await fetchJson(`${API_BASE}/cart`);
    badge.textContent = cart.count || 0;
    badge.classList.add("pulse");
    setTimeout(() => badge.classList.remove("pulse"), 200);
}

async function fetchJson(url, options = {}) {
    const response = await fetch(url, options);
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "Có lỗi xảy ra.");
    return data;
}

function formatPrice(value) {
    return Number(value).toLocaleString("vi-VN") + " VNĐ";
}

function formatDate(isoString) {
    return new Date(isoString).toLocaleString("vi-VN");
}

function escapeHtml(value) {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}
