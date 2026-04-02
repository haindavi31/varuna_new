// Global State
let rawSensorData = [];
let rawAnomaliesData = null;
let rawForecastData = null;
let sensorData = [];
let anomaliesData = null;
let forecastData = null;
let currentPeriod = 'Full Year';
let currentChart = null;

const periodDates = {
    'Full Year': { start: '2023-01-01', end: '2023-12-31' },
    'Q1': { start: '2023-01-01', end: '2023-03-31' },
    'Q2': { start: '2023-04-01', end: '2023-06-30' },
    'Q3': { start: '2023-07-01', end: '2023-09-30' },
    'Q4': { start: '2023-10-01', end: '2023-12-31' }
};

// Initialize Lucide icons
lucide.createIcons();

// Theme Toggle
const themeToggle = document.getElementById('theme-toggle');
const htmlClassList = document.documentElement.classList;
const themeIcon = document.getElementById('theme-icon');
const themeText = document.getElementById('theme-text');

function toggleTheme() {
    if (htmlClassList.contains('dark')) {
        htmlClassList.remove('dark');
        localStorage.theme = 'light';
        themeIcon.setAttribute('data-lucide', 'moon');
        themeText.innerText = 'Dark Mode';
    } else {
        htmlClassList.add('dark');
        localStorage.theme = 'dark';
        themeIcon.setAttribute('data-lucide', 'sun');
        themeText.innerText = 'Light Mode';
    }
    lucide.createIcons();
    renderCurrentPage(); // Re-render charts with correct theme colors
}

if (localStorage.theme === 'dark' || (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
    htmlClassList.add('dark');
    themeIcon.setAttribute('data-lucide', 'sun');
    themeText.innerText = 'Light Mode';
    lucide.createIcons();
}

themeToggle.addEventListener('click', toggleTheme);

// Navigation & Routing
const contentArea = document.getElementById('content-area');
const pageTitle = document.getElementById('page-title');
const navItems = document.querySelectorAll('.nav-item');

window.addEventListener('hashchange', handleRoute);
window.addEventListener('DOMContentLoaded', initApp);

async function initApp() {
    try {
        // Fetch global data
        const [resData, resAnomalies, resForecast] = await Promise.all([
            fetch('/api/data').then(r => r.json()),
            fetch('/api/anomalies').then(r => r.json()),
            fetch('/api/forecast').then(r => r.json())
        ]);

        rawSensorData = resData;
        rawAnomaliesData = resAnomalies;
        rawForecastData = resForecast;

        setupFilterButtons();
        applyFilter();

        if (!window.location.hash) window.location.hash = '#overview';
        handleRoute();
    } catch (err) {
        contentArea.innerHTML = `<div class="text-red-500">Error loading data: ${err.message}</div>`;
    }
}

function setupFilterButtons() {
    const buttons = document.querySelectorAll('.filter-btn');
    console.log("Found filter buttons: ", buttons.length);
    buttons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            currentPeriod = e.currentTarget.getAttribute('data-period');
            console.log("Clicked period:", currentPeriod);
            // update classes
            buttons.forEach(b => {
                b.className = 'filter-btn px-3 py-1 text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white transition';
            });
            e.currentTarget.className = 'filter-btn px-3 py-1 bg-white dark:bg-slate-700 rounded shadow-sm text-slate-800 dark:text-white font-medium';
            applyFilter();
            handleRoute(); // Re-render the current view with filtered data
        });
    });
}

function applyFilter() {
    const { start, end } = periodDates[currentPeriod];
    
    // Update display text
    const dateRangeText = document.getElementById('date-range-text');
    if (dateRangeText) dateRangeText.innerHTML = `${start} &nbsp;→&nbsp; ${end}`;

    // Filter sensor data
    sensorData = rawSensorData.filter(d => d.date >= start && d.date <= end);
    
    // Filter anomalies
    anomaliesData = {
        ...rawAnomaliesData,
        anomalies: rawAnomaliesData.anomalies.filter(a => a.date >= start && a.date <= end)
    };

    // Forecast remains unchanged
    forecastData = rawForecastData;
}

