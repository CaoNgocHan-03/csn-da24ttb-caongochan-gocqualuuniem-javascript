import { setupDetailExtras, cardStats } from "./detail-extras.js";
import { getProducts } from "./products.js";
import "./auth-ui.js";
import { getCurrentUser, isAdmin } from "./auth.js";
import { getStock, findOutOfStock, placeOrder, addMessage } from "./shop-data.js";
import { showAlert } from "./dialog.js";
import { paymentStatusText, printInvoice } from "./invoice.js";
import { initSlider } from './slider.js';
initSlider('aboutSlider');

const alert = showAlert;
// Lấy các phần tử HTML
const productGrid = document.querySelector("#product-grid");
const productCount = document.querySelector("#product-count");
const headerSearchForm = document.querySelector("#header-search-form");
const headerSearchInput = document.querySelector("#header-search-input");

const searchInputs = [headerSearchInput].filter(Boolean);
const searchForms = [headerSearchForm].filter(Boolean);

const priceFilter = document.querySelector("#price-filter");
const sortProducts = document.querySelector("#sort-products");
const resetProductFilters = document.querySelector("#reset-product-filters");
const categoryCards = document.querySelectorAll(".category-card");

const detailOverlay = document.querySelector("#detail-overlay");
const cartOverlay = document.querySelector("#cart-overlay");

// Định dạng tiền Việt Nam
const formatMoney = (value) => {
    return new Intl.NumberFormat("vi-VN").format(value) + "đ";
};

// Tránh đưa nội dung dữ liệu trực tiếp vào HTML
function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, (character) => {
        const characters = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return characters[character];
    });
}

// Dữ liệu và trạng thái
let products = [];
// Giỏ hàng được lưu để không mất khi tải lại trang
const CART_KEY = "gqln_cart";

function loadCart() {
    try {
        const data = JSON.parse(localStorage.getItem(CART_KEY) || "[]");

        if (!Array.isArray(data)) return [];

        return data
            .filter((item) => item && item.id && Number(item.price) >= 0)
            .map((item) => ({
                ...item,
                // Không vượt quá số hàng còn trong kho
                quantity: Math.min(
                    Math.floor(Number(item.quantity)) || 0,
                    getStock(item.id)
                )
            }))
            .filter((item) => item.quantity > 0);
    } catch (error) {
        return [];
    }
}

function saveCart() {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
}

let cart = loadCart();
let selectedProduct = null;
let detailQuantity = 1;
let activeCategory = "";
let activeGiftGuide = "";
let searchKeyword = "";

const giftGuideProducts = {
    birthday: [
        "GQ004", "GQ005", "GQ006",
        "GQ010", "GQ011", "GQ012",
        "GQ013", "GQ014",
        "GQ028", "GQ029"            // Đồng hồ để bàn
    ],

    anniversary: [
        "GQ007", "GQ008", "GQ009",
        "GQ013", "GQ014",
        "GQ021", "GQ022", "GQ023",  // Đĩa sứ
        "GQ024", "GQ025", "GQ026", "GQ027",
        "GQ034", "GQ035"
    ],

    thanks: [
        "GQ001", "GQ002", "GQ003",
        "GQ015", "GQ016", "GQ017",
        "GQ018", "GQ019", "GQ020",  // Nón lá
        "GQ030", "GQ031"
    ],

    friends: [
        "GQ001", "GQ002", "GQ003",
        "GQ010", "GQ011", "GQ012",
        "GQ032", "GQ033"
    ]
};

const CART_ICON = `
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
         stroke="currentColor" stroke-width="2"
         stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="9" cy="21" r="1"></circle>
        <circle cx="19" cy="21" r="1"></circle>
        <path d="M2 3h3l3 13h11l3-9H6"></path>
        <path d="M14 8v5M11.5 10.5h5"></path>
    </svg>`;
    
// Hiển thị sản phẩm
function renderProducts(productList) {
    productCount.textContent = `${productList.length} sản phẩm`;

    if (productList.length === 0) {
        productGrid.innerHTML = `
            <p class="empty-state">
                Không tìm thấy sản phẩm phù hợp.
                Hãy thử từ khóa hoặc mức giá khác.
            </p>
        `;
        return;
    }

    productGrid.innerHTML = productList.map((product) => `
        <article class="product-card">
            <div class="product-image">
                <img
                    src="${escapeHTML(product.image)}"
                    alt="${escapeHTML(product.name)}"
                    loading="lazy"
                    onerror="this.src='https://placehold.co/600x600/f3e7e8/70243d?text=Goc+Qua+Luu+Niem'">

                <span class="product-tag">
                    ${escapeHTML(product.badge)}
                </span>
            </div>

            <div class="product-info">
                <span class="product-type">
                    ${escapeHTML(product.categoryLabel)}
                </span>

                <h3>${escapeHTML(product.name)}</h3>
                    

                <p>${escapeHTML(product.description)}</p>
                ${cardStats(product.id)}

                <div class="product-bottom">
                    <strong>${formatMoney(product.price)}</strong>

                    <div class="product-actions">
                        <button
                            class="detail-button"
                            type="button"
                            data-detail="${escapeHTML(product.id)}">
                            Xem chi tiết
                        </button>

                        <button
                            class="add-cart-button"
                            type="button"
                            data-add="${escapeHTML(product.id)}"
                            aria-label="Thêm sản phẩm vào giỏ hàng">
                            ${CART_ICON}
                        </button>
                    </div>
                </div>
            </div>
        </article>
    `).join("");
}




