import {
    ensureAdmin,
    registerUser,
    loginUser,
    logout,
    getCurrentUser,
    isAdmin,
    deleteAccount
} from "./auth.js";
import { getOrdersOfUser, cancelOrder, deleteOrder } from "./shop-data.js";
import { showAlert, showConfirm } from "./dialog.js";
import { printInvoice } from "./invoice.js";

const alert = showAlert;

const overlay = document.querySelector("#auth-overlay");
const openButton = document.querySelector("#open-auth");
const closeButton = document.querySelector("#auth-close");
const headerLabel = document.querySelector("#auth-header-label");

const views = {
    login: document.querySelector("#auth-login-view"),
    register: document.querySelector("#auth-register-view"),
    account: document.querySelector("#auth-account-view")
};

const loginForm = document.querySelector("#login-form");
const registerForm = document.querySelector("#register-form");
const deleteForm = document.querySelector("#delete-account-form");

// Hiện một trong ba màn hình: login, register, account
function showView(name) {
    Object.entries(views).forEach(([key, element]) => {
        element.hidden = key !== name;
    });

    clearErrors();
    ordersBox.hidden = true;
}

function clearErrors() {
    overlay.querySelectorAll(".auth-error").forEach((element) => {
        element.textContent = "";
    });

    overlay.querySelectorAll("input").forEach((input) => {
        input.classList.remove("invalid");
    });
}

function setError(inputId, message) {
    const input = document.querySelector("#" + inputId);
    const error = document.querySelector("#" + inputId + "-error");

    input.classList.add("invalid");
    error.textContent = message;
}

// Cập nhật chữ trên nút ở thanh header
function updateHeaderButton() {
    const user = getCurrentUser();

    if (!user) {
        headerLabel.textContent = "Đăng nhập";
    } else if (isAdmin(user)) {
        headerLabel.textContent = "Quản trị";
    } else {
        headerLabel.textContent = user.name.trim().split(/\s+/).pop();
    }
}

// Điền thông tin vào màn hình tài khoản
function renderAccount() {
    const user = getCurrentUser();

    if (!user) return;

    document.querySelector("#account-name").textContent = user.name;
    document.querySelector("#account-email").textContent = user.email;
    document.querySelector("#account-phone").textContent =
        user.phone || "Chưa cập nhật";
    document.querySelector("#account-role").textContent =
        isAdmin(user) ? "Quản trị viên" : "Khách hàng";

    document.querySelector("#account-admin-link").hidden = !isAdmin(user);
    document.querySelector("#account-orders-toggle").hidden = isAdmin(user);

    // Admin không được xóa tài khoản; mỗi lần mở thì đóng lại biểu mẫu
    document.querySelector("#account-delete").hidden = isAdmin(user);
    deleteForm.reset();
    deleteForm.hidden = true;
}

function openAuth(message) {
    if (getCurrentUser()) {
        renderAccount();
        showView("account");
    } else {
        showView("login");

        // Có lời nhắn (ví dụ: cần đăng nhập để đặt hàng) thì hiển thị
        if (typeof message === "string" && message) {
            document.querySelector("#login-form-error").textContent = message;
        }
    }

    overlay.classList.add("show");
    overlay.setAttribute("aria-hidden", "false");
}

function closeAuth() {
    overlay.classList.remove("show");
    overlay.setAttribute("aria-hidden", "true");
}

// Báo cho các phần khác của web biết tài khoản vừa đổi
function notifyAuthChanged() {
    updateHeaderButton();
    document.dispatchEvent(new CustomEvent("auth-changed"));
}
const ordersBox = document.querySelector("#account-orders");
const ordersToggle = document.querySelector("#account-orders-toggle");

const STATUS_LABELS = {
    pending: "Chờ xác nhận",
    confirmed: "Đã xác nhận",
    preparing: "Đang chuẩn bị hàng",
    shipping: "Đang giao hàng",
    delivered: "Đã giao hàng",
    cancelled: "Đã hủy"
};
function escapeText(value) {
    const div = document.createElement("div");
    div.textContent = String(value);
    return div.innerHTML;
}


let productList = [];

// Đọc danh sách sản phẩm để lấy ảnh
async function loadProducts() {
    if (productList.length) return;
    try {
        const response = await fetch("./db.json");
        const data = await response.json();
        productList = Array.isArray(data) ? data : data.products || [];
    } catch (error) {
        console.warn("Không đọc được db.json", error);
    }
}

function formatMoney(value) {
    return new Intl.NumberFormat("vi-VN").format(value) + "đ";
}

