import axios from 'axios';

const BACKEND_PORTS = [5000, 5001];

const getBaseURL = () => {
    const savedUrl = localStorage.getItem('server_url');
    if (savedUrl) {
        return savedUrl;
    }
    if (import.meta.env.VITE_API_URL) {
        return import.meta.env.VITE_API_URL;
    }
    const hostname = window.location.hostname;
    // Auto-detect VS Code Dev Tunnels and switch port 5173 with 5000 in the URL
    if (hostname.includes('devtunnels.ms')) {
        const protocol = window.location.protocol; // https:
        const backendHostname = hostname.replace('-5173', '-5000');
        return `${protocol}//${backendHostname}`;
    }

    // Check if we already discovered which port works
    const cachedPort = sessionStorage.getItem('backend_port');
    if (cachedPort) {
        return `http://${hostname || 'localhost'}:${cachedPort}`;
    }

    // Default to 5000, will be auto-corrected by detectBackendPort()
    return `http://${hostname || 'localhost'}:5000`;
};

const api = axios.create({
    baseURL: getBaseURL(),
    headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
    },
    timeout: 10000
});

api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Auto-detect backend port on first load
const detectBackendPort = async () => {
    // Skip if user set a custom URL or already detected
    if (localStorage.getItem('server_url') || sessionStorage.getItem('backend_port')) return;

    const hostname = window.location.hostname || 'localhost';
    for (const port of BACKEND_PORTS) {
        try {
            const res = await axios.get(`http://${hostname}:${port}/api/health`, { timeout: 2000 });
            if (res.status === 200) {
                console.log(`[API] Backend detected on port ${port}`);
                sessionStorage.setItem('backend_port', port.toString());
                api.defaults.baseURL = `http://${hostname}:${port}`;
                return;
            }
        } catch (e) {
            // Port not reachable, try next
        }
    }
    console.warn('[API] Could not detect backend port, staying on default');
};

// Run detection immediately
detectBackendPort();

export default api;