// Tìm kiếm và lọc sản phẩm
function applyFilters() {
    const normalizeText = (text) => {
        return String(text || "")
            .toLocaleLowerCase("vi")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/đ/g, "d");
    };

    const keyword = normalizeText(searchKeyword.trim());
    const selectedPrice = priceFilter.value;

    let filteredProducts = products.filter((product) => {
        const productName = normalizeText(product.name);
        const matchesName =
    keyword === "" ||
    (keyword.length === 1
        ? productName.startsWith(keyword)
        : (" " + productName).includes(" " + keyword));

        const matchesCategory =
            keyword !== "" ||
            activeCategory === "" ||
            product.category === activeCategory;

        const matchesGiftGuide =
            activeGiftGuide === "" ||
            giftGuideProducts[activeGiftGuide].includes(product.id);

        let matchesPrice = true;

        if (selectedPrice === "under-100") {
    matchesPrice = product.price < 100000;
} else if (selectedPrice === "100-300") {
    matchesPrice =
        product.price >= 100000 &&
        product.price <= 300000;
} else if (selectedPrice === "300-500") {
    matchesPrice =
        product.price > 300000 &&
        product.price <= 500000;
} else if (selectedPrice === "over-500") {
    matchesPrice = product.price > 500000;
}

        return (
            matchesName &&
            matchesCategory &&
            matchesGiftGuide &&
            matchesPrice
        );
    });

// Sắp xếp sản phẩm
const selectedSort = sortProducts.value;

if (selectedSort === "price-asc") {
    filteredProducts.sort((a, b) => Number(a.price) - Number(b.price));
} else if (selectedSort === "price-desc") {
    filteredProducts.sort((a, b) => Number(b.price) - Number(a.price));
} else if (selectedSort === "name-asc") {
    filteredProducts.sort((a, b) =>
        a.name.localeCompare(b.name, "vi")
    );
}else if (selectedSort === "name-desc") {
    filteredProducts.sort((a, b) =>
        b.name.localeCompare(a.name, "vi")
    );
} else if (keyword !== "") {
    // Mặc định: đưa tên bắt đầu bằng từ khóa lên đầu
    filteredProducts.sort((a, b) => {
        const aStarts = normalizeText(a.name).startsWith(keyword) ? 0 : 1;
        const bStarts = normalizeText(b.name).startsWith(keyword) ? 0 : 1;
        return aStarts - bStarts;
    });
}

renderProducts(filteredProducts);
}

// Chọn danh mục
categoryCards.forEach((card) => {
    card.addEventListener("click", () => {
        const category = card.dataset.category;

        if (!category) {
            console.warn("Thẻ này thiếu data-category:", card);
            return;
        }

        activeCategory = category;

        // Xóa các bộ lọc cũ để không lọc chồng
        activeGiftGuide = "";
        searchKeyword = "";
        hasScrolledForSearch = false;
        searchInputs.forEach((input) => (input.value = ""));
        priceFilter.value = "all";
        productGrid.style.minHeight = "";

        document.querySelectorAll(".gift-guide-btn").forEach((button) => {
            button.classList.remove("active");
        });

        categoryCards.forEach((item) => {
            item.classList.toggle("active", item === card);
        });

        applyFilters();

        document.querySelector("#san-pham")?.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    });
});


let hasScrolledForSearch = false;

