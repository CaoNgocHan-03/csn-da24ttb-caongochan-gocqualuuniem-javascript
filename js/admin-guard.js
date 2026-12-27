import { getCurrentUser, isAdmin } from "./auth.js";

const user = getCurrentUser();

if (isAdmin(user)) {
    // Đúng quyền quản trị: hiện trang
    document.documentElement.classList.remove("admin-locked");
} else {
    // Chưa đăng nhập: nhắn cửa hàng mở cửa sổ đăng nhập
    if (!user) {
        sessionStorage.setItem(
            "gqln_login_notice",
            "Vui lòng đăng nhập bằng tài khoản quản trị để vào trang quản lý."
        );
    }

    // Không đúng quyền: đưa về cửa hàng
    window.location.replace("./index.html");
}