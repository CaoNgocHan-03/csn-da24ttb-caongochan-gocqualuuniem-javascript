// Quản lý tài khoản: lưu bằng localStorage (mô phỏng, chưa có máy chủ)
const USERS_KEY = "gqln_users";
const SESSION_KEY = "gqln_session";

export const ADMIN_EMAIL = "han@gmail.com";
const ADMIN_PASSWORD = "han@123";
const ADMIN_NAME = "Cao Ngọc Hân";
const ADMIN_PHONE = "0388941249"; // đổi thành số bạn muốn

function readJSON(key, fallback) {
    try {
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : fallback;
    } catch (error) {
        return fallback;
    }
}

function getUsers() {
    const users = readJSON(USERS_KEY, []);
    return Array.isArray(users) ? users : [];
}

function saveUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

// Mã hóa mật khẩu để không lưu dạng chữ thường
async function hashPassword(password) {
    if (!window.crypto || !window.crypto.subtle) {
        return "plain:" + password;
    }

    const data = new TextEncoder().encode(password);
    const buffer = await crypto.subtle.digest("SHA-256", data);

    return Array.from(new Uint8Array(buffer))
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");
}

// Đảm bảo luôn có đúng một tài khoản admin theo thông tin hiện tại
export async function ensureAdmin() {
    const users = getUsers();
    const adminHash = await hashPassword(ADMIN_PASSWORD);
    const admins = users.filter((user) => user.role === "admin");

    // Đã đúng thông tin thì không cần ghi lại
    if (
        admins.length === 1 &&
        admins[0].email === ADMIN_EMAIL &&
        admins[0].passwordHash === adminHash &&
        admins[0].name === ADMIN_NAME &&
        admins[0].phone === ADMIN_PHONE
    ) {
        return;
    }

    // Giữ nguyên khách hàng, bỏ admin cũ và tài khoản trùng email admin
    const customers = users.filter(
        (user) => user.role !== "admin" && user.email !== ADMIN_EMAIL
    );

    saveUsers([
        {
            name: ADMIN_NAME,
            phone: ADMIN_PHONE,
            email: ADMIN_EMAIL,
            passwordHash: adminHash,
            role: "admin"
        },
        ...customers
    ]);
}

// Đăng ký tài khoản khách hàng
export async function registerUser({ name, phone, email, password }) {
    const cleanEmail = email.trim().toLowerCase();
    const passwordHash = await hashPassword(password);

    const users = getUsers();

    if (users.some((user) => user.email === cleanEmail)) {
        return { ok: false, error: "Email này đã được đăng ký." };
    }

    users.push({
        name: name.trim(),
        phone: phone.trim(),
        email: cleanEmail,
        passwordHash,
        role: "user"
    });

    saveUsers(users);
    localStorage.setItem(SESSION_KEY, JSON.stringify({ email: cleanEmail }));

    return { ok: true };
}

// Đăng nhập
export async function loginUser(email, password) {
    const cleanEmail = email.trim().toLowerCase();
    const user = getUsers().find((item) => item.email === cleanEmail);

    if (!user || user.passwordHash !== await hashPassword(password)) {
        return { ok: false, error: "Email hoặc mật khẩu không đúng." };
    }

    localStorage.setItem(SESSION_KEY, JSON.stringify({ email: cleanEmail }));

    return { ok: true };
}

// Đăng xuất
export function logout() {
    localStorage.removeItem(SESSION_KEY);
}

// Lấy tài khoản đang đăng nhập (không có thì trả về null)
export function getCurrentUser() {
    const session = readJSON(SESSION_KEY, null);

    if (!session || !session.email) return null;

    return getUsers().find((user) => user.email === session.email) || null;
}

export function isAdmin(user) {
    return Boolean(user) && user.role === "admin";
}
// Xóa tài khoản khách hàng đang đăng nhập (phải nhập đúng mật khẩu)
export async function deleteAccount(password) {
    const user = getCurrentUser();

    if (!user || user.role === "admin") {
        return { ok: false, error: "Không thể xóa tài khoản này." };
    }

    if (user.passwordHash !== await hashPassword(password)) {
        return { ok: false, error: "Mật khẩu không đúng." };
    }

    saveUsers(getUsers().filter((item) => item.email !== user.email));
    logout();

    return { ok: true };
}