function handleSearch(input) {
    searchKeyword = input.value;

    searchInputs.forEach((item) => {
        if (item !== input) item.value = searchKeyword;
    });

    activeGiftGuide = "";
    activeCategory = "";

    document.querySelectorAll(".gift-guide-btn").forEach((button) => {
        button.classList.remove("active");
    });

    document.querySelectorAll(".category-card").forEach((card) => {
        card.classList.remove("active");
    });

    // Xóa hết chữ: mở khóa chiều cao, hiện lại toàn bộ sản phẩm
    if (searchKeyword.trim() === "") {
        hasScrolledForSearch = false;
        productGrid.style.minHeight = "";
        applyFilters();
        return;
    }

    // Khóa chiều cao danh sách (chỉ tăng, không giảm) để trang không bị ngắn lại
    const lockedHeight = Math.max(
        parseInt(productGrid.style.minHeight) || 0,
        productGrid.offsetHeight
    );
       productGrid.style.minHeight = lockedHeight + "px";

    const toolbarEl = document.querySelector(".product-toolbar");
    const topBefore = toolbarEl.getBoundingClientRect().top;

    applyFilters();

    // Từ chữ thứ hai trở đi: kéo trang về đúng vị trí cũ
    if (hasScrolledForSearch) {
        const keepPosition = () => {
            const diff = toolbarEl.getBoundingClientRect().top - topBefore;
            if (Math.abs(diff) > 0.5) {
                window.scrollBy({ top: diff, left: 0, behavior: "instant" });
            }
        };
        keepPosition();
        requestAnimationFrame(keepPosition);
        setTimeout(keepPosition, 100);
    }

    // Chỉ cuộn một lần, ở chữ đầu tiên (hoặc khi nhấn Enter)
    if (hasScrolledForSearch) return;
    hasScrolledForSearch = true;

    const toolbar = document.querySelector(".product-toolbar");
    const header = document.querySelector(".header");
    const offset = (header ? header.offsetHeight : 0) + 15;
    const top = toolbar.getBoundingClientRect().top + window.pageYOffset - offset;
    window.scrollTo({ top: top, behavior: "instant" });
}

// Tìm kiếm tự động khi gõ
searchInputs.forEach((input) => {
    input.addEventListener("input", () => {
        handleSearch(input);
    });
});

// Nhấn Enter hoặc bấm kính lúp (luôn cuộn đến kết quả)
searchForms.forEach((form) => {
    form.addEventListener("submit", (event) => {
        event.preventDefault();

        const input = form.querySelector('input[type="search"]');

        if (input) {
            hasScrolledForSearch = false;
            handleSearch(input);
        }
    });
});

// Lọc giá và tự động cuộn đến kết quả
priceFilter.addEventListener("change", () => {
    applyFilters();

    const toolbar = document.querySelector(".product-toolbar");
    const header = document.querySelector(".header");
    const offset = (header ? header.offsetHeight : 0) + 15;
    const top = toolbar.getBoundingClientRect().top + window.pageYOffset - offset;
    window.scrollTo({ top: top, behavior: "instant" });
});

// Sắp xếp sản phẩm
sortProducts.addEventListener("change", () => {
    applyFilters();

    const toolbar = document.querySelector(".product-toolbar");
    const header = document.querySelector(".header");
    const offset = (header ? header.offsetHeight : 0) + 15;
    const top = toolbar.getBoundingClientRect().top + window.pageYOffset - offset;
    window.scrollTo({ top: top, behavior: "instant" });
});

// Xóa bộ lọc
resetProductFilters.addEventListener("click", () => {
    priceFilter.value = "all";
    sortProducts.value = "default";
    applyFilters();
});

// Mở chi tiết sản phẩm
function openDetail(product) {
    if (!product) return;

    selectedProduct = product;
    detailQuantity = 1;

    document.querySelector("#detail-image").src = product.image;
    document.querySelector("#detail-image").alt = product.name;

    document.querySelector("#detail-type").textContent =
        product.categoryLabel;

    document.querySelector("#detail-name").textContent =
        product.name;

    document.querySelector("#detail-description").textContent =
        product.description;

    document.querySelector("#detail-price").textContent =
        formatMoney(product.price);

    document.querySelector("#detail-quantity").textContent =
        detailQuantity;

        // Hiện tình trạng kho dưới giá
    let stockText = document.querySelector("#detail-stock");

    if (!stockText) {
        stockText = document.createElement("p");
        stockText.id = "detail-stock";
        document.querySelector("#detail-price").after(stockText);
    }

    const stock = getStock(product.id);
    stockText.textContent = stock === 0 ? "Hết hàng" : `Còn ${stock} sản phẩm`;
    stockText.classList.toggle("low", stock <= 5);

    // Hết hàng thì khóa nút thêm vào giỏ
    document.querySelector("#detail-add-cart").disabled = stock === 0;
        let extra = document.querySelector("#detail-extra");
    if (!extra) {
        extra = document.createElement("div");
        extra.id = "detail-extra";
        extra.innerHTML = `
            <p id="detail-material"></p>
            <label>Lời nhắn thiệp (nếu có)
                <input type="text" id="detail-note" maxlength="100"
                    placeholder="Ví dụ: Chúc mừng sinh nhật!">
            </label>
                        <label><input type="checkbox" id="detail-wrap"> Gói quà thắt nơ tặng kèm</label>
        `;
        document.querySelector("#detail-add-cart").before(extra);
    }
        // Đưa dòng "Chất liệu" lên ngay dưới phần mô tả
    const info = document.querySelector("#detail-add-cart").parentElement;
    const title = info.querySelector("h1, h2, h3");
    const description = title?.nextElementSibling;
    description?.after(document.querySelector("#detail-material"));

    // Nút chọn nhanh lời chúc
    const noteInput = document.querySelector("#detail-note");
    if (!document.querySelector("#detail-wishes")) {
        const wishes = document.createElement("div");
        wishes.id = "detail-wishes";
        [["Sinh nhật", "Chúc mừng sinh nhật!"],
         ["Tốt nghiệp", "Chúc mừng tốt nghiệp!"],
         ["Cảm ơn", "Cảm ơn bạn nhiều!"]]
            .forEach(([label, message]) => {
                const button = document.createElement("button");
                button.type = "button";
                button.textContent = label;
                button.onclick = () => { noteInput.value = message; };
                wishes.append(button);
            });
        noteInput.closest("label").after(wishes);
    }

    document.querySelector("#detail-material").textContent =
        product.material ? "Chất liệu: " + product.material : "";
    document.querySelector("#detail-note").value = "";
    document.querySelector("#detail-wrap").checked = false;
    setupDetailExtras(product);
    detailOverlay.classList.add("show");
    detailOverlay.setAttribute("aria-hidden", "false");
}