function handleRoute() {
    const hash = window.location.hash || '#overview';
    navItems.forEach(item => {
        item.classList.remove('active');
        if (item.getAttribute('href') === hash) item.classList.add('active');
    });

    contentArea.innerHTML = ''; // Clear content

    switch (hash) {
        case '#overview':
            pageTitle.innerText = "Water Quality Overview";
            renderOverview();
            break;
        case '#time-series':
            pageTitle.innerText = "Time Series Data";
            renderTimeSeries();
            break;
        case '#forecast':
            pageTitle.innerText = "Water Level Forecasting";
            renderForecast();
            break;
        case '#anomalies':
            pageTitle.innerText = "Anomaly Detection";
            renderAnomalies();
            break;
        case '#chat':
            pageTitle.innerText = "AI Assistant (RAG Chat)";
            renderChat();
            break;
    }
    lucide.createIcons();
}

// Chart Global Defaults
Chart.defaults.color = () => htmlClassList.contains('dark') ? '#94a3b8' : '#64748b';
Chart.defaults.font.family = 'Inter, ui-sans-serif, system-ui';

function getGridColor() {
    return htmlClassList.contains('dark') ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)';
}

// --- Views ---

function renderOverview() {
    const isDark = htmlClassList.contains('dark');
    const cardBg = isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200';

    const anomalyCount = anomaliesData.anomalies.length;
    let anomalyHtml = '';

    if (anomalyCount > 0) {
        anomalyHtml = `
            <div class="mb-6 fade-in p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-4">
                <i data-lucide="alert-circle" class="w-6 h-6 text-red-500 mt-0.5"></i>
                <div>
                    <h3 class="text-red-600 dark:text-red-400 font-medium">${anomalyCount} pH anomalies detected in selected range.</h3>
                    <p class="text-red-500/80 text-sm mt-1">Affected dates include ${anomaliesData.anomalies.slice(0, 3).map(a => a.date).join(', ')}.</p>
                </div>
            </div>
        `;
    }

    contentArea.innerHTML = `
        ${anomalyHtml}
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8 fade-in">
            <div class="${cardBg} border rounded-2xl p-6 shadow-sm">
                <div class="flex items-center justify-between mb-2">
                    <span class="text-slate-500 text-sm font-medium">Current Water Level</span>
                    <i data-lucide="waves" class="w-5 h-5 text-blue-500"></i>
                </div>
                <div class="text-3xl font-bold dark:text-white">2.25m</div>
                <div class="text-xs text-slate-400 mt-1">Range: 1.75–3.84m</div>
            </div>
            <div class="${cardBg} border rounded-2xl p-6 shadow-sm">
                <div class="flex items-center justify-between mb-2">
                    <span class="text-slate-500 text-sm font-medium">Avg Temperature</span>
                    <i data-lucide="thermometer" class="w-5 h-5 text-orange-500"></i>
                </div>
                <div class="text-3xl font-bold dark:text-white">16.00°C</div>
                <div class="text-xs text-slate-400 mt-1">Max: 26.8°C</div>
            </div>
            <div class="${cardBg} border rounded-2xl p-6 shadow-sm">
                <div class="flex items-center justify-between mb-2">
                    <span class="text-slate-500 text-sm font-medium">Total Rainfall</span>
                    <i data-lucide="cloud-rain" class="w-5 h-5 text-green-500"></i>
                </div>
                <div class="text-3xl font-bold dark:text-white">2754mm</div>
                <div class="text-xs text-slate-400 mt-1">Accumulated</div>
            </div>
            <div class="${cardBg} border rounded-2xl p-6 shadow-sm">
                <div class="flex items-center justify-between mb-2">
                    <span class="text-slate-500 text-sm font-medium">Average pH</span>
                    <i data-lucide="activity" class="w-5 h-5 text-purple-500"></i>
                </div>
                <div class="text-3xl font-bold dark:text-white">7.48</div>
                <div class="text-xs text-red-500 mt-1 font-medium flex items-center gap-1">
                    <i data-lucide="alert-triangle" class="w-3 h-3"></i> ${anomalyCount} anomalies
                </div>
            </div>
        </div>

        <div class="${cardBg} border rounded-2xl p-6 shadow-sm fade-in">
            <h3 class="text-lg font-medium mb-4 dark:text-white">Time Series — All Metrics</h3>
            <div class="h-[400px]">
                <canvas id="overviewChart"></canvas>
            </div>
        </div>
    `;

    lucide.createIcons();

    // Chart
    const ctx = document.getElementById('overviewChart').getContext('2d');
    if (currentChart) currentChart.destroy();
    currentChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: sensorData.map(d => d.date),
            datasets: [
                {
                    label: 'pH',
                    data: sensorData.map(d => d.ph),
                    borderColor: '#a855f7',
                    tension: 0.4,
                    borderWidth: 2,
                    pointRadius: 0
                },
                {
                    label: 'Water Level (m)',
                    data: sensorData.map(d => d.water_level),
                    borderColor: '#3b82f6',
                    tension: 0.4,
                    borderWidth: 2,
                    pointRadius: 0
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            scales: {
                x: { grid: { color: getGridColor() }, ticks: { maxTicksLimit: 12 } },
                y: { grid: { color: getGridColor() } }
            }
        }
    });
}