function renderItem(item) {
    const product = productList.find(
        (p) => p.id === item.id || p.name === item.name
    );
    const image = item.image || product?.image;
    const price = item.price ?? product?.price;

    return `
        <li class="order-item">
            ${image ? `<img src="${escapeText(image)}" alt="${escapeText(item.name)}">` : ""}
            <div class="order-item-info">
                <span>${escapeText(item.name)}</span>
                <small>Số lượng: ${Number(item.quantity)}</small>
            </div>
            ${price ? `<strong>${formatMoney(price)}</strong>` : ""}
        </li>
    `;
}

function renderOrders() {
    const user = getCurrentUser();
    if (!user) return;

    const orders = getOrdersOfUser(user.email);

    if (orders.length === 0) {
        ordersBox.innerHTML = `<p class="empty-state">Bạn chưa có đơn hàng nào.</p>`;
        return;
    }

    ordersBox.innerHTML = orders.map((order) => {
        const status = order.status || "pending";

        return `
            <article class="order-card">
                <strong>${escapeText(order.id)}</strong>
                <span>${STATUS_LABELS[status] || escapeText(status)}</span>
                <p>${escapeText(order.createdAt)}</p>
                <ul class="order-items">
                    ${order.items.map(renderItem).join("")}
                </ul>
                ${(() => {
    const subtotal = order.items.reduce((sum, item) => {
        const product = productList.find(
            (p) => p.id === item.id || p.name === item.name
        );
        return sum + (item.price ?? product?.price ?? 0) * item.quantity;
    }, 0);
    const shipping = order.total - subtotal;

    return shipping > 0
        ? `<p class="order-sub">Tạm tính: ${formatMoney(subtotal)}</p>
           <p class="order-sub">Phí vận chuyển: ${formatMoney(shipping)}</p>`
        : "";
})()}
<p class="order-total">Tổng thanh toán: <strong>${formatMoney(order.total)}</strong></p>
                <button type="button" data-invoice="${escapeText(order.id)}">In hóa đơn</button>
                ${status === "pending"
                    ? `<button type="button" data-cancel="${escapeText(order.id)}">Hủy đơn</button>`
                    : ""}
                ${status === "cancelled" || status === "delivered"
                    ? `<button type="button" data-delete="${escapeText(order.id)}">Xóa khỏi lịch sử</button>`
                    : ""}
            </article>
        `;
    }).join("");
}

ordersToggle.addEventListener("click", async () => {
    ordersBox.hidden = !ordersBox.hidden;
    if (!ordersBox.hidden) {
        await loadProducts();
        renderOrders();
    }
});

ordersBox.addEventListener("click", async (event) => {
    const user = getCurrentUser();
    const cancelButton = event.target.closest("[data-cancel]");
    const deleteButton = event.target.closest("[data-delete]");
    const invoiceButton = event.target.closest("[data-invoice]");

    if (invoiceButton) {
        const order = getOrdersOfUser(user.email)
            .find((item) => item.id === invoiceButton.dataset.invoice);
        if (order) printInvoice(order);
    }

    if (cancelButton) {
        const agreed = await showConfirm(
            "Bạn chắc chắn muốn hủy đơn hàng này?",
            "Hủy đơn hàng"
        );
        if (!agreed) return;

        const result = cancelOrder(cancelButton.dataset.cancel, user.email);
        if (!result.ok) alert(result.error);
        renderOrders();
    }

    if (deleteButton) {
        const agreed = await showConfirm(
            "Xóa đơn hàng này khỏi lịch sử?",
            "Xóa đơn hàng"
        );
        if (!agreed) return;

        const result = deleteOrder(deleteButton.dataset.delete, user.email);
        if (!result.ok) alert(result.error);
        renderOrders();
    }
});

openButton.addEventListener("click", () => openAuth());

// Các phần khác của web có thể yêu cầu mở cửa sổ đăng nhập
document.addEventListener("request-login", (event) => {
    openAuth(event.detail && event.detail.message);
});
closeButton.addEventListener("click", closeAuth);

overlay.addEventListener("click", (event) => {
    if (event.target === overlay) closeAuth();
});

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeAuth();
});

document.querySelector("#go-register").addEventListener("click", () => {
    showView("register");
});

document.querySelector("#go-login").addEventListener("click", () => {
    showView("login");
});

// Xử lý đăng nhập
loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearErrors();

    const email = document.querySelector("#login-email").value.trim();
    const password = document.querySelector("#login-password").value;

    let valid = true;

    if (!email) {
        setError("login-email", "Vui lòng nhập email.");
        valid = false;
    }

    if (!password) {
        setError("login-password", "Vui lòng nhập mật khẩu.");
        valid = false;
    }

    if (!valid) return;

    const result = await loginUser(email, password);

    if (!result.ok) {
        document.querySelector("#login-form-error").textContent = result.error;
        return;
    }

        loginForm.reset();
    notifyAuthChanged();

    // Tài khoản quản trị: vào thẳng trang quản trị
    if (isAdmin(getCurrentUser())) {
        window.location.href = "./admin.html";
        return;
    }

    // Khách hàng: đóng cửa sổ, ở lại trang cửa hàng
    closeAuth();
});