// Đóng chi tiết
function closeDetail() {
    detailOverlay.classList.remove("show");
    detailOverlay.setAttribute("aria-hidden", "true");
}

document.querySelector("#detail-close").addEventListener(
    "click",
    closeDetail
);

detailOverlay.addEventListener("click", (event) => {
    if (event.target === detailOverlay) {
        closeDetail();
    }
});

// Tăng số lượng trong chi tiết
document.querySelector("#detail-minus").addEventListener("click", () => {
    detailQuantity = Math.max(1, detailQuantity - 1);

    document.querySelector("#detail-quantity").textContent =
        detailQuantity;
});

// Giảm số lượng trong chi tiết
document.querySelector("#detail-plus").addEventListener("click", () => {
        // Không cho chọn quá số hàng còn lại
    const max = Math.min(99, getStock(selectedProduct.id));
    detailQuantity = Math.max(1, Math.min(max, detailQuantity + 1));

    document.querySelector("#detail-quantity").textContent =
        detailQuantity;
});

// Thêm sản phẩm vào giỏ hàng (không vượt quá tồn kho)
function addToCart(product, quantity = 1, options = {}) {
    if (!product) return;

    const existingItem = cart.find(
        (item) => item.id === product.id
    );

    const inCart = existingItem ? existingItem.quantity : 0;
    const stock = getStock(product.id);

    if (stock === 0) {
        alert(`Rất tiếc, "${product.name}" đã hết hàng.`);
        return;
    }

    if (inCart + quantity > stock) {
        alert(`"${product.name}" chỉ còn ${stock} sản phẩm.`);
        return;
    }

    if (existingItem) {
        existingItem.quantity = Math.min(99, inCart + quantity);
    } else {
        cart.push({
            ...product,
            quantity
        });
    }

    Object.assign(cart.find((item) => item.id === product.id), options);
    updateCart();
}

// Thêm vào giỏ từ cửa sổ chi tiết
document.querySelector("#detail-add-cart").addEventListener("click", () => {
    if (selectedProduct) {
                addToCart(selectedProduct, detailQuantity, {
            note: document.querySelector("#detail-note").value.trim(),
            giftWrap: document.querySelector("#detail-wrap").checked
        });
        closeDetail();
    }
});

// Nhấn nút xem chi tiết hoặc thêm nhanh vào giỏ
productGrid.addEventListener("click", (event) => {
    const detailButton = event.target.closest("[data-detail]");
    const addButton = event.target.closest("[data-add]");

    if (detailButton) {
        const product = products.find(
            (item) => item.id === detailButton.dataset.detail
        );

        openDetail(product);
    }

    if (addButton) {
        const product = products.find(
            (item) => item.id === addButton.dataset.add
        );

        addToCart(product);

        addButton.textContent = "✓";

        setTimeout(() => {
            if (addButton.isConnected) {
                addButton.innerHTML = CART_ICON;
            }
        }, 800);
    }
});

