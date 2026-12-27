// Tab "Đánh giá" trong trang quản trị
import { getAllProducts } from "./products.js";

const list = document.querySelector("#review-admin-list");
let products = [];

function readReviews(key) {
    try {
        const data = JSON.parse(localStorage.getItem(key));
        return Array.isArray(data) ? data : [];
    } catch {
        return [];
    }
}

function renderReviews() {
    list.replaceChildren();

    Object.keys(localStorage)
        .filter(key => key.startsWith("reviews_"))
        .forEach(key => {
            const id = key.slice("reviews_".length);
            const name = products.find(p => p.id === id)?.name || id;

            readReviews(key).forEach((review, index) => {
                const row = list.insertRow();
                [name, review.author, "★".repeat(review.rating), review.date, review.comment]
                    .forEach(text => { row.insertCell().textContent = text; });
                row.cells[2].style.color = "#e0a100";

                const remove = document.createElement("button");
                remove.type = "button";
                remove.className = "btn";
                remove.textContent = "Xóa";
                remove.onclick = () => {
                    if (!confirm("Xóa đánh giá này?")) return;
                    const reviews = readReviews(key);
                    reviews.splice(index, 1);
                    localStorage.setItem(key, JSON.stringify(reviews));
                    renderReviews();
                };
                row.insertCell().append(remove);
            });
        });

    if (list.rows.length === 0) {
        const cell = list.insertRow().insertCell();
        cell.colSpan = 6;
        cell.textContent = "Chưa có đánh giá nào.";
    }
}

// Khách gửi đánh giá ở tab khác thì bảng tự cập nhật
window.addEventListener("storage", event => {
    if (event.key?.startsWith("reviews_")) renderReviews();
});

renderReviews();
getAllProducts()
    .then(data => { products = data; renderReviews(); })
    .catch(error => console.error(error));
