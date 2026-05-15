const http = require("http");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");

const rootDir = __dirname;
const dataFile = path.join(rootDir, "data", "store.json");

const contentTypes = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8"
};

const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    const pathname = decodeURIComponent(url.pathname);

    if (pathname.startsWith("/api/")) {
        return handleApi(req, res, url);
    }

    return serveStatic(req, res, pathname);
});

server.listen(3000, () => {
    console.log("Server running at http://localhost:3000");
});

function serveStatic(req, res, pathname) {
    const safePath = pathname === "/" ? "/index.html" : pathname;
    const filePath = path.join(rootDir, safePath);
    if (!filePath.startsWith(rootDir)) {
        sendJson(res, 403, { message: "Không được phép truy cập." });
        return;
    }

    fs.readFile(filePath, (error, content) => {
        if (error) {
            sendJson(res, 404, { message: "Không tìm thấy tài nguyên." });
            return;
        }
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, { "Content-Type": contentTypes[ext] || "text/plain; charset=utf-8" });
        res.end(content);
    });
}

async function handleApi(req, res, url) {
    const method = req.method;
    const pathname = url.pathname;
    const store = readStore();

    if (pathname === "/api/products" && method === "GET") {
        const category = url.searchParams.get("category");
        const products = store.products.filter((product) => !category || product.category === category);
        return sendJson(res, 200, { products });
    }

    if (pathname.startsWith("/api/products/") && method === "GET") {
        const id = pathname.split("/").pop();
        const product = store.products.find((item) => item.id === id);
        if (!product) return sendJson(res, 404, { message: "Không tìm thấy sản phẩm." });
        return sendJson(res, 200, product);
    }

    if (pathname === "/api/cart" && method === "GET") {
        const cart = parseCartCookie(req);
        return sendJson(res, 200, { count: Object.values(cart).reduce((sum, quantity) => sum + quantity, 0), items: cart });
    }

    if (pathname === "/api/cart" && method === "POST") {
        const body = await readBody(req);
        const product = store.products.find((item) => item.id === body.productId && item.active !== false);
        if (!product) return sendJson(res, 404, { message: "Sản phẩm không tồn tại." });

        const cart = parseCartCookie(req);
        cart[body.productId] = (cart[body.productId] || 0) + Number(body.quantity || 1);
        product.soldCount = (product.soldCount || 0) + Number(body.quantity || 1);
        store.orders.push({ id: `order-${Date.now()}`, productId: body.productId, quantity: Number(body.quantity || 1), createdAt: new Date().toISOString() });
        writeStore(store);

        res.setHeader("Set-Cookie", `cart=${encodeURIComponent(JSON.stringify(cart))}; Path=/; HttpOnly`);
        return sendJson(res, 200, { message: "Đã thêm vào giỏ hàng." });
    }

    if (pathname === "/api/comments" && method === "GET") {
        const productId = url.searchParams.get("productId");
        const comments = store.comments.filter((comment) => comment.productId === productId).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        return sendJson(res, 200, { comments });
    }

    if (pathname === "/api/comments" && method === "POST") {
        const body = await readBody(req);
        const comment = {
            id: `cmt-${Date.now()}`,
            productId: body.productId,
            name: body.name,
            email: body.email,
            content: body.content,
            createdAt: new Date().toISOString()
        };
        store.comments.push(comment);
        writeStore(store);
        return sendJson(res, 201, { message: "Đã lưu bình luận.", comment });
    }

    if (pathname === "/api/contact" && method === "POST") {
        const body = await readBody(req);
        const contact = { id: `contact-${Date.now()}`, ...body, createdAt: new Date().toISOString() };
        store.contacts.push(contact);
        writeStore(store);
        return sendJson(res, 201, { message: "Đã nhận liên hệ." });
    }

    if (pathname === "/api/admin/products" && method === "GET") {
        return sendJson(res, 200, { products: store.products });
    }

    if (pathname === "/api/admin/products" && method === "POST") {
        const body = await readBody(req);
        const product = normalizeProduct(body);
        store.products.unshift(product);
        writeStore(store);
        return sendJson(res, 201, { message: "Đã thêm sản phẩm.", product });
    }

    if (pathname.startsWith("/api/admin/products/") && method === "PUT") {
        const id = pathname.split("/").pop();
        const body = await readBody(req);
        const index = store.products.findIndex((item) => item.id === id);
        if (index === -1) return sendJson(res, 404, { message: "Không tìm thấy sản phẩm." });
        const existing = store.products[index];
        store.products[index] = {
            ...existing,
            ...normalizeProduct(body, id),
            id,
            soldCount: existing.soldCount || 0,
            active: existing.active !== false
        };
        writeStore(store);
        return sendJson(res, 200, { message: "Đã cập nhật sản phẩm.", product: store.products[index] });
    }

    if (pathname.startsWith("/api/admin/products/") && method === "DELETE") {
        const id = pathname.split("/").pop();
        const product = store.products.find((item) => item.id === id);
        if (!product) return sendJson(res, 404, { message: "Không tìm thấy sản phẩm." });
        product.active = false;
        writeStore(store);
        return sendJson(res, 200, { message: "Đã ẩn sản phẩm." });
    }

    sendJson(res, 404, { message: "API không tồn tại." });
}

function normalizeProduct(body, id) {
    return {
        id: id || `${body.category}-${Date.now()}`,
        title: body.title,
        category: body.category,
        subcategory: body.subcategory,
        price: Number(body.price || 0),
        originalPrice: Number(body.originalPrice || 0),
        pages: Number(body.pages || 0),
        format: body.format || "PDF",
        author: body.author,
        badge: body.badge || "",
        image: body.image,
        gallery: body.gallery || [body.image],
        summary: body.summary,
        description: Array.isArray(body.description) ? body.description : [],
        soldCount: Number(body.soldCount || 0),
        active: true
    };
}

function parseCartCookie(req) {
    const cookieHeader = req.headers.cookie || "";
    const cookies = Object.fromEntries(cookieHeader.split(";").filter(Boolean).map((item) => {
        const [key, ...rest] = item.trim().split("=");
        return [key, rest.join("=")];
    }));
    if (!cookies.cart) return {};
    try {
        return JSON.parse(decodeURIComponent(cookies.cart));
    } catch {
        return {};
    }
}

function readStore() {
    return JSON.parse(fs.readFileSync(dataFile, "utf8"));
}

function writeStore(store) {
    fs.writeFileSync(dataFile, JSON.stringify(store, null, 2), "utf8");
}

function readBody(req) {
    return new Promise((resolve, reject) => {
        let body = "";
        req.on("data", (chunk) => {
            body += chunk;
        });
        req.on("end", () => {
            try {
                resolve(body ? JSON.parse(body) : {});
            } catch (error) {
                reject(error);
            }
        });
        req.on("error", reject);
    });
}

function sendJson(res, statusCode, payload) {
    res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(payload));
}