// Gợi ý ưu đãi phí ship trong giỏ hàng
function updateShipPromo(subtotal) {
    const promo = document.querySelector("#ship-promo");
    const text = document.querySelector("#ship-text");

    // Giỏ trống thì ẩn khung
    promo.hidden = subtotal === 0;

    if (subtotal >= 350000) {
        text.textContent = "✓ Đơn hàng của bạn được miễn phí vận chuyển.";
    } else if (subtotal >= 200000) {
        text.textContent =
            `Mua thêm ${formatMoney(350000 - subtotal)} để được miễn phí vận chuyển.`;
    } else {
        text.textContent =
            `Mua thêm ${formatMoney(200000 - subtotal)} để phí vận chuyển còn ${formatMoney(15000)}.`;
    }

    document.querySelector("#ship-fill").style.width =
        Math.min(subtotal / 350000 * 100, 100) + "%";
}

// Cập nhật giao diện giỏ hàng
function updateCart() {
    saveCart();
    const totalQuantity = cart.reduce(
        (sum, item) => sum + item.quantity,
        0
    );

    const totalMoney = cart.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
    );

    document.querySelector("#cart-count").textContent =
        totalQuantity;

    document.querySelector("#cart-total").textContent =
        formatMoney(totalMoney);
            updateShipPromo(totalMoney);

    const cartItems = document.querySelector("#cart-items");

    if (cart.length === 0) {
        cartItems.innerHTML = `
            <p class="empty-state">
                Giỏ hàng đang trống.
                Hãy chọn một món quà bạn yêu thích.
            </p>
        `;
        return;
    }

    cartItems.innerHTML = cart.map((item) => `
        <article class="cart-item">
            <img
                src="${escapeHTML(item.image)}"
                alt="${escapeHTML(item.name)}">

            <div class="cart-item-info">
                <strong>${escapeHTML(item.name)}</strong>

                <span>
                    ${formatMoney(item.price)} × ${item.quantity}
                </span>

                <div class="cart-item-controls">
                    <button
                        type="button"
                        data-minus="${escapeHTML(item.id)}">
                        −
                    </button>

                    <span>${item.quantity}</span>

                    <button
                        type="button"
                        data-plus="${escapeHTML(item.id)}">
                        +
                    </button>

                    <button
                        type="button"
                        class="remove-item"
                        data-remove="${escapeHTML(item.id)}">
                        Xóa
                    </button>
                </div>
            </div>

            <strong>
                ${formatMoney(item.price * item.quantity)}
            </strong>
        </article>
    `).join("");
}

function openCart() {
    cartOverlay.classList.add("show");
    cartOverlay.setAttribute("aria-hidden", "false");
}
// Mở giỏ hàng
document.querySelector("#open-cart").addEventListener("click", () => {
    cartOverlay.classList.add("show");
    cartOverlay.setAttribute("aria-hidden", "false");
});

// Đóng giỏ hàng
function closeCart() {
    cartOverlay.classList.remove("show");
    cartOverlay.setAttribute("aria-hidden", "true");
}

document.querySelector("#cart-close").addEventListener(
    "click",
    closeCart
);
document.querySelector("#continue-shopping").addEventListener("click", closeCart);

cartOverlay.addEventListener("click", (event) => {
    if (event.target === cartOverlay) {
        closeCart();
    }
});

// Tăng, giảm hoặc xóa sản phẩm trong giỏ
document.querySelector("#cart-items").addEventListener("click", (event) => {
    const plusButton = event.target.closest("[data-plus]");
    const minusButton = event.target.closest("[data-minus]");
    const removeButton = event.target.closest("[data-remove]");

    if (!plusButton && !minusButton && !removeButton) return;

    const productId =
        plusButton?.dataset.plus ||
        minusButton?.dataset.minus ||
        removeButton?.dataset.remove;

    const item = cart.find(
        (product) => product.id === productId
    );

    if (!item) return;

    if (plusButton) {
        if (item.quantity + 1 > getStock(item.id)) {
            alert(`"${item.name}" chỉ còn ${getStock(item.id)} sản phẩm.`);
        } else {
            item.quantity = Math.min(99, item.quantity + 1);
        }
    }

    if (minusButton) {
        item.quantity -= 1;

        if (item.quantity <= 0) {
            cart = cart.filter(
                (product) => product.id !== productId
            );
        }
    }

    if (removeButton) {
        cart = cart.filter(
            (product) => product.id !== productId
        );
    }

    updateCart();
});



// Mở biểu mẫu thông tin nhận hàng
const checkoutOverlay = document.querySelector("#checkout-overlay");
const checkoutForm = document.querySelector("#checkout-form");
const checkoutItems = document.querySelector("#checkout-items");
const checkoutTotal = document.querySelector("#checkout-total");
const checkoutSubtotal = document.querySelector("#checkout-subtotal");
const checkoutShippingFee = document.querySelector("#checkout-shipping-fee");

