// Dữ liệu kho và đơn hàng (lưu bằng localStorage, dùng chung cho cả cửa hàng)
const INVENTORY_KEY = "gqln_inventory";
const ORDERS_KEY = "gqln_orders";
export const DEFAULT_STOCK = 20;

function readJSON(key, fallback) {
    try {
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : fallback;
    } catch (error) {
        return fallback;
    }
}

function getInventory() {
    const data = readJSON(INVENTORY_KEY, {});

    return data && typeof data === "object" && !Array.isArray(data)
        ? data
        : {};
}

export function getOrders() {
    const data = readJSON(ORDERS_KEY, []);

    return Array.isArray(data) ? data : [];
}

function saveAll(inventory, orders) {
    localStorage.setItem(INVENTORY_KEY, JSON.stringify(inventory));
    localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
}

// Số hàng còn trong kho (chưa có dữ liệu thì mặc định 20)
export function getStock(productId) {
    const item = getInventory()[productId];

    return item ? Number(item.stock) || 0 : DEFAULT_STOCK;
}

// Tìm món trong giỏ không đủ hàng (không có thì trả về null)
export function findOutOfStock(items) {
    return items.find((item) => item.quantity > getStock(item.id)) || null;
}

// Lưu đơn mới và trừ tồn kho, cộng số đã bán
export function placeOrder(order) {
    const inventory = getInventory();
    const orders = getOrders();

    order.items.forEach((item) => {
        const current = inventory[item.id];
        const stock = current ? Number(current.stock) || 0 : DEFAULT_STOCK;
        const sold = current ? Number(current.sold) || 0 : 0;

        inventory[item.id] = {
            stock: Math.max(0, stock - item.quantity),
            sold: sold + item.quantity
        };
    });

    orders.push(order);
    saveAll(inventory, orders);
}

// Các đơn của một khách hàng (mới nhất lên đầu)
export function getOrdersOfUser(email) {
    return getOrders()
        .filter((order) => order.userEmail === email && !order.hiddenByUser)
        .reverse();
}

// Khách hủy đơn: chỉ hủy được khi đơn còn "Chờ xác nhận", và hoàn lại tồn kho
export function cancelOrder(orderId, email) {
    const orders = getOrders();

    const order = orders.find(
        (item) => item.id === orderId && item.userEmail === email
    );

    if (!order) {
        return { ok: false, error: "Không tìm thấy đơn hàng." };
    }

    if ((order.status || "pending") !== "pending") {
        return { ok: false, error: "Đơn đã được xử lý nên không thể hủy." };
    }

    const inventory = getInventory();

    order.items.forEach((item) => {
        const current = inventory[item.id];
        const stock = current ? Number(current.stock) || 0 : DEFAULT_STOCK;
        const sold = current ? Number(current.sold) || 0 : 0;

        inventory[item.id] = {
            stock: stock + item.quantity,
            sold: Math.max(0, sold - item.quantity)
        };
    });

    order.status = "cancelled";
    saveAll(inventory, orders);

    return { ok: true };
}
// Khách xóa đơn đã hủy khỏi lịch sử
// Khách xóa đơn khỏi lịch sử: chỉ ẩn đi, admin vẫn còn dữ liệu để thống kê
export function deleteOrder(orderId, email) {
    const orders = getOrders();

    const order = orders.find(
        (item) => item.id === orderId && item.userEmail === email
    );

    if (!order) {
        return { ok: false, error: "Không tìm thấy đơn hàng." };
    }

    if (order.status !== "cancelled" && order.status !== "delivered") {
        return { ok: false, error: "Chỉ xóa được đơn đã giao hoặc đã hủy." };
    }

    order.hiddenByUser = true;
    saveAll(getInventory(), orders);

    return { ok: true };
}
// ===== LỜI NHẮN CỦA KHÁCH (form "Gửi lời nhắn") =====
const MESSAGES_KEY = "gqln_messages";

export function getMessages() {
    try {
        const data = JSON.parse(localStorage.getItem(MESSAGES_KEY) || "[]");
        return Array.isArray(data) ? data : [];
    } catch (error) {
        return [];
    }
}

export function addMessage({ name, email, message }) {
    const messages = getMessages();

    messages.push({
        id: "MSG" + Date.now().toString().slice(-8),
        name,
        email,
        message,
        createdAt: new Date().toLocaleString("vi-VN"),
        read: false
    });

    localStorage.setItem(MESSAGES_KEY, JSON.stringify(messages));
}