function renderTimeSeries() {
    const isDark = htmlClassList.contains('dark');
    const cardBg = isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200';

    contentArea.innerHTML = `
        <div class="${cardBg} border rounded-2xl p-6 shadow-sm fade-in h-[600px] flex flex-col">
            <div class="flex justify-between items-center mb-4">
                <h3 class="text-lg font-medium dark:text-white">Detailed Sensor Visualization</h3>
                <button class="px-4 py-2 text-sm bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition flex items-center gap-2">
                    <i data-lucide="download" class="w-4 h-4"></i> Export PNG
                </button>
            </div>
            <div class="flex-1 relative">
                <canvas id="tsChart"></canvas>
            </div>
        </div>
    `;

    lucide.createIcons();

    const ctx = document.getElementById('tsChart').getContext('2d');
    if (currentChart) currentChart.destroy();
    currentChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: sensorData.map(d => d.date),
            datasets: [
                {
                    label: 'Temperature (°C)',
                    data: sensorData.map(d => d.temperature),
                    borderColor: '#f97316',
                    tension: 0.3,
                    pointRadius: 0,
                    yAxisID: 'y'
                },
                {
                    label: 'Rainfall (mm)',
                    data: sensorData.map(d => d.rainfall),
                    borderColor: '#22c55e',
                    backgroundColor: 'rgba(34, 197, 94, 0.1)',
                    tension: 0.4,
                    fill: true,
                    pointRadius: 0,
                    yAxisID: 'y1'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            scales: {
                x: { grid: { color: getGridColor() }, ticks: { maxTicksLimit: 12 } },
                y: {
                    type: 'linear', display: true, position: 'left',
                    grid: { color: getGridColor() }
                },
                y1: {
                    type: 'linear', display: true, position: 'right',
                    grid: { drawOnChartArea: false }
                }
            }
        }
    });
}

function renderForecast() {
    const isDark = htmlClassList.contains('dark');
    const cardBg = isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200';

    contentArea.innerHTML = `
        <div class="${cardBg} border rounded-2xl p-6 shadow-sm fade-in h-[600px] flex flex-col">
            <div class="flex justify-between items-center mb-4">
                <h3 class="text-lg font-medium dark:text-white">30-Day Water Level Forecast</h3>
                <button class="px-4 py-2 text-sm bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-white rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 transition flex items-center gap-2">
                    <i data-lucide="play" class="w-4 h-4"></i> Train Model
                </button>
            </div>
            <div class="flex-1 relative">
                <canvas id="fcChart"></canvas>
            </div>
        </div>
    `;

    lucide.createIcons();

    const histData = sensorData.slice(-60); // View last 60 days
    const labels = [...histData.map(d => d.date), ...forecastData.map(d => d.date)];

    // Pad arrays so shapes match
    const histPoints = [...histData.map(d => d.water_level), ...Array(30).fill(null)];
    const forePoints = [...Array(60).fill(null), ...forecastData.map(d => d.predicted_water_level)];
    const upperPoints = [...Array(60).fill(null), ...forecastData.map(d => d.upper_bound)];
    const lowerPoints = [...Array(60).fill(null), ...forecastData.map(d => d.lower_bound)];

    const ctx = document.getElementById('fcChart').getContext('2d');
    if (currentChart) currentChart.destroy();
    currentChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Historical',
                    data: histPoints,
                    borderColor: '#3b82f6',
                    tension: 0.1,
                    pointRadius: 2
                },
                {
                    label: 'Forecast',
                    data: forePoints,
                    borderColor: '#f59e0b',
                    borderDash: [5, 5],
                    tension: 0.3,
                    pointRadius: 2
                },
                {
                    label: 'Upper Bound',
                    data: upperPoints,
                    borderColor: 'rgba(245, 158, 11, 0.2)',
                    backgroundColor: 'rgba(245, 158, 11, 0.1)',
                    tension: 0.3,
                    pointRadius: 0,
                    fill: '+1' // Fill to next dataset
                },
                {
                    label: 'Lower Bound',
                    data: lowerPoints,
                    borderColor: 'rgba(245, 158, 11, 0.2)',
                    tension: 0.3,
                    pointRadius: 0,
                    fill: false
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                x: { grid: { color: getGridColor() }, ticks: { maxTicksLimit: 15 } },
                y: { grid: { color: getGridColor() } }
            }
        }
    });
}

