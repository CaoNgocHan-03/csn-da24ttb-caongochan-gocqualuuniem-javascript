// Phiếu thanh toán: dùng chung cho trang cửa hàng và trang quản trị
const money = (value) => Number(value || 0).toLocaleString("vi-VN") + "đ";

const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[c]);

export function paymentStatusText(order) {
    if (order.status === "cancelled") return "Đơn đã hủy";
    if (order.paymentStatus === "paid") return "Đã thanh toán";

    if (order.paymentMethod === "cod") {
        return order.status === "delivered" ? "Đã thanh toán" : "Thanh toán khi nhận hàng";
    }

    return "Chờ xác nhận thanh toán";
}

export function printInvoice(order) {
    const win = window.open("", "_blank", "width=720,height=800");

    if (!win) {
        alert("Trình duyệt đang chặn cửa sổ in. Hãy cho phép cửa sổ bật lên rồi thử lại.");
        return;
    }

    const rows = (order.items || []).map((item) => `
        <tr>
            <td>${escape(item.name)}</td>
            <td>${item.quantity}</td>
            <td>${money(item.price)}</td>
            <td>${money(item.price * item.quantity)}</td>
        </tr>`).join("");

    win.document.write(`<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="UTF-8">
<title>Phiếu thanh toán ${escape(order.id)}</title>
<style>
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { margin: 0; padding: 20px; background: #f9f4f5; font-family: "Segoe UI", Arial, sans-serif; color: #2f1d23; font-size: 14px; }
    .sheet { max-width: 640px; margin: auto; background: #fff; border-radius: 14px; overflow: hidden; border: 1px solid #eadfe2; }
    header { background: #70243d; color: #fff; text-align: center; padding: 22px 16px; }
    header h1 { margin: 0; font-size: 24px; }
    header p { margin: 6px 0 0; letter-spacing: 3px; font-size: 12px; color: #f1d9b8; }
    header .shop { margin-top: 10px; font-size: 12px; line-height: 1.6; opacity: 0.85; }
    .content { padding: 22px 26px; }
    .top { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
    .top strong { display: block; font-size: 18px; color: #70243d; }
    .top small { color: #8a6a72; }
    .status { padding: 6px 14px; border-radius: 20px; background: #fdf1d6; color: #805500; font-weight: 600; font-size: 13px; }
    .info { display: grid; grid-template-columns: 110px 1fr; gap: 6px 12px; margin: 18px 0; padding: 14px 16px; background: #faf5f6; border-radius: 10px; }
    .info span { color: #8a6a72; }
    table { width: 100%; border-collapse: collapse; }
    th { background: #f6eaed; color: #70243d; font-size: 13px; }
    th, td { padding: 10px 8px; text-align: right; border-bottom: 1px solid #eee3e6; }
    th:first-child, td:first-child { text-align: left; }
    .sum { margin: 14px 0 0 auto; max-width: 300px; }
    .sum div { display: flex; justify-content: space-between; padding: 4px 8px; }
    .sum .total { margin-top: 6px; padding-top: 10px; border-top: 2px solid #70243d; color: #70243d; font-size: 18px; font-weight: 700; }
    footer { text-align: center; padding: 16px; border-top: 1px dashed #d9c3c9; color: #8a6a72; }
    button { display: block; margin: 16px auto 0; padding: 11px 34px; border: 0; border-radius: 24px; background: #70243d; color: #fff; font: inherit; font-weight: 600; cursor: pointer; }
    @media print { body { background: #fff; padding: 0; } button { display: none; } }
</style>
</head>
<body>
<div class="sheet">
    <header>
        <h1>Góc Quà Lưu Niệm</h1>
        <p>PHIẾU THANH TOÁN</p>
        <div class="shop">Số 256, Điện Biên Phủ, Vĩnh Long<br>0388 941 249 · tranhtranh31@gmail.com</div>
    </header>
    <div class="content">
        <div class="top">
            <div><strong>${escape(order.id)}</strong><small>${escape(order.createdAt)}</small></div>
            <div class="status">${paymentStatusText(order)}</div>
        </div>
        <div class="info">
            <span>Khách hàng</span><b>${escape(order.customerName)}</b>
            <span>Điện thoại</span><div>${escape(order.customerPhone)}</div>
            <span>Địa chỉ</span><div>${escape(order.customerAddress)}</div>
            <span>Phương thức</span><div>${escape(order.paymentLabel)}</div>
        </div>
        <table>
            <tr><th>Sản phẩm</th><th>SL</th><th>Đơn giá</th><th>Thành tiền</th></tr>
            ${rows}
        </table>
        <div class="sum">
            <div><span>Tạm tính</span><span>${money(order.subtotal)}</span></div>
            <div><span>Phí vận chuyển</span><span>${order.shippingFee ? money(order.shippingFee) : "Miễn phí"}</span></div>
            <div class="total"><span>Tổng cộng</span><span>${money(order.total)}</span></div>
        </div>
    </div>
    <footer>Cảm ơn bạn đã lựa chọn Góc Quà Lưu Niệm!</footer>
</div>
<button onclick="window.print()">In hóa đơn</button>
</body>
</html>`);
    win.document.close();
}