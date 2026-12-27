// Hộp thoại thông báo / xác nhận tự làm (thay alert và confirm của trình duyệt)
let dialogRoot = null;
let closeActiveDialog = null;

function createDialog() {
    if (dialogRoot) return dialogRoot;

    dialogRoot = document.createElement("div");
    dialogRoot.className = "app-dialog-overlay";
    dialogRoot.setAttribute("aria-hidden", "true");
    dialogRoot.innerHTML = `
        <div class="app-dialog" role="dialog" aria-modal="true">
            <h3 class="app-dialog-title"></h3>
            <p class="app-dialog-message"></p>
            <div class="app-dialog-actions">
                <button type="button" class="app-dialog-cancel"></button>
                <button type="button" class="app-dialog-ok"></button>
            </div>
        </div>
    `;

    document.body.appendChild(dialogRoot);
    return dialogRoot;
}

function openDialog({ title, message, okText, cancelText, showCancel }) {
    // Đang có hộp thoại khác thì đóng lại trước
    if (closeActiveDialog) closeActiveDialog(false);

    const root = createDialog();
    const okButton = root.querySelector(".app-dialog-ok");
    const cancelButton = root.querySelector(".app-dialog-cancel");

    root.querySelector(".app-dialog-title").textContent = title;
    root.querySelector(".app-dialog-message").textContent = message;
    okButton.textContent = okText;
    cancelButton.textContent = cancelText || "";
    cancelButton.hidden = !showCancel;

    return new Promise((resolve) => {
        function close(result) {
            root.classList.remove("show");
            root.setAttribute("aria-hidden", "true");

            okButton.removeEventListener("click", onOk);
            cancelButton.removeEventListener("click", onCancel);
            root.removeEventListener("click", onBackdrop);
            document.removeEventListener("keydown", onKey);

            closeActiveDialog = null;
            resolve(result);
        }

        function onOk() { close(true); }
        function onCancel() { close(false); }
        function onBackdrop(event) {
            if (event.target === root) close(false);
        }
        function onKey(event) {
            if (event.key === "Escape") close(false);
        }

        okButton.addEventListener("click", onOk);
        cancelButton.addEventListener("click", onCancel);
        root.addEventListener("click", onBackdrop);
        document.addEventListener("keydown", onKey);

        closeActiveDialog = close;

        root.classList.add("show");
        root.setAttribute("aria-hidden", "false");
        okButton.focus();
    });
}

// Thay cho alert(): chỉ có nút "Đã hiểu"
export function showAlert(message, title = "Thông báo") {
    return openDialog({
        title,
        message,
        okText: "Đã hiểu",
        showCancel: false
    });
}

// Thay cho confirm(): có nút "Đồng ý" và "Quay lại", trả về true hoặc false
export function showConfirm(message, title = "Xác nhận") {
    return openDialog({
        title,
        message,
        okText: "Đồng ý",
        cancelText: "Quay lại",
        showCancel: true
    });
}