function renderAnomalies() {
    const isDark = htmlClassList.contains('dark');
    const cardBg = isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200';

    contentArea.innerHTML = `
        <div class="mb-6 fade-in p-4 bg-orange-500/10 border border-orange-500/20 rounded-xl flex items-start gap-4">
            <i data-lucide="info" class="w-6 h-6 text-orange-500 mt-0.5"></i>
            <div>
                <h3 class="text-orange-600 dark:text-orange-400 font-medium">Statistical Analysis</h3>
                <p class="text-orange-500/80 text-sm mt-1">Using 2σ (standard deviation) bounds to detect outliers in pH levels.</p>
            </div>
        </div>

        <div class="${cardBg} border rounded-2xl p-6 shadow-sm fade-in h-[500px] flex flex-col">
            <h3 class="text-lg font-medium mb-4 dark:text-white">pH Anomalies (Outliers marked in red)</h3>
            <div class="flex-1 relative">
                <canvas id="anChart"></canvas>
            </div>
        </div>
    `;
    lucide.createIcons();

    const ctx = document.getElementById('anChart').getContext('2d');

    // Map anomalies to overlay correctly
    const anomMap = {};
    anomaliesData.anomalies.forEach(a => anomMap[a.date] = a.ph);

    const anomalyPoints = sensorData.map(d => anomMap[d.date] !== undefined ? d.ph : null);
    const upperLine = Array(sensorData.length).fill(anomaliesData.upper_bound);
    const lowerLine = Array(sensorData.length).fill(anomaliesData.lower_bound);

    if (currentChart) currentChart.destroy();
    currentChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: sensorData.map(d => d.date),
            datasets: [
                {
                    label: 'pH Level',
                    data: sensorData.map(d => d.ph),
                    borderColor: '#a855f7',
                    tension: 0.1,
                    pointRadius: 0
                },
                {
                    label: 'Anomalies',
                    data: anomalyPoints,
                    borderColor: 'transparent',
                    backgroundColor: '#ef4444',
                    pointRadius: 6,
                    pointHoverRadius: 8,
                    showLine: false
                },
                {
                    label: '+2σ Bound',
                    data: upperLine,
                    borderColor: '#ef4444',
                    borderDash: [5, 5],
                    borderWidth: 1,
                    pointRadius: 0
                },
                {
                    label: '-2σ Bound',
                    data: lowerLine,
                    borderColor: '#ef4444',
                    borderDash: [5, 5],
                    borderWidth: 1,
                    pointRadius: 0
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                x: { grid: { color: getGridColor() }, ticks: { maxTicksLimit: 12 } },
                y: { grid: { color: getGridColor() } }
            }
        }
    });
}

