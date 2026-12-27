import { getAllProducts, saveProductChange, PRODUCT_CHANGES_KEY } from "./js/products.js";
import { paymentStatusText, printInvoice } from "./js/invoice.js";

const INVENTORY_KEY = "gqln_inventory";
const ORDERS_KEY = "gqln_orders";
const DEFAULT_STOCK = 20;

const inventoryList = document.querySelector("#inventory-list");
const orderList = document.querySelector("#order-list");
const productSearch = document.querySelector("#product-search");
let sortKey = ""; // cột đang sắp xếp
let sortDirection = 1; // 1: tăng dần, -1: giảm dần

let products = [];
let inventory = {};
let orders = [];

// Đọc dữ liệu từ localStorage
function readStorage(key, fallback) {
    try {
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : fallback;
    } catch (error) {
        console.error("Lỗi đọc dữ liệu:", error);
        return fallback;
    }
}

// Lưu dữ liệu vào localStorage
function saveStorage(key, data) {
    try {
        localStorage.setItem(key, JSON.stringify(data));
        return true;
    } catch (error) {
        console.error("Lỗi lưu dữ liệu:", error);
        alert("Không thể lưu dữ liệu. Hãy kiểm tra trình duyệt.");
        return false;
    }
}

// Định dạng tiền
function formatMoney(value) {
    return Number(value || 0).toLocaleString("vi-VN") + "đ";
}

// Tránh chèn nội dung HTML không an toàn
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

// Tải dữ liệu sản phẩm
async function loadProducts() {
    try {
        products = await getAllProducts();

                let changed = false;
        products.forEach((product) => {
            if (!inventory[product.id]) {
                inventory[product.id] = { stock: DEFAULT_STOCK, sold: 0 };
                changed = true;
            }
        });
        if (changed) saveStorage(INVENTORY_KEY, inventory);

        renderInventory();
        updateStatistics();

    } catch (error) {
        console.error(error);

        inventoryList.innerHTML = `
            <tr>
                <td colspan="7">Không tải được dữ liệu sản phẩm.</td>
            </tr>
        `;
    }
}

