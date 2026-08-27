const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const app = express();
app.use(cors());
app.use(express.json());

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_production_key';

let storeState = {
    settings: {
        storeName: "ShopNexa",
        currency: "USD",
        whatsapp: "+8801700000000",
        telegram: "shopnexa_official"
    },
    gateways: {
        card: { enabled: true, connected: false, name: "Visa / Mastercard" },
        bkash: { enabled: true, connected: false, name: "bKash" },
        bank: { enabled: false, connected: false, name: "Bank Transfer" },
        paypal: { enabled: false, connected: false, name: "PayPal" },
        gpay: { enabled: false, connected: false, name: "Google Pay" },
        apple: { enabled: false, connected: false, name: "Apple Pay" }
    },
    products: [
        {
            id: 1,
            name: "Premium Cotton T-Shirt",
            description: "Ultra-soft 100% combed cotton classic crew neck tee.",
            price_usd: 29.99,
            discount_percent: 25,
            is_blocked: false,
            images: [
                "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800",
                "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=800"
            ],
            variants: [
                { id: 101, color: "Black", size: "M", stock: 15, is_blocked: false },
                { id: 102, color: "Black", size: "L", stock: 5, is_blocked: false },
                { id: 103, color: "White", size: "M", stock: 0, is_blocked: false },
                { id: 104, color: "White", size: "L", stock: 8, is_blocked: true }
            ],
            reviews: [
                { id: 1, customer_name: "John Doe", rating: 5, comment: "Amazing quality t-shirt!", date: "2026-08-15" }
            ]
        },
        {
            id: 2,
            name: "Wireless Noise-Canceling Headphones",
            description: "High-fidelity audio with active noise cancellation and 30h battery life.",
            price_usd: 99.99,
            discount_percent: 20,
            is_blocked: false,
            images: [
                "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800",
                "https://images.unsplash.com/photo-1484704849700-f032a568e944?w=800"
            ],
            variants: [
                { id: 201, color: "Black", size: "Standard", stock: 25, is_blocked: false },
                { id: 202, color: "Silver", size: "Standard", stock: 10, is_blocked: false }
            ],
            reviews: []
        }
    ],
    orders: []
};

const requireAdmin = (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ error: "Unauthorized access" });
    const token = authHeader.split(' ')[1];
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        if (decoded.role !== 'admin') throw new Error();
        req.user = decoded;
        next();
    } catch {
        return res.status(403).json({ error: "Access denied: Admin privileges required" });
    }
};

app.get('/api/products', (req, res) => {
    const activeProducts = storeState.products.filter(p => !p.is_blocked);
    res.json(activeProducts);
});

app.post('/api/orders/checkout', (req, res) => {
    const { customer, items, paymentMethod } = req.body;
    const selectedGateway = storeState.gateways[paymentMethod];

    if (!selectedGateway || !selectedGateway.enabled) {
        return res.status(400).json({ error: "Selected payment method is currently disabled." });
    }

    for (let item of items) {
        const product = storeState.products.find(p => p.id === item.productId);
        if (!product || product.is_blocked) return res.status(400).json({ error: `Product ${item.name} is unavailable.` });
        
        const variant = product.variants.find(v => v.color === item.color && v.size === item.size);
        if (!variant || variant.is_blocked || variant.stock < item.quantity) {
            return res.status(400).json({ error: `Stock unavailable for ${item.name} (${item.color}/${item.size}).` });
        }
    }

    items.forEach(item => {
        const product = storeState.products.find(p => p.id === item.productId);
        const variant = product.variants.find(v => v.color === item.color && v.size === item.size);
        variant.stock -= item.quantity;
    });

    const orderId = "SN" + Math.floor(10000000 + Math.random() * 90000000);
    const newOrder = {
        orderId,
        customer,
        items,
        total: items.reduce((sum, i) => sum + i.price * i.quantity, 0),
        paymentMethod: selectedGateway.name,
        paymentStatus: selectedGateway.connected ? "Paid" : "Pending (Gateway Not Connected)",
        orderStatus: "Confirmed",
        createdAt: new Date().toISOString()
    };

    storeState.orders.push(newOrder);
    res.json({ success: true, order: newOrder });
});

app.post('/api/admin/login', (req, res) => {
    const { email, password } = req.body;
    if (email === "admin@shopnexa.com" && password === "admin123") {
        const token = jwt.sign({ email, role: 'admin' }, JWT_SECRET, { expiresIn: '12h' });
        return res.json({ success: true, token });
    }
    res.status(401).json({ error: "Invalid admin credentials" });
});

app.get('/api/admin/orders', requireAdmin, (req, res) => {
    res.json(storeState.orders);
});

app.patch('/api/admin/gateways', requireAdmin, (req, res) => {
    const { key, enabled } = req.body;
    if (storeState.gateways[key]) {
        storeState.gateways[key].enabled = enabled;
        return res.json({ success: true, gateways: storeState.gateways });
    }
    res.status(400).json({ error: "Invalid gateway key" });
});

app.listen(5000, () => console.log('ShopNexa API Running on Port 5000'));
