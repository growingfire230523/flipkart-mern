const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const cookieParser = require('cookie-parser');
const fileUpload = require('express-fileupload');
const errorMiddleware = require('./middlewares/error');

const app = express();

// config
if (process.env.NODE_ENV !== 'production') {
    require('dotenv').config({ path: 'backend/config/config.env' });
}

const normalizeOrigin = (value) => {
    if (!value) return null;
    const trimmed = String(value).trim();
    if (!trimmed) return null;

    try {
        return new URL(trimmed).origin;
    } catch (_) {
        // Support env values like "milaari.com" or "www.milaari.com".
        // Default to https for production-style domain entries.
        const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
        try {
            return new URL(candidate).origin;
        } catch (_) {
            return trimmed.replace(/\/$/, '');
        }
    }
};

const addApexWwwVariant = (originSet, originValue) => {
    try {
        const parsed = new URL(originValue);
        const host = parsed.hostname;

        // Only derive www/apex pairs for real domains, not localhost/IPs.
        const isDomain = host.includes('.') && host !== 'localhost';
        if (!isDomain) return;

        const variantHost = host.startsWith('www.') ? host.slice(4) : `www.${host}`;
        originSet.add(`${parsed.protocol}//${variantHost}${parsed.port ? `:${parsed.port}` : ''}`);
    } catch (_) {
        // Ignore values that are not valid URLs.
    }
};

const configuredFrontendOrigins = [
    process.env.FRONTEND_URL,
    ...(process.env.FRONTEND_URLS || '').split(','),
]
    .map(normalizeOrigin)
    .filter(Boolean);

const allowedOriginsSet = new Set([
    ...(configuredFrontendOrigins.length ? configuredFrontendOrigins : ['http://localhost:3000']),
    'http://localhost:8081',  // Expo web dev server
    'http://localhost:19006', // Expo web alternate port
]);

for (const originValue of Array.from(allowedOriginsSet)) {
    addApexWwwVariant(allowedOriginsSet, originValue);
}

const allowedOrigins = Array.from(allowedOriginsSet);

console.log('[CORS] Allowed origins:', allowedOrigins.join(', '));

app.use(cors({
    origin: (origin, callback) => {
        // Allow requests with no origin (native mobile, Postman, server-to-server)
        if (!origin) return callback(null, true);
        const normalizedRequestOrigin = origin.replace(/\/$/, '');
        if (allowedOrigins.includes(normalizedRequestOrigin)) return callback(null, true);
        callback(new Error(`CORS: origin '${origin}' not allowed`));
    },
    credentials: true,
}));

app.use(express.json({ limit: '50mb' }));
app.use(cookieParser());
app.use(bodyParser.urlencoded({ extended: true, limit: '50mb' }));
app.use(fileUpload());

const user = require('./routes/userRoute');
const product = require('./routes/productRoute');
const category = require('./routes/categoryRoute');
const order = require('./routes/orderRoute');
const payment = require('./routes/paymentRoute');
const chat = require('./routes/chatRoute');
const voice = require('./routes/voiceRoute');
const imageSearch = require('./routes/imageSearchRoute');
const lexyAnalyzer = require('./routes/lexyAnalyzerRoute');
const lexyRecommendations = require('./routes/lexyRecommendationsRoute');
const testimonial = require('./routes/testimonialRoute');
const communityBanner = require('./routes/communityBannerRoute');
const newInAds = require('./routes/newInAdsRoute');
const homeBanner = require('./routes/homeBannerRoute');
const perfumePromoBanner = require('./routes/perfumePromoBannerRoute');
const makeupPromoBanner = require('./routes/makeupPromoBannerRoute');
const skincarePromoBanner = require('./routes/skincarePromoBannerRoute');
const mailingList = require('./routes/mailingListRoute');
const { startMailingListScheduler } = require('./controllers/mailingListController');
const fragranceFinder = require('./routes/fragranceFinderRoute');
const shiprocketRoute = require('./routes/shiprocketRoute');

app.use('/api/v1', user);
app.use('/api/v1', product);
app.use('/api/v1', category);
app.use('/api/v1', order);
app.use('/api/v1', payment);
app.use('/api/v1', chat);
app.use('/api/v1', voice);
app.use('/api/v1', imageSearch);
app.use('/api/v1', lexyAnalyzer);
app.use('/api/v1', lexyRecommendations);
app.use('/api/v1', testimonial);
app.use('/api/v1', communityBanner);
app.use('/api/v1', newInAds);
app.use('/api/v1', homeBanner);
app.use('/api/v1', perfumePromoBanner);
app.use('/api/v1', makeupPromoBanner);
app.use('/api/v1', skincarePromoBanner);
app.use('/api/v1', mailingList);
app.use('/api/v1', fragranceFinder);
app.use('/api/v1', shiprocketRoute);

// Start background scheduler for mailing list campaigns
startMailingListScheduler();

// error middleware
app.use(errorMiddleware);

module.exports = app;