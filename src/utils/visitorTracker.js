'use client';

import { io } from 'socket.io-client';

let socketInstance = null;
let heartbeatInterval = null;
let lastTrackedUrl = '';

/**
 * Get or create unique persistent Visitor ID (stored across visits)
 */
export function getOrCreateVisitorId() {
    if (typeof window === 'undefined') return 'server_placeholder';

    let vid = localStorage.getItem('kidsworld_vid') || localStorage.getItem('forpink_vid');
    if (!vid) {
        // Fallback check cookie
        const match = document.cookie.match(/(?:kidsworld_vid|visitor_id)=([^;]+)/);
        if (match) {
            vid = match[1];
        } else {
            vid = `vid_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`;
        }
        localStorage.setItem('kidsworld_vid', vid);
        // Set cookie for 365 days
        document.cookie = `visitor_id=${vid}; path=/; max-age=31536000; SameSite=Lax`;
        document.cookie = `kidsworld_vid=${vid}; path=/; max-age=31536000; SameSite=Lax`;
    }
    return vid;
}

let cachedFingerprint = null;

/**
 * Deterministic silent device/browser fingerprint (works in normal & incognito without permissions)
 */
export function getDeviceFingerprint() {
    if (typeof window === 'undefined') return 'server_fp';
    if (cachedFingerprint) return cachedFingerprint;

    try {
        // Use strictly Incognito-invariant signals (avoid Canvas toDataURL, navigator.languages, devicePixelRatio
        // as Chrome/Edge/Brave randomize or alter them in Incognito/Private mode)
        const signals = [
            navigator.userAgent || '',
            navigator.platform || '',
            navigator.language || '',
            `${screen.width}x${screen.height}x${screen.colorDepth}`,
            Intl.DateTimeFormat().resolvedOptions().timeZone || '',
            String(navigator.hardwareConcurrency || ''),
            String(navigator.deviceMemory || ''),
            String(navigator.maxTouchPoints || 0)
        ];

        // WebGL renderer & vendor (hardware GPU string, consistent in Normal & Incognito)
        try {
            const canvasGl = document.createElement('canvas');
            const gl = canvasGl.getContext('webgl') || canvasGl.getContext('experimental-webgl');
            if (gl) {
                const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
                if (debugInfo) {
                    signals.push(gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) || '');
                    signals.push(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '');
                }
            }
        } catch (e) {}

        const raw = signals.join('|');

        // Dual 32-bit FNV-1a hash for 64-bit hex fingerprint
        let h1 = 0x811c9dc5;
        let h2 = 0x01000193;
        for (let i = 0; i < raw.length; i++) {
            const c = raw.charCodeAt(i);
            h1 ^= c;
            h1 = Math.imul(h1, 0x01000193);
            h2 ^= (c + i);
            h2 = Math.imul(h2, 0x01000193);
        }

        const hex1 = (h1 >>> 0).toString(16).padStart(8, '0');
        const hex2 = (h2 >>> 0).toString(16).padStart(8, '0');
        cachedFingerprint = `fp_${hex1}${hex2}`;
        return cachedFingerprint;
    } catch (err) {
        return `fp_fallback_${(navigator.userAgent || '').length}_${screen?.width || 0}`;
    }
}

/**
 * Get or initialize client Socket.io instance
 */
export function getVisitorSocket() {
    if (typeof window === 'undefined') return null;

    if (!socketInstance) {
        const vid = getOrCreateVisitorId();
        const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 
            (process.env.NEXT_PUBLIC_API_URL 
                ? process.env.NEXT_PUBLIC_API_URL.replace(/\/api\/v1\/?$/, '') 
                : 'http://localhost:5000');

        socketInstance = io(SOCKET_URL, {
            auth: { visitorId: vid },
            transports: ['websocket', 'polling'],
            reconnectionAttempts: 10,
            reconnectionDelay: 2000
        });

        socketInstance.on('connect', () => {
            // Send initial page activity on connect
            emitCurrentActivity();
        });

        // Setup 15-second heartbeat when window is active
        startHeartbeat();
    }

    return socketInstance;
}

function startHeartbeat() {
    if (heartbeatInterval) clearInterval(heartbeatInterval);

    heartbeatInterval = setInterval(() => {
        if (typeof document !== 'undefined' && document.hidden) return; // Skip if tab is inactive
        if (socketInstance && socketInstance.connected) {
            const vid = getOrCreateVisitorId();
            socketInstance.emit('visitor_heartbeat', {
                visitorId: vid,
                url: window.location.pathname + window.location.search,
                title: document.title
            });
        }
    }, 15000);
}

function emitCurrentActivity() {
    if (typeof window === 'undefined') return;
    const socket = getVisitorSocket();
    if (!socket || !socket.connected) return;

    const vid = getOrCreateVisitorId();
    const currentUrl = window.location.pathname + window.location.search;

    socket.emit('visitor_activity', {
        visitorId: vid,
        url: currentUrl,
        title: document.title || 'Storefront',
        referrer: document.referrer || ''
    });
}

/**
 * Track route change / page view
 */
export function trackPageView(url, title = '', cart = [], cartTotal = 0) {
    if (typeof window === 'undefined') return;
    const resolvedUrl = url || window.location.pathname + window.location.search;

    // Prevent duplicate emits for identical URL in rapid succession
    if (resolvedUrl === lastTrackedUrl) return;
    lastTrackedUrl = resolvedUrl;

    const vid = getOrCreateVisitorId();
    const socket = getVisitorSocket();
    const docTitle = title || document.title || 'Storefront';

    const payload = {
        visitorId: vid,
        url: resolvedUrl,
        title: docTitle,
        referrer: document.referrer || '',
        cart: cart || [],
        cartTotal: cartTotal || 0,
        hasCart: Boolean(cart && cart.length > 0)
    };

    if (socket && socket.connected) {
        socket.emit('visitor_activity', payload);
    } else {
        // Fallback HTTP POST beacon
        try {
            const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';
            fetch(`${API_BASE_URL}/visitor/activity`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
                keepalive: true
            }).catch(() => {});
        } catch (e) {}
    }
}

/**
 * Track cart changes (real-time cart item tracking & abandonment detection)
 */
export function trackCartItems(cart = [], cartTotal = 0) {
    if (typeof window === 'undefined') return;
    const vid = getOrCreateVisitorId();
    const socket = getVisitorSocket();

    const payload = {
        visitorId: vid,
        url: window.location.pathname + window.location.search,
        cart: cart || [],
        cartTotal: cartTotal || 0
    };

    if (socket && socket.connected) {
        socket.emit('visitor_cart_update', payload);
    }
}

/**
 * Identify visitor before order (e.g. typing phone number or name on checkout)
 */
export function identifyVisitorProfile(profile = {}) {
    if (typeof window === 'undefined') return;
    const vid = getOrCreateVisitorId();
    const socket = getVisitorSocket();

    const payload = {
        visitorId: vid,
        ...profile
    };

    if (socket && socket.connected) {
        socket.emit('visitor_identify', payload);
    } else {
        try {
            const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';
            fetch(`${API_BASE_URL}/visitor/identify`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ visitorId: vid, profile }),
                keepalive: true
            }).catch(() => {});
        } catch (e) {}
    }
}