function renderChat() {
    const isDark = htmlClassList.contains('dark');
    const cardBg = isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200';

    contentArea.innerHTML = `
        <div class="max-w-4xl mx-auto h-[700px] flex flex-col fade-in">
            <div class="${cardBg} border rounded-t-2xl p-6 shadow-sm flex flex-col items-center justify-center gap-4 text-center border-b-0">
                <div class="w-16 h-16 bg-blue-500/10 rounded-full flex items-center justify-center">
                    <i data-lucide="bot" class="w-8 h-8 text-blue-500"></i>
                </div>
                <div>
                    <h2 class="text-2xl font-semibold dark:text-white">AquaMonitor Assistant</h2>
                    <p class="text-slate-500 mt-1">Ask questions about the 2023 sensor dataset anomalies, averages, or general trends.</p>
                </div>
                
                <div class="flex gap-2 mt-4 flex-wrap justify-center">
                    <button onclick="sendChatMessage('What was the highest water level in July?')" class="px-4 py-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-sm rounded-full transition dark:text-slate-200">What was the highest water level in July?</button>
                    <button onclick="sendChatMessage('Summarize pH anomalies')" class="px-4 py-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-sm rounded-full transition dark:text-slate-200">Summarize pH anomalies</button>
                    <button onclick="sendChatMessage('What is the average pH?')" class="px-4 py-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-sm rounded-full transition dark:text-slate-200">What is the average pH?</button>
                </div>
            </div>

            <div id="chat-messages" class="${cardBg} border-x flex-1 p-6 overflow-y-auto flex flex-col gap-4">
                <div class="flex items-start gap-4">
                    <div class="w-10 h-10 bg-blue-500/20 rounded-full flex items-center justify-center shrink-0">
                        <i data-lucide="bot" class="text-blue-500 w-5 h-5"></i>
                    </div>
                    <div class="bg-slate-100 dark:bg-slate-700/50 p-4 rounded-2xl rounded-tl-sm text-slate-800 dark:text-slate-200 max-w-[80%]">
                        Hello! I am the AquaMonitor AI assistant. I have access to the 2023 Water Quality dataset. How can I help you today?
                    </div>
                </div>
            </div>

            <div class="${cardBg} border rounded-b-2xl p-4 shadow-sm border-t-0 bg-slate-50 dark:bg-slate-800/80">
                <form id="chat-form" class="flex gap-2">
                    <input type="text" id="chat-input" class="flex-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-xl px-4 py-3 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 dark:text-white transition" placeholder="Ask about sensor data...">
                    <button type="submit" class="bg-blue-500 hover:bg-blue-600 text-white rounded-xl px-6 py-3 flex items-center justify-center transition disabled:opacity-50">
                        <i data-lucide="send" class="w-5 h-5"></i>
                    </button>
                </form>
            </div>
        </div>
    `;
    lucide.createIcons();

    document.getElementById('chat-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const input = document.getElementById('chat-input');
        if (input.value.trim()) {
            sendChatMessage(input.value.trim());
            input.value = '';
        }
    });

    // assign to window for button clicks
    window.sendChatMessage = async (message) => {
        const chatMsgs = document.getElementById('chat-messages');

        // Append User Msg
        chatMsgs.innerHTML += `
            <div class="flex items-start gap-4 flex-row-reverse">
                <div class="w-10 h-10 bg-slate-200 dark:bg-slate-600 rounded-full flex items-center justify-center shrink-0">
                    <i data-lucide="user" class="text-slate-500 dark:text-slate-300 w-5 h-5"></i>
                </div>
                <div class="bg-blue-500 text-white p-4 rounded-2xl rounded-tr-sm max-w-[80%]">
                    ${message}
                </div>
            </div>
        `;
        lucide.createIcons();
        chatMsgs.scrollTop = chatMsgs.scrollHeight;

        // Fetch
        try {
            const res = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message: message })
            });
            const data = await res.json();

            chatMsgs.innerHTML += `
                <div class="flex items-start gap-4 mt-2">
                    <div class="w-10 h-10 bg-blue-500/20 rounded-full flex items-center justify-center shrink-0">
                        <i data-lucide="bot" class="text-blue-500 w-5 h-5"></i>
                    </div>
                    <div class="bg-slate-100 dark:bg-slate-700/50 p-4 rounded-2xl rounded-tl-sm text-slate-800 dark:text-slate-200 max-w-[80%] fade-in">
                        ${data.reply}
                    </div>
                </div>
            `;
            lucide.createIcons();
            chatMsgs.scrollTop = chatMsgs.scrollHeight;
        } catch (err) {
            console.error(err);
        }
    };
}