// Xử lý đăng ký
registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearErrors();

    const name = document.querySelector("#register-name").value.trim();
    const phone = document.querySelector("#register-phone").value.trim();
    const email = document.querySelector("#register-email").value.trim();
    const password = document.querySelector("#register-password").value;
    const confirm = document.querySelector("#register-confirm").value;

    let valid = true;

    if (!name) {
        setError("register-name", "Vui lòng nhập họ và tên.");
        valid = false;
    }

    if (!/^[0-9]{10,11}$/.test(phone)) {
        setError("register-phone", "Số điện thoại gồm 10 đến 11 chữ số.");
        valid = false;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setError("register-email", "Email chưa đúng định dạng.");
        valid = false;
    }

    if (password.length < 6) {
        setError("register-password", "Mật khẩu cần ít nhất 6 ký tự.");
        valid = false;
    }

    if (confirm !== password) {
        setError("register-confirm", "Mật khẩu nhập lại chưa khớp.");
        valid = false;
    }

    if (!valid) return;

    const result = await registerUser({ name, phone, email, password });

    if (!result.ok) {
        setError("register-email", result.error);
        return;
    }

    registerForm.reset();
    notifyAuthChanged();
    renderAccount();
    showView("account");
});

// Đăng xuất
document.querySelector("#account-logout").addEventListener("click", () => {
    logout();
    notifyAuthChanged();
    closeAuth();
});

// Xóa tài khoản
document.querySelector("#delete-account-toggle").addEventListener("click", () => {
    deleteForm.hidden = !deleteForm.hidden;
});

deleteForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearErrors();

    const user = getCurrentUser();
    if (!user || isAdmin(user)) return;

    const password = document.querySelector("#delete-password").value;

    if (!password) {
        setError("delete-password", "Vui lòng nhập mật khẩu.");
        return;
    }

    // Còn đơn chưa giao xong thì chưa cho xóa
    const orders = getOrdersOfUser(user.email);
    const unfinished = orders.some(
        (order) => !["delivered", "cancelled"].includes(order.status || "pending")
    );

    if (unfinished) {
        setError("delete-password", "Bạn còn đơn hàng chưa hoàn tất nên chưa thể xóa tài khoản.");
        return;
    }

    const result = await deleteAccount(password);

    if (!result.ok) {
        setError("delete-password", result.error);
        return;
    }

    // Ẩn lịch sử đơn (admin vẫn giữ để thống kê)
    orders.forEach((order) => deleteOrder(order.id, user.email));

    notifyAuthChanged();
    closeAuth();
    alert("Tài khoản của bạn đã được xóa.");
});

// Thêm nút con mắt hiện / ẩn cho mọi ô mật khẩu
const EYE_ICON = `
    <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/>
        <circle cx="12" cy="12" r="3"/>
    </svg>`;

const EYE_OFF_ICON = `
    <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 3l18 18"/>
        <path d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a10.5 10.5 0 0 0 4.2-.9"/>
        <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>
    </svg>`;

overlay.querySelectorAll('input[type="password"]').forEach((input) => {
    const wrapper = document.createElement("div");
    wrapper.className = "password-field";
    input.parentNode.insertBefore(wrapper, input);
    wrapper.appendChild(input);

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "password-toggle";
    toggle.innerHTML = EYE_ICON;
    toggle.setAttribute("aria-label", "Hiện mật khẩu");

    toggle.addEventListener("click", () => {
        const show = input.type === "password";

        input.type = show ? "text" : "password";
        toggle.innerHTML = show ? EYE_OFF_ICON : EYE_ICON;
        toggle.setAttribute(
            "aria-label",
            show ? "Ẩn mật khẩu" : "Hiện mật khẩu"
        );
    });

    // Khi biểu mẫu được làm mới thì trả về dạng ẩn
    input.form.addEventListener("reset", () => {
        input.type = "password";
        toggle.innerHTML = EYE_ICON;
        toggle.setAttribute("aria-label", "Hiện mật khẩu");
    });

    wrapper.appendChild(toggle);
});

// Được chuyển từ trang quản trị về: mở cửa sổ đăng nhập kèm lời nhắn
const loginNotice = sessionStorage.getItem("gqln_login_notice");

if (loginNotice) {
    sessionStorage.removeItem("gqln_login_notice");
    openAuth(loginNotice);
}
// Khởi động: tạo admin mặc định rồi cập nhật nút trên header
ensureAdmin().then(updateHeaderButton);