const successOverlay = document.querySelector("#success-overlay");
const successDetails = document.querySelector("#success-details");

let pendingOrder = null;

let currentSubtotal = 0;
let currentShippingFee = 0;

// Tính phí vận chuyển và tổng thanh toán
function updateCheckoutSummary() {
    currentSubtotal = cart.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
    );

    if (currentSubtotal >= 350000) {
        currentShippingFee = 0;
    } else if (currentSubtotal >= 200000) {
        currentShippingFee = 15000;
    } else {
        currentShippingFee = 25000;
    }

    checkoutSubtotal.textContent = formatMoney(currentSubtotal);

    checkoutShippingFee.textContent = currentShippingFee === 0
        ? "Miễn phí"
        : formatMoney(currentShippingFee);

    checkoutTotal.textContent = formatMoney(
        currentSubtotal + currentShippingFee
    );
}

// Bấm xác nhận đơn hàng trong giỏ hàng
document.querySelector("#checkout-button").addEventListener("click", () => {
    if (cart.length === 0) {
        alert("Giỏ hàng đang trống.");
        return;
    }

    
    const user = getCurrentUser();

    // Chưa đăng nhập: mở cửa sổ đăng nhập
    if (!user) {
        closeCart();

        document.dispatchEvent(new CustomEvent("request-login", {
            detail: { message: "Vui lòng đăng nhập để đặt hàng." }
        }));

        return;
    }

    // Tài khoản quản trị không được mua hàng (tránh làm sai số liệu)
    if (isAdmin(user)) {
        alert("Tài khoản quản trị không thể đặt hàng. Vui lòng dùng tài khoản khách hàng.");
        return;
    }

    // Tự điền họ tên, số điện thoại từ tài khoản
    const nameInput = document.querySelector("#customer-name");
    const phoneInput = document.querySelector("#customer-phone");

    if (!nameInput.value) nameInput.value = user.name;
    if (!phoneInput.value) phoneInput.value = user.phone || "";
    checkoutItems.innerHTML = cart.map(item => `
        <div class="checkout-item">
            <img src="${escapeHTML(item.image)}" alt="${escapeHTML(item.name)}">
            <div class="checkout-item-info">
                <span>${escapeHTML(item.name)}</span>
                <small>Số lượng: ${item.quantity}</small>
            </div>
            <strong>${formatMoney(item.price * item.quantity)}</strong>
        </div>
    `).join("");

    updateCheckoutSummary();

    closeCart();

    checkoutOverlay.classList.add("active");
    checkoutOverlay.setAttribute("aria-hidden", "false");

    const checkoutPanel = checkoutOverlay.querySelector(".checkout-panel");

    if (checkoutPanel) {
        checkoutPanel.scrollTop = 0;
    }

    checkoutOverlay.scrollTop = 0;
});

// Đóng biểu mẫu nhận hàng
function closeCheckout() {
    checkoutOverlay.classList.remove("active");
    checkoutOverlay.setAttribute("aria-hidden", "true");
}

// Đóng biểu mẫu nhận hàng: quay lại giỏ hàng
document.querySelector("#checkout-close").addEventListener("click", () => {
    closeCheckout();
    openCart();
});

// Quay lại giỏ hàng
document.querySelector("#checkout-back").addEventListener("click", () => {
    closeCheckout();
    openCart();
});

 // Đóng cửa sổ bằng phím ESC
document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        closeDetail();
        closeCart();
        closeCheckout();

        successOverlay.classList.remove("active");
        successOverlay.setAttribute("aria-hidden", "true");
    }
});