// Hiển thị tồn kho
function renderInventory() {
    // Lọc theo mã hoặc tên, không phân biệt hoa thường và dấu
    const normalize = (text) => String(text || "")
        .toLocaleLowerCase("vi")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d");

    const keyword = normalize(productSearch.value.trim());
    const list = products.filter((product) =>
        normalize(product.id + " " + product.name).includes(keyword)
    );

    // Sắp xếp theo cột đang chọn
    if (sortKey) {
        const getValue = (product) =>
            sortKey === "stock" || sortKey === "sold"
                ? Number(inventory[product.id]?.[sortKey]) || 0
                : product[sortKey];

        list.sort((a, b) => {
            const x = getValue(a);
            const y = getValue(b);
            const result = typeof x === "string"
                ? x.localeCompare(y, "vi")
                : x - y;

            return result * sortDirection;
        });
    }

    if (list.length === 0) {
        inventoryList.innerHTML = `
            <tr>
                <td colspan="7">Không tìm thấy sản phẩm.</td>
            </tr>
        `;
        return;
    }

    inventoryList.innerHTML = list.map((product) => {
        const item = inventory[product.id] || {
            stock: 0,
            sold: 0
        };

        const stock = Number(item.stock) || 0;
        const sold = Number(item.sold) || 0;

        let status = "Còn hàng";

        if (stock === 0) {
            status = "Hết hàng";
        } else if (stock <= 5) {
            status = "Sắp hết";
        }

        if (product.hidden) {
            status = "Ngừng bán";
        }

        return `
            <tr class="${product.hidden ? "stopped" : ""}">
                <td>${escapeHTML(product.id)}</td>
                <td>
                    <div class="product-cell">
                        <img src="${escapeHTML(product.image)}" alt="" loading="lazy">
                        <span>${escapeHTML(product.name)}</span>
                    </div>
                </td>
                <td>${formatMoney(product.price)}</td>

                <td>
                    <input
                        type="number"
                        min="0"
                        value="${stock}"
                        data-stock-input="${escapeHTML(product.id)}"
                        style="width:75px;padding:7px;border:1px solid #eadfe2;border-radius:5px;">
                    <button
                        type="button"
                        data-save-stock="${escapeHTML(product.id)}"
                        style="padding:7px 9px;background:#70243d;color:white;border:0;border-radius:5px;cursor:pointer;">
                        Lưu
                    </button>
                </td>

                <td>${sold}</td>
                <td><span class="st ${product.hidden ? "st-off" : stock === 0 ? "st-out" : stock <= 5 ? "st-low" : "st-ok"}">${status}</span></td>
                <td>
                    <div class="row-actions">
                        <button type="button" class="btn"
                            data-edit="${escapeHTML(product.id)}">Sửa</button>
                        <button type="button" class="btn"
                            data-toggle="${escapeHTML(product.id)}">
                            ${product.hidden ? "Bán lại" : "Ngừng bán"}
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join("");
}

productSearch.addEventListener("input", renderInventory);

// Bấm tiêu đề cột: tăng dần, bấm lần nữa: giảm dần
document.querySelectorAll("[data-sort]").forEach((button) => {
    button.addEventListener("click", () => {
        sortDirection = sortKey === button.dataset.sort ? -sortDirection : 1;
        sortKey = button.dataset.sort;

        document.querySelectorAll("[data-sort]").forEach((item) => {
            const active = item === button;
            item.classList.toggle("active", active);
            item.querySelector("span").textContent =
                active ? (sortDirection === 1 ? "▲" : "▼") : "↕";
        });

        renderInventory();
    });
});

// Lưu số lượng tồn kho
inventoryList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-save-stock]");

    if (!button) return;

    const id = button.dataset.saveStock;

    const input = inventoryList.querySelector(
        `[data-stock-input="${id}"]`
    );

    const stock = Number(input.value);

    if (!Number.isInteger(stock) || stock < 0) {
        alert("Vui lòng nhập số lượng tồn kho hợp lệ.");
        return;
    }

    if (!inventory[id]) {
        inventory[id] = {
            stock: 0,
            sold: 0
        };
    }

    inventory[id].stock = stock;

    if (saveStorage(INVENTORY_KEY, inventory)) {
        renderInventory();
        updateStatistics();
        alert("Đã cập nhật tồn kho!");
    }
});

// ===== THÊM, SỬA, NGỪNG BÁN SẢN PHẨM =====
const productDialog = document.querySelector("#product-dialog");
const productForm = document.querySelector("#product-form");
let editingId = null; // null nghĩa là đang thêm mới

function openProductForm(product) {
    editingId = product ? product.id : null;
    productForm.reset();

    document.querySelector("#product-dialog-title").textContent =
        product ? "Sửa sản phẩm " + product.id : "Thêm sản phẩm";

    if (product) {
        ["name", "category", "price", "image", "badge", "description"].forEach((field) => {
            productForm.elements[field].value = product[field] ?? "";
        });
        productForm.elements.price.value = formatPriceInput(product.price);
    }

    productDialog.showModal();
}

// Mã mới = số lớn nhất hiện có + 1 (GQ036, GQ037...)
function createProductId() {
    const max = products.reduce(
        (result, product) => Math.max(result, Number(product.id.replace("GQ", "")) || 0),
        0
    );

    return "GQ" + String(max + 1).padStart(3, "0");
}

// Thêm dấu chấm sau khi nhập xong giá: 142000 -> 142.000
function formatPriceInput(value) {
    const digits = String(value).replace(/\D/g, "");
    return digits ? Number(digits).toLocaleString("vi-VN") : "";
}

// Đang nhập: chỉ hiện số. Rời ô: thêm dấu chấm.
productForm.elements.price.addEventListener("focus", (event) => {
    event.target.value = event.target.value.replace(/\D/g, "");
});

productForm.elements.price.addEventListener("blur", (event) => {
    event.target.value = formatPriceInput(event.target.value);
});

document.querySelector("#add-product").addEventListener("click", () => openProductForm(null));
document.querySelector("#cancel-product").addEventListener("click", () => productDialog.close());

productForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const fields = productForm.elements;
    const data = {
        name: fields.name.value.trim(),
        category: fields.category.value,
        categoryLabel: fields.category.selectedOptions[0].textContent,
        price: Number(fields.price.value.replace(/\D/g, "")),
        image: fields.image.value.trim(),
        badge: fields.badge.value.trim() || "Mới",
        description: fields.description.value.trim()
    };

    if (!data.name || !data.image || !data.description || data.price < 1000) {
        alert("Vui lòng nhập đầy đủ thông tin hợp lệ.");
        return;
    }

    saveProductChange(editingId || createProductId(), data);
    productDialog.close();
    await loadProducts();
    alert("Đã lưu sản phẩm!");
});

inventoryList.addEventListener("click", async (event) => {
    const editButton = event.target.closest("[data-edit]");
    const toggleButton = event.target.closest("[data-toggle]");

    if (editButton) {
        openProductForm(products.find((item) => item.id === editButton.dataset.edit));
    }

    if (toggleButton) {
        const product = products.find((item) => item.id === toggleButton.dataset.toggle);
        saveProductChange(product.id, { hidden: !product.hidden });
        await loadProducts();
    }
});

// Đơn chỉ đi tới từng bước; đã giao hoặc đã hủy thì khóa
const NEXT_STATUS = {
    pending: ["confirmed", "cancelled"],
    confirmed: ["preparing", "cancelled"],
    preparing: ["shipping", "cancelled"],
    shipping: ["delivered", "cancelled"],
    delivered: [],
    cancelled: []
};

// Lọc đơn hàng theo trạng thái
let orderFilter = "all";

function matchesFilter(order, filter) {
    const status = order.status || "pending";

    if (filter === "all") return true;

    if (filter === "processing") {
        return ["confirmed", "preparing", "shipping"].includes(status);
    }

    return status === filter;
}

// Ghi số đơn lên từng nút lọc
function updateFilterCounts() {
    document.querySelectorAll("[data-filter]").forEach((button) => {
        const count = orders.filter((order) => matchesFilter(order, button.dataset.filter)).length;

        button.dataset.label = button.dataset.label || button.textContent;
        button.textContent = button.dataset.label + " (" + count + ")";
        button.classList.toggle("active", button.dataset.filter === orderFilter);
    });
}

// Đơn thanh toán online chưa được cửa hàng xác nhận đã nhận tiền
function needsPayment(order) {
    return order.paymentMethod !== "cod" &&
        order.paymentStatus !== "paid" &&
        order.status !== "cancelled" &&
        order.status !== "delivered";
}

// Hiển thị đơn hàng
function renderOrders() {
    updateFilterCounts();

    // Đơn mới nhất nằm trên cùng
    const list = orders.filter((order) => matchesFilter(order, orderFilter)).reverse();

    if (list.length === 0) {
        orderList.innerHTML = `
            <tr>
                <td colspan="6">Không có đơn hàng nào.</td>
            </tr>
        `;
        return;
    }

    const statuses = [
        ["pending", "Chờ xác nhận"],
        ["confirmed", "Đã xác nhận"],
        ["preparing", "Đang chuẩn bị hàng"],
        ["shipping", "Đang giao hàng"],
        ["delivered", "Đã giao hàng"],
        ["cancelled", "Đã hủy"]
    ];

    orderList.innerHTML = list.map((order) => {
        const status = order.status || "pending";

        const options = statuses.map(([value, label]) => `
            <option
                value="${value}"
                ${status === value ? "selected" : ""}
                ${status !== value && !NEXT_STATUS[status]?.includes(value) ? "disabled" : ""}>
                ${label}
            </option>
        `).join("");

        return `
            <tr>
                <td>${escapeHTML(order.id)}
                    <button type="button" class="btn" style="display:block;margin-top:6px"
                        data-invoice="${escapeHTML(order.id)}">In hóa đơn</button>
                </td>
                <td>${escapeHTML(order.customerName)}
    ${(order.items || []).filter((i) => i.note || i.giftWrap).map((i) =>
        `<small style="display:block">${escapeHTML(i.name)}: ${escapeHTML(i.note || "")} ${i.giftWrap ? "(gói quà)" : ""}</small>`
    ).join("")}
</td>
                <td>${escapeHTML(order.customerPhone)}</td>
                <td>${escapeHTML(order.createdAt || "Chưa có")}</td>
                <td>${formatMoney(order.total)}
                    <small style="display:block">${paymentStatusText(order)}</small>
                    ${needsPayment(order) ? `<button type="button" class="btn"
                        data-paid="${escapeHTML(order.id)}">Đã nhận tiền</button>` : ""}
                </td>
                <td>
                        <select data-order-status="${escapeHTML(order.id)}"
                        ${NEXT_STATUS[status]?.length === 0 ? "disabled" : ""}>
                        ${options}
                    </select>
                </td>
            </tr>
        `;
    }).join("");
}

// Xác nhận đã nhận tiền và in hóa đơn
orderList.addEventListener("click", (event) => {
    const paidButton = event.target.closest("[data-paid]");
    const invoiceButton = event.target.closest("[data-invoice]");

    if (invoiceButton) {
        const order = orders.find((item) => item.id === invoiceButton.dataset.invoice);
        if (order) printInvoice(order);
    }

    if (paidButton) {
        const order = orders.find((item) => item.id === paidButton.dataset.paid);

        if (order && confirm("Bạn đã kiểm tra và nhận đủ tiền của đơn này?")) {
            order.paymentStatus = "paid";
            if (saveStorage(ORDERS_KEY, orders)) renderOrders();
        }
    }
});

// Cập nhật trạng thái đơn hàng
orderList.addEventListener("change", (event) => {
    const select = event.target.closest("[data-order-status]");

    if (!select) return;

    const order = orders.find(
        (item) => item.id === select.dataset.orderStatus
    );

    if (!order) return;

    const oldStatus = order.status || "pending";
    const newStatus = select.value;

    // Chặn chuyển lùi, nhảy bước hoặc đổi đơn đã khóa
    if (!NEXT_STATUS[oldStatus]?.includes(newStatus)) {
        select.value = oldStatus;
        return;
    }

    // Đơn online phải nhận được tiền rồi mới xử lý tiếp (vẫn cho hủy)
    if (needsPayment(order) && newStatus !== "cancelled") {
        select.value = oldStatus;
        alert("Đơn chưa được xác nhận thanh toán. Hãy kiểm tra tiền rồi bấm \"Đã nhận tiền\".");
        return;
    }

    // Hai trạng thái không đổi lại được thì hỏi trước
    if (
        (newStatus === "delivered" || newStatus === "cancelled") &&
        !confirm("Sau bước này đơn sẽ bị khóa. Bạn chắc chắn chứ?")
    ) {
        select.value = oldStatus;
        return;
    }

    // Admin hủy đơn: hoàn lại tồn kho giống như khách hủy
    if (newStatus === "cancelled") {
        order.items.forEach((item) => {
            const current = inventory[item.id] || { stock: 0, sold: 0 };

            inventory[item.id] = {
                stock: (Number(current.stock) || 0) + item.quantity,
                sold: Math.max(0, (Number(current.sold) || 0) - item.quantity)
            };
        });

        saveStorage(INVENTORY_KEY, inventory);
    }

    order.status = newStatus;

    if (saveStorage(ORDERS_KEY, orders)) {
        renderOrders();
        renderInventory();
        updateStatistics();
    }
});

// Cập nhật thống kê
function updateStatistics() {
    renderReports();

    const totalStock = products.reduce((sum, product) => {
        return sum + Number(inventory[product.id]?.stock || 0);
    }, 0);

    const totalSold = products.reduce((sum, product) => {
        return sum + Number(inventory[product.id]?.sold || 0);
    }, 0);

    const revenue = orders.reduce((sum, order) => {
        return order.status === "cancelled"
            ? sum
            : sum + Number(order.total || 0);
    }, 0);

    document.querySelector("#total-products").textContent =
        products.filter((product) => !product.hidden).length;

    document.querySelector("#total-stock").textContent =
        totalStock;

    document.querySelector("#total-sold").textContent =
        totalSold;

    document.querySelector("#total-orders").textContent =
        orders.length;

    document.querySelector("#total-revenue").textContent =
        formatMoney(revenue);
}

// ===== BÁO CÁO DOANH THU VÀ KHÁCH HÀNG =====
let period = "day"; // "day" hoặc "month"

// Đơn đã hủy không được tính
function getValidOrders() {
    return orders.filter((order) => order.status !== "cancelled");
}

// Lấy ngày hoặc tháng từ chuỗi dạng "12:30:00 25/12/2026"
function getPeriod(createdAt) {
    const match = String(createdAt || "").match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);

    if (!match) return null;

    const [, day, month, year] = match;
    const mm = month.padStart(2, "0");
    const dd = day.padStart(2, "0");

    return period === "day"
        ? { key: year + mm + dd, label: dd + "/" + mm }
        : { key: year + mm, label: mm + "/" + year };
}

function renderChart() {
    const totals = {};

    getValidOrders().forEach((order) => {
        const time = getPeriod(order.createdAt);
        if (!time) return;

        totals[time.key] = totals[time.key] || { label: time.label, value: 0 };
        totals[time.key].value += Number(order.total || 0);
    });

    // Chỉ lấy 7 ngày (hoặc tháng) gần nhất có đơn
    const data = Object.keys(totals).sort().slice(-7).map((key) => totals[key]);
    const max = Math.max(1, ...data.map((item) => item.value));

    document.querySelector("#revenue-chart").innerHTML = data.length === 0
        ? "<p>Chưa có doanh thu.</p>"
        : data.map((item) => `
            <div class="bar-column">
                <strong>${formatMoney(item.value)}</strong>
                <div class="bar" style="height:${(item.value / max) * 75}%"></div>
                <span>${item.label}</span>
            </div>
        `).join("");
}

function renderBestSellers() {
    const sales = {};

    getValidOrders().forEach((order) => {
        (order.items || []).forEach((item) => {
            sales[item.id] = sales[item.id] || { name: item.name, quantity: 0, money: 0 };
            sales[item.id].quantity += item.quantity;
            sales[item.id].money += item.price * item.quantity;
        });
    });

    const top = Object.entries(sales)
        .sort((a, b) => b[1].quantity - a[1].quantity)
        .slice(0, 5);

    document.querySelector("#best-seller-list").innerHTML = top.length === 0
        ? `<tr><td colspan="4">Chưa có sản phẩm được bán.</td></tr>`
        : top.map(([id, item], index) => `
            <tr>
                <td>${index + 1}</td>
                <td>${escapeHTML(products.find((p) => p.id === id)?.name || item.name)}</td>
                <td>${item.quantity}</td>
                <td>${formatMoney(item.money)}</td>
            </tr>
        `).join("");
}

function renderCustomers() {
    const users = readStorage("gqln_users", []);
    const customers = (Array.isArray(users) ? users : [])
        .filter((user) => user.role !== "admin");

    document.querySelector("#customer-list").innerHTML = customers.length === 0
        ? `<tr><td colspan="5">Chưa có khách hàng.</td></tr>`
        : customers.map((user) => {
            const own = getValidOrders().filter((order) => order.userEmail === user.email);
            const spent = own.reduce((sum, order) => sum + Number(order.total || 0), 0);

            return `
                <tr>
                    <td>${escapeHTML(user.name)}</td>
                    <td>${escapeHTML(user.email)}</td>
                    <td>${escapeHTML(user.phone || "Chưa có")}</td>
                    <td>${own.length}</td>
                    <td>${formatMoney(spent)}</td>
                </tr>
            `;
        }).join("");
}

function renderReports() {
    renderChart();
    renderBestSellers();
    renderCustomers();
}

document.querySelectorAll("[data-period]").forEach((button) => {
    button.addEventListener("click", () => {
        period = button.dataset.period;

        document.querySelectorAll("[data-period]").forEach((item) => {
            item.classList.toggle("active", item === button);
        });

        renderChart();
    });
});

// ===== CHUYỂN MỤC (TAB) =====
function openTab(name) {
    document.querySelectorAll("[data-tab]").forEach((section) => {
        section.classList.toggle("tab-hidden", section.dataset.tab !== name);
    });

    document.querySelectorAll("[data-open]").forEach((button) => {
        button.classList.toggle("active", button.dataset.open === name);
    });

    window.scrollTo({ top: 0 });
}

document.querySelectorAll("[data-open]").forEach((button) => {
    button.addEventListener("click", () => openTab(button.dataset.open));
});

openTab("overview");

// ===== PHÂN TRANG: mỗi bảng hiện 10 dòng =====
const PAGE_SIZE = 10;

function paginate(tbody) {
    const pager = document.createElement("div");
    pager.className = "pager";
    pager.innerHTML = `
        <button type="button" class="btn">‹ Trước</button>
        <span></span>
        <button type="button" class="btn">Sau ›</button>
    `;
    tbody.closest(".admin-table-wrapper").after(pager);

    const [previous, next] = pager.querySelectorAll("button");
    let page = 1;

    function update() {
        const rows = [...tbody.rows];
        const total = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
        page = Math.min(page, total);

        rows.forEach((row, index) => {
            row.hidden = Math.floor(index / PAGE_SIZE) !== page - 1;
        });

        pager.hidden = total === 1;
        pager.querySelector("span").textContent = "Trang " + page + " / " + total;
        previous.disabled = page === 1;
        next.disabled = page === total;
    }

    previous.addEventListener("click", () => { page--; update(); });
    next.addEventListener("click", () => { page++; update(); });

    // Bảng được vẽ lại (lưu, sửa, tìm kiếm...) thì chia trang lại
    new MutationObserver(update).observe(tbody, { childList: true });
    update();

    return () => { page = 1; update(); };
}

const firstProductPage = paginate(inventoryList);
const firstOrderPage = paginate(orderList);

document.querySelectorAll("[data-filter]").forEach((button) => {
    button.addEventListener("click", () => {
        orderFilter = button.dataset.filter;
        renderOrders();
        firstOrderPage();
    });
});
paginate(document.querySelector("#customer-list"));

// Tìm kiếm hoặc sắp xếp thì quay về trang 1
productSearch.addEventListener("input", firstProductPage);
document.querySelectorAll("[data-sort]").forEach((button) => {
    button.addEventListener("click", firstProductPage);
});

// Khởi động trang quản trị
function initializeAdmin() {
    inventory = readStorage(INVENTORY_KEY, {});
    orders = readStorage(ORDERS_KEY, []);

    if (!inventory || typeof inventory !== "object" || Array.isArray(inventory)) {
        inventory = {};
    }

    if (!Array.isArray(orders)) {
        orders = [];
    }

    renderOrders();
    updateStatistics();
    loadProducts();
}

initializeAdmin();
// Đăng xuất khỏi trang quản trị
document.querySelector("#admin-logout").addEventListener("click", () => {
    localStorage.removeItem("gqln_session");
    window.location.href = "./index.html";
});
// ===== LỜI NHẮN CỦA KHÁCH =====
const MESSAGES_KEY = "gqln_messages";
const messageList = document.querySelector("#message-list");
const messageBadge = document.querySelector("#message-badge");

function readList(key) {
    const data = readStorage(key, []);
    return Array.isArray(data) ? data : [];
}

let messages = readList(MESSAGES_KEY);

// Tạo liên kết mở Gmail trên web với thư soạn sẵn
function buildReplyLink(item) {
    const subject = "Phản hồi từ Góc Quà Lưu Niệm";
    const body =
        "Chào " + item.name + ",\n\n" +
        "Cảm ơn bạn đã liên hệ Góc Quà Lưu Niệm.\n\n";

    return "https://mail.google.com/mail/?view=cm&fs=1" +
        "&to=" + encodeURIComponent(item.email) +
        "&su=" + encodeURIComponent(subject) +
        "&body=" + encodeURIComponent(body);
}

function renderMessages() {
    const unread = messages.filter((item) => !item.read).length;

    messageBadge.textContent = unread > 0 ? unread + " chưa đọc" : "";
    messageBadge.hidden = unread === 0;

    if (messages.length === 0) {
        messageList.innerHTML = `
            <p class="message-empty">Chưa có lời nhắn nào.</p>
        `;
        return;
    }

    // Lời nhắn mới nhất hiện lên đầu
    messageList.innerHTML = [...messages].reverse().map((item) => `
        <article class="message-card ${item.read ? "" : "unread"}">
            <div class="message-top">
                <div>
                    <strong>${escapeHTML(item.name)}</strong>
                    <span>${escapeHTML(item.email)}</span>
                </div>
                <small>${escapeHTML(item.createdAt || "")}</small>
            </div>

            <p>${escapeHTML(item.message)}</p>

            <div class="message-actions">
                ${item.read ? "" : `
                    <button type="button"
                        data-read-message="${escapeHTML(item.id)}">
                        Đánh dấu đã đọc
                    </button>
                `}
                                <a href="${escapeHTML(buildReplyLink(item))}"
                   target="_blank" rel="noopener">Trả lời qua email</a>
                <button type="button" class="danger"
                    data-delete-message="${escapeHTML(item.id)}">
                    Xóa
                </button>
            </div>
        </article>
    `).join("");
}

messageList.addEventListener("click", (event) => {
    const readButton = event.target.closest("[data-read-message]");
    const deleteButton = event.target.closest("[data-delete-message]");

    // Đọc lại dữ liệu mới nhất trước khi sửa, tránh ghi đè lời nhắn vừa đến
    messages = readList(MESSAGES_KEY);

    if (readButton) {
        const item = messages.find(
            (message) => message.id === readButton.dataset.readMessage
        );

        if (item) {
            item.read = true;
            saveStorage(MESSAGES_KEY, messages);
            renderMessages();
        }

        return;
    }

    if (deleteButton) {
        // Bấm lần 1: hỏi lại ngay trên nút. Bấm lần 2 trong 3 giây: xóa thật.
        if (!deleteButton.classList.contains("confirming")) {
            deleteButton.classList.add("confirming");
            deleteButton.textContent = "Bấm lần nữa để xóa";

            setTimeout(() => {
                if (deleteButton.isConnected) {
                    deleteButton.classList.remove("confirming");
                    deleteButton.textContent = "Xóa";
                }
            }, 3000);

            return;
        }

        messages = messages.filter(
            (message) => message.id !== deleteButton.dataset.deleteMessage
        );
        saveStorage(MESSAGES_KEY, messages);
        renderMessages();
    }
});

// Cửa hàng ở tab khác có thay đổi: trang admin tự cập nhật
window.addEventListener("storage", (event) => {
    if (event.key === PRODUCT_CHANGES_KEY) {
        loadProducts();
    }

    if (event.key === MESSAGES_KEY) {
        messages = readList(MESSAGES_KEY);
        renderMessages();
    }

    if (event.key === ORDERS_KEY) {
        orders = readList(ORDERS_KEY);
        renderOrders();
        updateStatistics();
    }

    if (event.key === INVENTORY_KEY) {
        inventory = readStorage(INVENTORY_KEY, {});
        renderInventory();
        updateStatistics();
    }
});

renderMessages();
// ===== CHUÔNG THÔNG BÁO =====
const bellButton = document.querySelector("#bell-btn");
const bellPanel = document.querySelector("#bell-panel");
const bellCount = document.querySelector("#bell-count");
const bellList = document.querySelector("#bell-list");
const SEEN_KEY = "gqln_seen_orders";

// Đổi "22:55:55 25/12/2026" thành số để sắp xếp
function toTime(text) {
    const m = String(text || "").match(/(\d+):(\d+):(\d+)\D+(\d+)\/(\d+)\/(\d+)/);
    return m ? new Date(m[6], m[5] - 1, m[4], m[1], m[2], m[3]).getTime() : 0;
}

function updateBell() {
    const seen = readList(SEEN_KEY);
    const hidden = readList("gqln_hidden_notis");

    const items = [
        ...orders.map((order) => ({
            type: "order",
            id: order.id,
            time: order.createdAt,
            unread: (order.status || "pending") === "pending" && !seen.includes(order.id),
            text: `🛒 Đơn hàng từ <b>${escapeHTML(order.customerName)}</b> - ${formatMoney(order.total)}`
        })),
        ...messages.map((message) => ({
            type: "message",
            id: message.id,
            time: message.createdAt,
            unread: !message.read,
            text: `✉ Lời nhắn từ <b>${escapeHTML(message.name)}</b>`
        }))
        ].filter((item) => !hidden.includes(item.type + ":" + item.id))
        .sort((a, b) => toTime(b.time) - toTime(a.time));

    const total = items.filter((item) => item.unread).length;
    bellCount.textContent = total > 99 ? "99+" : total;
    bellCount.hidden = total === 0;

    const readAll = total > 0
        ? `<button type="button" class="bell-read-all">Đánh dấu tất cả đã đọc</button>`
        : "";

    // Chỉ hiện 20 thông báo mới nhất
    bellList.innerHTML = items.length === 0
        ? `<p class="bell-empty">Chưa có thông báo.</p>`
        : readAll + items.map((item) => `
            <button type="button"
                class="bell-item ${item.unread ? "chua-xem" : "da-xem"}"
                data-type="${item.type}" data-id="${escapeHTML(item.id)}">
                ${item.text}
                <small>${escapeHTML(item.time || "")}</small>
            </button>
        `).join("");
            if (items.some((item) => !item.unread)) {
        bellList.innerHTML += `<button type="button"
            class="bell-read-all bell-clear">Xóa thông báo đã đọc</button>`;
    }
}

// Đánh dấu đã xem cho đơn hàng
function markOrders(ids) {
    saveStorage(SEEN_KEY, [...new Set([...readList(SEEN_KEY), ...ids])]);
}

// Đánh dấu đã đọc cho lời nhắn (id = null là tất cả)
function markMessages(id) {
    messages = readList(MESSAGES_KEY);
    messages.forEach((message) => {
        if (id === null || message.id === id) message.read = true;
    });
    saveStorage(MESSAGES_KEY, messages);
    renderMessages();
}

bellButton.addEventListener("click", () => {
    bellPanel.hidden = !bellPanel.hidden;
});

bellList.addEventListener("click", (event) => {
        if (event.target.closest(".bell-clear")) {
        event.stopPropagation();
        const ids = [...bellList.querySelectorAll(".bell-item.da-xem")]
            .map((el) => el.dataset.type + ":" + el.dataset.id);
        saveStorage("gqln_hidden_notis",
            [...readList("gqln_hidden_notis"), ...ids]);
        updateBell();
        return;
    }
    if (event.target.closest(".bell-read-all")) {
        event.stopPropagation(); // giữ bảng đang mở
        markOrders(orders.map((order) => order.id));
        markMessages(null);
        updateBell();
        return;
    }

    const item = event.target.closest(".bell-item");
    if (!item) return;

    const { type, id } = item.dataset;
    bellPanel.hidden = true;

    if (type === "order") {
        markOrders([id]);
        const order = orders.find((o) => o.id === id);
        orderFilter = (order?.status || "pending") === "pending" ? "pending" : "all";
        renderOrders();
        firstOrderPage();
        updateBell();
        openTab("orders");
    } else {
        markMessages(id);
        openTab("messages");
    }
});

// Bấm ra ngoài thì đóng bảng thông báo
document.addEventListener("click", (event) => {
    if (!event.target.closest(".bell-wrap")) bellPanel.hidden = true;
});

new MutationObserver(updateBell).observe(orderList, { childList: true });
new MutationObserver(updateBell).observe(messageList, { childList: true });
updateBell();