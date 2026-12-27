// Số lượng, nút "Mua ngay" và đánh giá sản phẩm
import { getOrders } from "./shop-data.js";
import { getCurrentUser } from "./auth.js";

export function setupDetailExtras(product) {
    const addButton = document.querySelector("#detail-add-cart");
    const info = addButton.parentElement;
    addQuantityLabel(info);
    addBuyNow(addButton);
    showReviews(info.parentElement, product.id);
}

function addQuantityLabel(info) {
    if (info.querySelector("#detail-qty-label")) return;
    const minus = info.querySelector("#detail-minus");
    if (!minus) return;
    const label = document.createElement("span");
    label.id = "detail-qty-label";
    label.textContent = "Số lượng:";
    minus.before(label);
}

function addBuyNow(addButton) {
    let buy = document.querySelector("#detail-buy-now");
    if (!buy) {
        buy = document.createElement("button");
        buy.type = "button";
        buy.id = "detail-buy-now";
        buy.textContent = "Mua ngay";
        buy.onclick = () => {
            addButton.click();
            document.querySelector("#open-cart").click();
        };
        addButton.after(buy);
    }
    buy.disabled = addButton.disabled;
}

function readJSON(key, fallback) {
    try {
        return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
        return fallback;
    }
}

function getStats(productId) {
    const saved = readJSON("reviews_" + productId, []);
    const reviews = Array.isArray(saved) ? saved : [];
    const average = reviews.length
        ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
        : 0;
    const sold = Number(readJSON("gqln_inventory", {})[productId]?.sold) || 0;
    return { reviews, average, sold };
}

// Dòng nhỏ ngoài thẻ sản phẩm
export function cardStats(productId) {
    const { reviews, average, sold } = getStats(productId);
    const rating = reviews.length
        ? `<span>★ ${average.toFixed(1)}</span> (${reviews.length})`
        : "Chưa có đánh giá";
    return `<div class="card-stats">${rating} · Đã bán ${sold}</div>`;
}

function stars(count) {
    return "★".repeat(count) + "☆".repeat(5 - count);
}

function createText(tag, text, className = "") {
    const element = document.createElement(tag);
    element.textContent = text;
    element.className = className;
    return element;
}

// Người đang đăng nhập đã nhận sản phẩm này chưa
function hasBought(productId) {
    const user = getCurrentUser();
    return !!user && getOrders().some(order =>
        order.userEmail === user.email &&
        order.status === "delivered" &&
        order.items.some(item => item.id === productId));
}

function showReviews(box, productId) {
    let section = document.querySelector("#detail-reviews");
    if (!section) {
        section = document.createElement("section");
        section.id = "detail-reviews";
        box.style.flexWrap = "wrap";
        box.style.maxHeight = "90vh";
        box.style.overflowY = "auto";
        box.append(section);
    }

    let top = document.querySelector("#detail-rating");
    if (!top) {
        top = document.createElement("button");
        top.type = "button";
        top.id = "detail-rating";
        document.querySelector("#detail-name").after(top);
    }
    top.onclick = () => section.scrollIntoView({ behavior: "smooth" });

    section.innerHTML = `
        <h3>Đánh giá sản phẩm</h3>
        <div id="review-overview"></div>
        <div id="review-filters"></div>
        <div id="review-list"></div>
        <h4>Viết đánh giá của bạn</h4>
                <form id="review-form">
            <label class="review-label">Tên của bạn</label>
            <input type="text" name="author" maxlength="40" placeholder="Tên của bạn" required>

            <label class="review-label">Chất lượng sản phẩm</label>
            <div class="star-picker">
                ${[5, 4, 3, 2, 1].map(n => `
                    <input type="radio" name="rating" id="star${n}" value="${n}" ${n === 5 ? "checked" : ""}>
                    <label for="star${n}" title="${n} sao">★</label>`).join("")}
            </div>

            <label class="review-label">Cảm nhận của bạn</label>
            <textarea name="comment" maxlength="300" rows="3"
                placeholder="Chia sẻ cảm nhận về sản phẩm" required></textarea>
            <button type="submit">Gửi đánh giá</button>
        </form>
    `;

    const form = section.querySelector("#review-form");
    const overview = section.querySelector("#review-overview");
    const filters = section.querySelector("#review-filters");
    const list = section.querySelector("#review-list");
    let filter = 0; // 0 là tất cả

    function render() {
        const { reviews, average, sold } = getStats(productId);
        const count = n => reviews.filter(r => r.rating === n).length;

        top.textContent = (reviews.length
            ? `★ ${average.toFixed(1)}  |  ${reviews.length} đánh giá`
            : "Chưa có đánh giá") + `  |  Đã bán ${sold}`;

        overview.hidden = filters.hidden = reviews.length === 0;
        list.replaceChildren();

        if (reviews.length === 0) {
            list.append(createText("p", "Chưa có đánh giá nào. Hãy là người đầu tiên!", "review-empty"));
            return;
        }

        overview.innerHTML = `
            <div class="review-score">
                <strong>${average.toFixed(1)}</strong>/5
                <div class="review-stars">${stars(Math.round(average))}</div>
            </div>
            <div class="review-bars">
                ${[5, 4, 3, 2, 1].map(n => `
                    <div>${n} ★
                        <i><b style="width:${count(n) / reviews.length * 100}%"></b></i>
                        ${count(n)}
                    </div>`).join("")}
            </div>`;

        filters.replaceChildren(...[0, 5, 4, 3, 2, 1].map(n => {
            const button = createText("button",
                n ? `${n} sao (${count(n)})` : `Tất cả (${reviews.length})`,
                n === filter ? "active" : "");
            button.type = "button";
            button.onclick = () => { filter = n; render(); };
            return button;
        }));

        const shown = reviews.filter(r => !filter || r.rating === filter);
        if (!shown.length) {
            list.append(createText("p", "Chưa có đánh giá ở mức này.", "review-empty"));
        }

        shown.forEach(review => {
            const item = document.createElement("div");
            item.className = "review-item";
            const head = document.createElement("div");
            head.className = "review-head";
            head.append(
                createText("div", review.author.charAt(0).toUpperCase(), "review-avatar"),
                createText("strong", review.author)
            );
            if (review.verified) head.append(createText("em", "✓ Đã mua hàng"));
            item.append(
                head,
                createText("div", stars(review.rating), "review-stars"),
                createText("small", review.date),
                createText("p", review.comment)
            );
            list.append(item);
        });
    }

    form.onsubmit = event => {
        event.preventDefault();
        const author = form.elements.author.value.trim();
        const comment = form.elements.comment.value.trim();
        if (!author || !comment) return;

        const { reviews } = getStats(productId);
        reviews.unshift({
            author,
            comment,
            rating: Number(form.elements.rating.value),
            date: new Date().toLocaleDateString("vi-VN"),
            verified: hasBought(productId)
        });
        localStorage.setItem("reviews_" + productId, JSON.stringify(reviews));
        form.reset();
        filter = 0;
        render();
    };

    render();
}