// Xử lý nút gợi ý chọn quà
document.querySelectorAll(".gift-guide-btn").forEach((button) => {
    button.addEventListener("click", () => {
        const guide = button.dataset.guide;

        // Chọn hoặc bỏ chọn gợi ý
        activeGiftGuide =
            activeGiftGuide === guide ? "" : guide;

        // Bỏ trạng thái chọn của các nút khác
        document.querySelectorAll(".gift-guide-btn").forEach((item) => {
            item.classList.toggle(
                "active",
                item.dataset.guide === activeGiftGuide
            );
        });

        // Bỏ chọn danh mục sản phẩm
        activeCategory = "";

        document.querySelectorAll(".category-card").forEach((item) => {
            item.classList.remove("active");
        });

        // Cập nhật sản phẩm
        applyFilters();

        // Cuộn xuống khu vực sản phẩm
        document.querySelector("#san-pham").scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    });
});
// Xem tất cả sản phẩm và đặt lại bộ lọc
document.querySelector("#show-all-products").addEventListener("click", () => {

    // Xóa nội dung tìm kiếm
    searchKeyword = "";
    hasScrolledForSearch = false;
    productGrid.style.minHeight = "";

searchInputs.forEach((input) => {
    input.value = "";
});



    // Bỏ gợi ý chọn quà
    activeGiftGuide = "";

    document.querySelectorAll(".gift-guide-btn").forEach((button) => {
        button.classList.remove("active");
    });

    // Bỏ danh mục đang chọn
    activeCategory = "";

    document.querySelectorAll(".category-card").forEach((card) => {
        card.classList.remove("active");
    });

    // Đặt lại bộ lọc giá và sắp xếp
priceFilter.value = "all";
sortProducts.value = "default";

    // Hiển thị lại toàn bộ sản phẩm
    applyFilters();

    // Cuộn đến danh sách sản phẩm
    document.querySelector("#san-pham").scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
});
// Tải dữ liệu sản phẩm khi mở website
async function initializeWebsite() {
    try {
        products = await getProducts();
                cart = cart
            .filter((item) => products.some((p) => p.id === item.id))
            .map((item) => ({
                ...products.find((p) => p.id === item.id),
                quantity: item.quantity, note: item.note, giftWrap: item.giftWrap
            }));
        renderProducts(products);
        updateCart();

    } catch (error) {
        productCount.textContent = "Lỗi tải dữ liệu";

        productGrid.innerHTML = `
            <p class="empty-state">
                Chưa tải được dữ liệu sản phẩm.
                Hãy kiểm tra file db.json và chạy website bằng Live Server.
            </p>
        `;

        console.error(error);
    }
}

initializeWebsite();



 // Xử lý xác nhận đặt hàng
checkoutForm.addEventListener("submit", (event) => {
    event.preventDefault();

    if (cart.length === 0) {
        alert("Giỏ hàng đang trống.");
        closeCheckout();
        return;
    }

    const customerName = document.querySelector("#customer-name").value.trim();
    const customerPhone = document.querySelector("#customer-phone").value.trim();
    const customerCity = document.querySelector("#customer-city").value.trim();
    const customerAddress = document.querySelector("#customer-address").value.trim();
    const customerNote = document.querySelector("#customer-note").value.trim();

    if (!customerName || !customerPhone || !customerCity || !customerAddress) {
        alert("Vui lòng điền đầy đủ thông tin nhận hàng.");
        return;
    }

    const selectedPayment = document.querySelector(
        'input[name="payment-method"]:checked'
    );

    if (!selectedPayment) {
        alert("Vui lòng chọn phương thức thanh toán.");
        return;
    }

      pendingOrder = {
        id: "GQ" + Date.now().toString().slice(-8),
        customerName,
        customerPhone,
        customerCity,
        customerAddress,
        customerNote,
        paymentMethod: "cod",
        subtotal: currentSubtotal,
        shippingFee: currentShippingFee,
        total: currentSubtotal + currentShippingFee
    };

    completeOrder();
});

// Hoàn tất đơn hàng
function completeOrder() {
    if (!pendingOrder) return;

    const user = getCurrentUser();

    if (!user) {
        alert("Vui lòng đăng nhập để đặt hàng.");
        return;
    }

    // Kiểm tra lại tồn kho trước khi chốt đơn
    const outOfStock = findOutOfStock(cart);

    if (outOfStock) {
        alert(`Rất tiếc, "${outOfStock.name}" chỉ còn ${getStock(outOfStock.id)} sản phẩm. Vui lòng giảm số lượng trong giỏ hàng.`);
        return;
    }

    const order = pendingOrder;

    const paymentLabel = "Thanh toán khi nhận hàng (COD)";
    // Lưu đơn kèm email người đặt, đồng thời trừ tồn kho
    const savedOrder = {
        id: order.id,
        userEmail: user.email,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        customerAddress: order.customerAddress + ", " + order.customerCity,
        customerNote: order.customerNote,
        paymentMethod: order.paymentMethod,
        paymentLabel,
        items: cart.map((item) => ({
            id: item.id,
            name: item.name,
            price: item.price,
            quantity: item.quantity, note: item.note, giftWrap: item.giftWrap
        })),
        subtotal: order.subtotal,
        shippingFee: order.shippingFee,
        total: order.total,
        status: "pending",
        paymentStatus: order.paymentMethod === "cod" ? "cod" : "pending",
        createdAt: new Date().toLocaleString("vi-VN")
    };

    placeOrder(savedOrder);

    successDetails.innerHTML = `
        <p><strong>Mã đơn hàng:</strong> ${escapeHTML(order.id)}</p>
        <p><strong>Người nhận:</strong> ${escapeHTML(order.customerName)}</p>
        <p><strong>Số điện thoại:</strong> ${escapeHTML(order.customerPhone)}</p>
        <p><strong>Địa chỉ:</strong> ${escapeHTML(order.customerAddress)}, ${escapeHTML(order.customerCity)}</p>
        <p><strong>Tạm tính:</strong> ${formatMoney(order.subtotal)}</p>
        <p><strong>Phí vận chuyển:</strong> ${order.shippingFee === 0 ? "Miễn phí" : formatMoney(order.shippingFee)}</p>
        <p><strong>Tổng thanh toán:</strong> ${formatMoney(order.total)}</p>
        <p><strong>Phương thức:</strong> ${paymentLabel}</p>
        <p><strong>Tình trạng:</strong> ${paymentStatusText(savedOrder)}</p>
        <button type="button" class="checkout-back" id="print-invoice">In hóa đơn</button>
    `;

    document.querySelector("#print-invoice").onclick = () => printInvoice(savedOrder);

    checkoutOverlay.classList.remove("active");
    checkoutOverlay.setAttribute("aria-hidden", "true");

    successOverlay.classList.add("active");
    successOverlay.setAttribute("aria-hidden", "false");

    // Xóa giỏ hàng sau khi hoàn tất
    cart = [];
    updateCart();

    pendingOrder = null;
    checkoutForm.reset();
}


