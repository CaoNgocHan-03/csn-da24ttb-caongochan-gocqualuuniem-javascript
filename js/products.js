// Sản phẩm = dữ liệu gốc trong db.json + thay đổi của admin (lưu ở localStorage)
export const PRODUCT_CHANGES_KEY = "gqln_product_changes";

export function getProductChanges() {
    try {
        const data = JSON.parse(localStorage.getItem(PRODUCT_CHANGES_KEY) || "{}");
        return data && typeof data === "object" && !Array.isArray(data) ? data : {};
    } catch (error) {
        return {};
    }
}

// Lưu thay đổi của một sản phẩm (giữ lại các thay đổi trước đó)
export function saveProductChange(id, change) {
    const changes = getProductChanges();
    changes[id] = { ...changes[id], ...change };
    localStorage.setItem(PRODUCT_CHANGES_KEY, JSON.stringify(changes));
}

// Tất cả sản phẩm, kể cả sản phẩm ngừng bán (dùng cho trang quản trị)
export async function getAllProducts() {
    const response = await fetch("./db.json");

    if (!response.ok) {
        throw new Error("Không thể tải dữ liệu sản phẩm.");
    }

    const original = await response.json();
    const changes = getProductChanges();
    const originalIds = new Set(original.map((product) => product.id));

    const edited = original.map((product) => ({ ...product, ...changes[product.id] }));
    const added = Object.keys(changes)
        .filter((id) => !originalIds.has(id))
        .map((id) => ({ ...changes[id], id }));

    return [...edited, ...added];
}

// Sản phẩm đang bán (dùng cho cửa hàng)
export async function getProducts() {
    const products = await getAllProducts();
    return products.filter((product) => !product.hidden);
}