// Đóng màn hình đặt hàng thành công
document.querySelector("#success-close").addEventListener("click", () => {
    successOverlay.classList.remove("active");
    successOverlay.setAttribute("aria-hidden", "true");
});// Đóng/mở menu danh mục khi bấm
const navDropdown = document.querySelector(".nav-dropdown");
const navDropdownToggle = document.querySelector(".nav-dropdown-toggle");

navDropdownToggle.addEventListener("click", () => {
    const isOpen = navDropdown.classList.toggle("open");

    navDropdownToggle.setAttribute(
        "aria-expanded",
        String(isOpen)
    );
});

// Đóng menu sau khi chọn gợi ý
document.querySelectorAll(".nav-dropdown-menu .gift-guide-btn")
    .forEach((button) => {
        button.addEventListener("click", () => {
            navDropdown.classList.remove("open");
            navDropdownToggle.setAttribute("aria-expanded", "false");
        });
    });

// MO / DONG CUA SO GUI LOI NHAN
const contactModal = document.querySelector("#contact-modal");
const openContactModal = document.querySelector("#open-contact-modal");
const closeContactModal = document.querySelector("#close-contact-modal");
const closeContactOverlay = document.querySelector("#close-contact-overlay");

function showContactModal() {
    // Đã đăng nhập thì tự điền tên và email
    const user = getCurrentUser();
    const nameInput = document.querySelector("#modal-contact-name");
    const emailInput = document.querySelector("#modal-contact-email");

    if (user && !isAdmin(user)) {
        if (!nameInput.value) nameInput.value = user.name;
        if (!emailInput.value) emailInput.value = user.email;
    }

    contactModal.classList.add("show");
    contactModal.setAttribute("aria-hidden", "false");
}

function hideContactModal() {
    contactModal.classList.remove("show");
    contactModal.setAttribute("aria-hidden", "true");
}

openContactModal.addEventListener("click", showContactModal);
closeContactModal.addEventListener("click", hideContactModal);
closeContactOverlay.addEventListener("click", hideContactModal);

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        hideContactModal();
    }
});

// Gửi lời nhắn: lưu lại để quản trị viên xem
document.querySelector("#floating-contact-form").addEventListener("submit", (event) => {
    event.preventDefault();

    const name = document.querySelector("#modal-contact-name").value.trim();
    const email = document.querySelector("#modal-contact-email").value.trim();
    const message = document.querySelector("#modal-contact-message").value.trim();

    if (message.length < 5) {
        alert("Lời nhắn hơi ngắn, bạn nhập thêm giúp cửa hàng nhé.");
        return;
    }

    addMessage({ name, email, message });

    event.target.reset();
    hideContactModal();
    alert("Cảm ơn bạn! Lời nhắn đã được gửi, cửa hàng sẽ phản hồi sớm.");
});

// Mục "Tất cả sản phẩm" trong menu
document.querySelector("#menu-show-all").addEventListener("click", () => {
    document.querySelector("#show-all-products").click();
    navDropdown.classList.remove("open");
    navDropdownToggle.setAttribute("aria-expanded", "false");
});

// Bấm ra ngoài menu thì đóng menu
document.addEventListener("click", (event) => {
    if (!navDropdown.contains(event.target)) {
        navDropdown.classList.remove("open");
        navDropdownToggle.setAttribute("aria-expanded", "false");
    }
});

// Nhấn Esc cũng đóng menu
document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        navDropdown.classList.remove("open");
        navDropdownToggle.setAttribute("aria-expanded", "false");
    }
});